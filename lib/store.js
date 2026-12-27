// Saving. Every story lives in its own folder inside your Obsidian vault:
//
//   <vault>/Storyloom/<World - Character (id)>/
//     Home.md, Summary.md, Memory.md, Notes.md, Turns/, Characters/, Places/, Items/, Factions/, Log/   <- your notes
//     .storyloom/states/          the game state after each turn, for branching and versions
//     .storyloom/game.json        latest snapshot of the whole game
//     .storyloom/journal.jsonl    every turn and edit, appended and flushed to disk first
//     .storyloom/backups/         full copies, kept on a rolling basis
//     .storyloom/written.json     fingerprints of what the game last wrote, to spot your edits
//
// The save plan: a turn counts as saved the moment its journal line is on disk.
// The snapshot and notes are rewritten after that with safe (temp file + rename)
// writes, so a crash at any point loses at most the turn that was in progress.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { atomicWrite, appendLine, readJSON, readText, clone, uid, fname, FOLDERS } from './util.js';
import { renderVault, applyNoteChanges, parseNote, classify } from './notes.js';
import { picFile } from './images.js';
import { normLook, normWorld, WORLDS } from './worlds.js';
import { STARTERS_V16, STARTERS_V24 } from './starters.js';
import { parseWorldMd, worldToMd, fileNameFor, TEMPLATE } from './worldfiles.js';
import { newGameState } from './engine.js';
import { MAC } from './host.js';

const sha = t => crypto.createHash('sha1').update(t).digest('hex');
const nfc = s => MAC ? s.normalize('NFC') : s;
const SKIP = /(^|\/)\.(storyloom|obsidian|trash|git)(\/|$)/;

// Undo takes back what the turn changed but keeps edits you made after it
// (in Obsidian or in the app): a field goes back only if it still holds the
// value the turn gave it.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The chapters go back together with how far the summaries reach. A chapter that both have keeps your words.
function chaptersFrom(out, was, cur) {
  if (!was.chapters) { delete out.chapters; return; }
  out.chapters = was.chapters.map(c => ({ ...c, text: cur.chapters?.find(x => x.from === c.from && x.to === c.to)?.text ?? c.text }));
}
export function unTurn(prev, after, cur, n) {
  if (!after) return clone(prev);
  const out = clone(cur);
  for (const k of Object.keys(prev)) { if (k === 'mem') continue; if (same(cur[k], after[k])) out[k] = clone(prev[k]); }
  // Something this turn put in the save for the first time, such as a change to the hero, goes again.
  for (const k of Object.keys(after)) if (!(k in prev) && same(cur[k], after[k])) delete out[k];
  if (out.sumThrough !== cur.sumThrough) chaptersFrom(out, prev, cur);
  const byName = list => new Map((list || []).map(e => [e.name.toLowerCase(), e]));
  const P = byName(prev.mem.ents), A = byName(after.mem.ents);
  out.mem.ents = [];
  for (const e of cur.mem.ents) {
    const k = e.name.toLowerCase(), a = A.get(k), p = P.get(k);
    if (a && same(e, a)) { if (p) out.mem.ents.push(clone(p)); }
    else out.mem.ents.push(clone(e));
  }
  out.mem.events = cur.mem.events.filter(ev => ev.n !== n);
  return out;
}

export class Store {
  constructor(cfg, events = {}) {
    this.cfg = cfg;
    this.root = path.join(cfg.vaultPath, cfg.folder || 'Storyloom');
    this.worldDir = path.join(this.root, 'Worlds');
    this.legacyWorldDir = path.join(this.root, '.storyloom-worlds');
    this.worldErrors = [];
    this.trashDir = path.join(this.root, '.storyloom-trash');
    this.entries = new Map();   // game id -> loaded game, kept in RAM while the app runs
    this.index = new Map();     // game id -> folder name
    this.events = events;       // { memory(id), log(msg) }
    this.timers = new Map();
    fs.mkdirSync(this.root, { recursive: true });
  }
  log(m) { this.events.log?.(m); }
  sl(dir, f = '') { return path.join(this.root, dir, '.storyloom', f); }

  /* ---------- listing ---------- */
  scan() {
    this.index.clear(); const out = [];
    for (const d of fs.readdirSync(this.root, { withFileTypes: true })) {
      if (!d.isDirectory() || d.name.startsWith('.') || d.name === 'Worlds') continue;
      const meta = readJSON(this.sl(d.name, 'game.json'), null) || this.newestBackup(d.name)?.meta;
      if (!meta?.id) continue;
      this.index.set(meta.id, d.name);
      const live = this.entries.get(meta.id)?.meta || meta;
      out.push({ id: live.id, world: { title: live.world.title, tagline: live.world.tagline, look: live.world.look }, char: { name: live.st.hero?.name || live.char.name }, st: { turn: live.st.turn, objective: live.st.objective, ended: live.st.ended }, updatedAt: live.updatedAt || 0 });
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /* ---------- loading and recovery ---------- */
  get(id) {
    if (this.entries.has(id)) return this.entries.get(id);
    if (!this.index.has(id)) this.scan();
    const dir = this.index.get(id); if (!dir) return null;
    const e = this.load(dir); this.entries.set(id, e);
    this.backup(e, 'opened');
    return e;
  }

  load(dir) {
    let meta = readJSON(this.sl(dir, 'game.json'), null), recovered = null;
    const rep = this.replay(dir);
    if (!meta) { const b = this.newestBackup(dir); if (!b) throw new Error(`The save in "${dir}" can't be read and has no backup.`); meta = b.meta; recovered = rep.records ? 'the snapshot file was damaged, so it was rebuilt from the journal' : 'the snapshot file was damaged, so the story was restored from the newest backup'; if (!rep.records) { rep.turns = b.turns; rep.st = b.meta.st; } }
    let turns = rep.turns, st = rep.records ? rep.st : meta.st;
    // If the journal is missing turns that the snapshot has, the journal was damaged: use the best backup.
    if (meta.st.turn > (turns.at(-1)?.n ?? -1) && rep.records === 0 && meta.turnCount > 0) {
      const b = this.newestBackup(dir);
      if (b && b.turns.length >= turns.length) { turns = b.turns; st = b.meta.st; recovered = 'journal was missing, so the story was restored from the newest backup'; }
    }
    meta.st = st; meta.world.look = normLook(meta.world.look);
    const e = { id: meta.id, dir, meta, turns, stAt: rep.stAt, owner: new Map(), written: new Map(Object.entries(readJSON(this.sl(dir, 'written.json'), {}))), records: rep.records, busy: false, pending: false, recovered };
    if (recovered) this.log(`Recovered "${dir}": ${recovered}.`);
    if (rep.bad) this.log(`Skipped ${rep.bad} damaged line(s) at the end of the journal for "${dir}". The last complete turn was kept.`);
    // Pick up edits you made in Obsidian while the app was closed.
    const { owner } = renderVault(meta, turns); e.owner = owner;
    const changes = this.diskChanges(e, false);
    if (changes.length && applyNoteChanges(meta, changes, owner)) { this.log(`Picked up ${changes.length} note edit(s) made while Storyloom was closed.`); this.journal(e, { t: 'mem', st: meta.st }); }
    this.snapshot(e); this.writeNotes(e);
    return e;
  }

  replay(dir) {
    const txt = readText(this.sl(dir, 'journal.jsonl')) || '';
    let turns = [], stAt = new Map(), st = null, records = 0, bad = 0;
    for (const line of txt.split('\n')) {
      if (!line.trim()) continue;
      let r; try { r = JSON.parse(line); } catch { bad++; continue; }
      records++;
      if (r.t === 'turn') { const p = turns.at(-1); if (p && st && p.n < r.turn.n) stAt.set(p.n, st); turns = turns.filter(x => x.n < r.turn.n); turns.push(r.turn); stAt.set(r.turn.n, r.st); st = r.st; }
      else if (r.t === 'undo') { turns = turns.filter(x => x.n < r.n); st = r.st; for (const k of [...stAt.keys()]) if (k >= r.n) stAt.delete(k); }
      else if (r.t === 'restart') { turns = []; stAt = new Map(); st = r.st; }
      else if (r.t === 'mem') { st = r.st; }
      else if (r.t === 'fix') { const t = turns.find(x => x.n === r.n); if (t) t.ch = r.ch; for (const [k, v] of Object.entries(r.stAt || {})) stAt.set(+k, v); st = r.st; }
      else if (r.t === 'edit') { const t = turns.find(x => x.n === r.n); if (t) { t.text = r.text; t.edits = r.edits; } }
      else if (r.t === 'pic') { const t = turns.find(x => x.n === r.n); if (t) for (const [k, v] of Object.entries(r.f || {})) { if (v == null) delete t[k]; else t[k] = v; } }
      else if (r.t === 'base') { turns = r.turns || []; stAt = new Map(Object.entries(r.stAt || {}).map(([k, v]) => [+k, v])); st = r.st; }
    }
    // A copy, so that playing on doesn't change the state kept for the last turn, which undo goes back to.
    return { turns, stAt, st: st && clone(st), records, bad };
  }

  /* ---------- writing ---------- */
  journal(e, rec) {
    rec.at = Date.now(); appendLine(this.sl(e.dir, 'journal.jsonl'), rec); e.records++;
    if (e.records > 400) this.compact(e);
  }
  compact(e) {
    const keep = e.turns.slice(-40).map(t => t.n), stAt = {};
    for (const n of keep) if (e.stAt.has(n)) stAt[n] = e.stAt.get(n);
    atomicWrite(this.sl(e.dir, 'journal.jsonl'), JSON.stringify({ t: 'base', turns: e.turns, stAt, st: e.meta.st, at: Date.now() }) + '\n');
    e.records = 1;
  }
  snapshot(e) {
    e.meta.updatedAt = Date.now(); e.meta.turnCount = e.turns.length;
    atomicWrite(this.sl(e.dir, 'game.json'), JSON.stringify(e.meta, null, 1));
  }

  // Note files that differ from what the game last wrote, i.e. your edits.
  diskChanges(e, includeDeletes) {
    const base = path.join(this.root, e.dir), seen = new Set(), out = [];
    const walk = (rel) => {
      for (const d of fs.readdirSync(path.join(base, rel), { withFileTypes: true })) {
        // Synced folders on a Mac can hand accented names back in a decomposed form; compare them in the form the game writes.
        const r = nfc(rel ? `${rel}/${d.name}` : d.name);
        if (SKIP.test(r)) continue;
        if (d.isDirectory()) { walk(r); continue; }
        if (!/\.md$/i.test(d.name)) continue;
        seen.add(r);
        const text = readText(path.join(base, r)); if (text == null) continue;
        const known = e.written.get(r);
        if (known === sha(text)) continue;
        if (!known && !e.owner.has(r) && !classify(r, parseNote(text).fm)) continue;
        if (!known && e.owner.has(r)) continue; // never written yet: the game will create it
        out.push({ rel: r, text });
      }
    };
    try { walk(''); } catch {}
    if (includeDeletes) for (const r of e.written.keys()) if (!seen.has(r) && e.owner.has(r)) out.push({ rel: r, text: null });
    return out;
  }

  // Scene pictures live in <story>/Pictures, named by turn and time, so an undone
  // turn's picture never shows up on the new turn that replaces it.
  picDir(e) { return path.join(this.root, e.dir, 'Pictures'); }
  pics(e) {
    let names = []; try { names = fs.readdirSync(this.picDir(e)); } catch { return new Map(); }
    const have = new Set(names), out = new Map();
    for (const t of e.turns) { const f = picFile(t.n, t.at); if (have.has(f)) out.set(t.n, f); }
    return out;
  }
  writeNotes(e) {
    const { files, owner } = renderVault(e.meta, e.turns, this.pics(e)), base = path.join(this.root, e.dir);
    for (const [rel, text] of files) {
      const abs = path.join(base, rel);
      if (readText(abs) !== text) atomicWrite(abs, text);
      e.written.set(rel, sha(text));
    }
    // Notes the game no longer needs (say, you forgot a character in the app) are moved aside, not deleted.
    for (const rel of e.owner.keys()) {
      if (files.has(rel)) continue;
      const abs = path.join(base, rel), cur = readText(abs);
      if (cur != null && sha(cur) === e.written.get(rel)) {
        const to = path.join(base, '.storyloom', 'removed', `${Date.now()}-${rel.replace(/[\/\\]/g, '_')}`);
        fs.mkdirSync(path.dirname(to), { recursive: true }); try { fs.renameSync(abs, to); } catch {}
      }
      e.written.delete(rel);
    }
    e.owner = owner;
    atomicWrite(this.sl(e.dir, 'written.json'), JSON.stringify(Object.fromEntries(e.written)));
  }

  // Pull in edits made in Obsidian. Returns true if anything changed.
  pullEdits(e) {
    const changes = this.diskChanges(e, true); if (!changes.length) return false;
    const n = applyNoteChanges(e.meta, changes, e.owner);
    for (const c of changes) { if (c.text == null) e.written.delete(c.rel); else e.written.set(c.rel, sha(c.text)); }
    if (n) { this.journal(e, { t: 'mem', st: e.meta.st }); this.snapshot(e); }
    this.writeNotes(e);
    return n > 0;
  }

  /* ---------- game actions ---------- */
  create(world, char, narrator, hideObj = null) {
    const id = 'g_' + uid();
    let dir = fname(`${world.title} - ${char.name}`) + ` (${id.slice(-4)})`;
    const w = clone(world); delete w.chars; delete w.lore;   // the lore starts in the story's memory instead
    const st = newGameState(world, char);
    if (narrator) st.narrator = narrator;
    if (hideObj !== null) st.hideObj = hideObj;
    const meta = { app: 'storyloom', version: 1, id, dir, createdAt: Date.now(), updatedAt: Date.now(), world: w, char: { name: char.name, desc: char.desc, skills: char.skills }, initial: clone(st), st, turnCount: 0 };
    fs.mkdirSync(this.sl(dir), { recursive: true });
    const e = { id, dir, meta, turns: [], stAt: new Map(), owner: new Map(), written: new Map(), records: 0, busy: false, pending: false };
    this.snapshot(e); this.writeNotes(e);
    this.entries.set(id, e); this.index.set(id, dir);
    return e;
  }

  // The game state after every turn is also kept in .storyloom/states, so you can
  // branch from any turn or bring back an earlier version, even hundreds of turns back.
  stateName(n, at) { return `T${String(n).padStart(5, '0')}-${Number(at || 0).toString(36)}.json`; }
  stateFile(e, n, at) { return readJSON(this.sl(e.dir, path.join('states', this.stateName(n, at))), null); }
  stateAt(e, t) { if (!t) return null; const m = e.stAt.get(t.n); return m && e.turns.some(x => x === t) ? clone(m) : this.stateFile(e, t.n, t.at); }
  // Called as a new turn starts. What changed since the last one (an edit in the panel or in Obsidian, a new summary)
  // belongs to the time before the new turn, so undoing or regenerating the new turn keeps it.
  beforeTurn(e) {
    const t = e.turns.at(-1); if (!t || same(e.stAt.get(t.n), e.meta.st)) return;
    e.stAt.set(t.n, clone(e.meta.st));
    try { atomicWrite(this.sl(e.dir, path.join('states', this.stateName(t.n, t.at))), JSON.stringify(e.meta.st)); } catch (err) { this.log('Could not keep the state for turn ' + t.n + ': ' + err.message); }
  }
  commitTurn(e, turn) {
    e.turns.push(turn); e.stAt.set(turn.n, clone(e.meta.st));
    try { fs.mkdirSync(this.sl(e.dir, 'states'), { recursive: true }); atomicWrite(this.sl(e.dir, path.join('states', this.stateName(turn.n, turn.at))), JSON.stringify(e.meta.st)); } catch (err) { this.log('Could not keep the state for turn ' + turn.n + ': ' + err.message); }
    this.journal(e, { t: 'turn', turn, st: e.meta.st });   // saved from here on
    this.snapshot(e);
    this.pullEdits(e) || this.writeNotes(e);
    const every = this.cfg.saves?.backupEveryTurns || 5;
    if (turn.n > 0 && turn.n % every === 0) this.backup(e, `turn${turn.n}`);
  }
  commitMem(e) {
    this.journal(e, { t: 'mem', st: e.meta.st });
    this.snapshot(e); this.writeNotes(e);
  }
  canUndo(e) { const t = e.turns; return t.length > 1 && (e.stAt.has(t.at(-2).n) || !!this.stateFile(e, t.at(-2).n, t.at(-2).at)); }
  // Storyteller mode: rewrite a turn's text. The old text is kept with the turn.
  editTurn(e, n, text) {
    const t = e.turns.find(x => x.n === n); if (!t) throw new Error('That turn was not found.');
    text = String(text || '').trim().slice(0, 20000); if (!text) throw new Error('The turn text can\'t be empty.');
    if (text === t.text) return t;
    t.edits = [...(t.edits || []), { text: t.text, at: Date.now() }].slice(-10); t.text = text;
    this.journal(e, { t: 'edit', n, text, edits: t.edits });
    this.snapshot(e); this.writeNotes(e);
    return t;
  }
  // A correction to what a turn put in the records. The saved states from that turn on are corrected as well, so undo,
  // going back to a turn and starting from one don't bring the mistake back.
  correct(e, n, fn) {
    const t = e.turns.find(x => x.n === n); if (!t) throw new Error('That turn was not found.');
    const later = e.turns.filter(x => x.n >= n).map(x => ({ x, st: this.stateAt(e, x) })).filter(y => y.st);
    const ch = fn([e.meta.st, ...later.map(y => y.st)], t); if (!ch) return t;
    t.ch = ch;
    for (const { x, st } of later) {
      if (e.stAt.has(x.n)) e.stAt.set(x.n, st);
      try { atomicWrite(this.sl(e.dir, path.join('states', this.stateName(x.n, x.at))), JSON.stringify(st)); } catch (err) { this.log('Could not correct the state for turn ' + x.n + ': ' + err.message); }
    }
    this.journal(e, { t: 'fix', n, ch, st: e.meta.st, stAt: Object.fromEntries(later.filter(y => e.stAt.has(y.x.n)).map(y => [y.x.n, y.st])) });
    this.snapshot(e); this.writeNotes(e);
    return t;
  }
  // A turn's picture details: the player's own description (and whether it steers the story), what was sent to the image app, and a written description.
  setTurnPic(e, n, f) {
    const t = e.turns.find(x => x.n === n); if (!t) throw new Error('That turn was not found.');
    for (const [k, v] of Object.entries(f)) { if (v == null) delete t[k]; else t[k] = v; }
    this.journal(e, { t: 'pic', n, f }); this.snapshot(e);
    return t;
  }
  // Load game from this turn: a new playthrough that starts from turn n. The original is not touched.
  branch(e, n) {
    const upto = e.turns.filter(t => t.n <= n); if (!upto.length) throw new Error('That turn was not found.');
    const last = upto.at(-1); let st = this.stateAt(e, last), approx = false;
    if (!st) {   // saved before states were kept: rebuild the closest we can
      approx = true; st = clone(e.meta.st);
      st.mem.events = st.mem.events.filter(x => x.n <= n); st.mem.ents = st.mem.ents.filter(x => (x.first ?? 0) <= n);
      st.summary = ''; delete st.chapters; st.sumThrough = -1; st.turn = last.n; st.ended = null; st.sugg = [];
    }
    const id = 'g_' + uid(), dir = fname(`${e.meta.world.title} - ${e.meta.char.name} from turn ${last.n}`) + ` (${id.slice(-4)})`;
    const turns = clone(upto), meta = { ...clone(e.meta), id, dir, createdAt: Date.now(), updatedAt: Date.now(), st, turnCount: turns.length, parentId: e.id, parentDir: e.dir, branchFrom: last.n };
    fs.mkdirSync(this.sl(dir, 'states'), { recursive: true });
    for (const t of turns) { const f = this.sl(e.dir, path.join('states', this.stateName(t.n, t.at))); try { fs.copyFileSync(f, this.sl(dir, path.join('states', this.stateName(t.n, t.at)))); } catch {} }
    try { const pd = path.join(this.root, e.dir, 'Pictures'), nd = path.join(this.root, dir, 'Pictures'); for (const f of fs.readdirSync(pd)) if (turns.some(t => f === picFile(t.n, t.at))) { fs.mkdirSync(nd, { recursive: true }); fs.copyFileSync(path.join(pd, f), path.join(nd, f)); } } catch {}
    const stAt = new Map([[last.n, clone(st)]]);
    const e2 = { id, dir, meta, turns, stAt, owner: new Map(), written: new Map(), records: 0, busy: false, pending: false, approx };
    this.journal(e2, { t: 'base', turns, stAt: Object.fromEntries(stAt), st });
    this.snapshot(e2); this.writeNotes(e2);
    this.entries.set(id, e2); this.index.set(id, dir);
    return e2;
  }
  undo(e) {
    if (!this.canUndo(e)) throw new Error('There is no earlier saved turn to go back to.');
    const last = e.turns.pop(), prev = e.turns.at(-1);
    e.meta.st = unTurn(e.stAt.get(prev.n), e.stAt.get(last.n), e.meta.st, last.n); e.stAt.delete(last.n);
    // Undone back past what the summaries cover: take them from the turn that is now the last, so they don't tell what never happened.
    if (e.meta.st.sumThrough > prev.n) { const was = this.stateAt(e, prev); if (was) { chaptersFrom(e.meta.st, was, e.meta.st); e.meta.st.summary = was.summary; e.meta.st.sumThrough = was.sumThrough; } }
    this.journal(e, { t: 'undo', n: last.n, st: e.meta.st });
    this.snapshot(e); this.writeNotes(e);
    return last;
  }
  restart(e) {
    this.backup(e, 'before-restart');
    const { narrator: nar, notes } = e.meta.st; e.turns = []; e.stAt = new Map(); e.meta.st = clone(e.meta.initial); if (nar) e.meta.st.narrator = clone(nar); if (notes) e.meta.st.notes = clone(notes);
    this.journal(e, { t: 'restart', st: e.meta.st });
    this.snapshot(e); this.writeNotes(e);
  }
  remove(e) {
    this.backup(e, 'before-delete');
    fs.mkdirSync(this.trashDir, { recursive: true });
    fs.renameSync(path.join(this.root, e.dir), path.join(this.trashDir, `${e.dir} ${Date.now()}`));
    this.entries.delete(e.id); this.index.delete(e.id);
  }

  /* ---------- backups ---------- */
  // Rolling backups, plus named saves (reason 'save'), which are never pruned.
  backup(e, reason, name = '') {
    const dir = this.sl(e.dir, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = `${stamp} turn-${e.meta.st.turn} ${reason}.json`;
    atomicWrite(path.join(dir, file), JSON.stringify({ savedAt: Date.now(), reason, name: String(name || '').slice(0, 60), meta: e.meta, turns: e.turns }));
    const all = fs.readdirSync(dir).filter(f => f.endsWith('.json') && !/ save\.json$/.test(f)).sort();
    const keep = this.cfg.saves?.keepBackups || 30;
    for (const f of all.slice(0, Math.max(0, all.length - keep))) try { fs.unlinkSync(path.join(dir, f)); } catch {}
  }
  backups(e) {
    const dir = this.sl(e.dir, 'backups');
    try { return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().reverse().map(f => { const b = readJSON(path.join(dir, f), null); return b && { file: f, savedAt: b.savedAt, reason: b.reason, name: b.name || '', saved: b.reason === 'save', turn: b.meta?.st?.turn ?? 0 }; }).filter(Boolean); } catch { return []; }
  }
  newestBackup(dir) {
    const bd = this.sl(dir, 'backups');
    try { for (const f of fs.readdirSync(bd).filter(f => f.endsWith('.json')).sort().reverse()) { const b = readJSON(path.join(bd, f), null); if (b?.meta?.id) return b; } } catch {}
    return null;
  }
  restore(e, file) {
    if (!/^[\w .:-]+\.json$/.test(file)) throw new Error('That backup name is not valid.');
    const b = readJSON(this.sl(e.dir, path.join('backups', file)), null); if (!b?.meta) throw new Error('That backup can\'t be read.');
    this.backup(e, 'before-restore');
    e.meta.st = b.meta.st; e.turns = b.turns || []; e.meta.world = b.meta.world || e.meta.world; e.stAt = new Map(e.turns.length ? [[e.turns.at(-1).n, clone(b.meta.st)]] : []);
    this.journal(e, { t: 'base', turns: e.turns, stAt: Object.fromEntries(e.stAt), st: e.meta.st });
    this.snapshot(e); this.writeNotes(e);
  }

  /* ---------- worlds: one markdown file each in Storyloom/Worlds ---------- */
  // The first time, the folder is filled with the built-in worlds and a template.
  seedWorlds() {
    if (!fs.existsSync(this.worldDir)) {
      fs.mkdirSync(this.worldDir, { recursive: true });
      for (const w of WORLDS) atomicWrite(path.join(this.worldDir, fileNameFor(w.title)), worldToMd(w));
      atomicWrite(path.join(this.worldDir, '_Template.md'), TEMPLATE);
      this.log(`Added the starter worlds to ${this.worldDir}. Add your own there or with Add story.`);
    }
    // Stories that came with later versions: each is added once, so one you delete stays deleted.
    const mark = path.join(this.worldDir, '.storyloom-starters.json'), had = readJSON(mark, []);
    const add = [...STARTERS_V16, ...STARTERS_V24].filter(w => !had.includes(w.id));
    if (!add.length) return;
    let n = 0;
    for (const w of add) { const f = path.join(this.worldDir, fileNameFor(w.title)); if (!fs.existsSync(f)) { atomicWrite(f, w.md || worldToMd(w)); n++; } }
    atomicWrite(mark, JSON.stringify([...had, ...add.map(w => w.id)], null, 1));
    if (n) this.log(`Added ${n} new ${n === 1 ? 'story' : 'stories'} to ${this.worldDir}.`);
  }
  worlds() {
    const out = [], errors = [];
    try {
      for (const f of fs.readdirSync(this.worldDir).sort()) {
        if (!/\.md$/i.test(f) || f.startsWith('_') || f.startsWith('.')) continue;
        try { out.push(parseWorldMd(fs.readFileSync(path.join(this.worldDir, f), 'utf8'), f)); }
        catch (e) { errors.push({ file: f, error: e.message }); }
      }
    } catch {}
    try { for (const f of fs.readdirSync(this.legacyWorldDir)) { const w = readJSON(path.join(this.legacyWorldDir, f), null); if (w?.id) out.push({ ...w, legacy: true }); } } catch {}
    this.worldErrors = errors;
    return out;
  }
  freeName(title) {
    let name = fileNameFor(title), i = 2;
    while (fs.existsSync(path.join(this.worldDir, name))) name = fileNameFor(title).replace(/\.md$/, ` ${i++}.md`);
    return name;
  }
  // Save a world made by the AI or the form.
  saveWorld(w) {
    fs.mkdirSync(this.worldDir, { recursive: true });
    const name = this.freeName(w.title);
    atomicWrite(path.join(this.worldDir, name), worldToMd(w));
    return parseWorldMd(fs.readFileSync(path.join(this.worldDir, name), 'utf8'), name);
  }
  // Add a world from pasted or uploaded text: a world file, or JSON from an older version.
  importWorld(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    if (!text.trim()) throw new Error('Paste a story file or choose one to load.');
    if (/^\s*\{/.test(text)) { let j; try { j = JSON.parse(text); } catch { throw new Error('That looks like JSON but it can\'t be read.'); } return this.saveWorld(normWorld(j)); }
    const w = parseWorldMd(text);   // checks it before saving
    fs.mkdirSync(this.worldDir, { recursive: true });
    const name = this.freeName(w.title);
    atomicWrite(path.join(this.worldDir, name), text);   // your file as written, extra sections and all
    return parseWorldMd(text, name);
  }
  // A world as one file for another player: the world itself, as it was before anyone played it. A world made from a
  // loaded story holds that story's last passage word for word; it is left out unless it's asked for.
  shareWorld(id, passage = false) {
    const w = this.worlds().find(x => x.id === id); if (!w) throw new Error('That world was not found.');
    let text = w.legacy ? worldToMd(w) : readText(path.join(this.worldDir, w.file)); if (!text) throw new Error('The world file could not be read.');
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (w.resumeText && !passage) text = text.replace(/\n##[ \t]+Where the story stops\b[^\n]*\n[\s\S]*?(?=\n##[ \t]|$)/i, '\n');
    return { name: fname(w.title) + '.md', text, passage: !!w.resumeText };
  }
  deleteWorld(id) {
    const w = this.worlds().find(x => x.id === id); if (!w) return;
    fs.mkdirSync(this.trashDir, { recursive: true });
    if (w.legacy) { try { fs.renameSync(path.join(this.legacyWorldDir, `${w.id}.json`), path.join(this.trashDir, `${w.id}.json`)); } catch {} return; }
    try { fs.renameSync(path.join(this.worldDir, w.file), path.join(this.trashDir, `${Date.now()} ${w.file}`)); } catch {}
  }

  /* ---------- live watching ---------- */
  watch() {
    try {
      this.watcher = fs.watch(this.root, { recursive: true }, (_, file) => {
        if (!file) return; const rel = String(file).replace(/\\/g, '/');
        if (!/\.md$/i.test(rel) || SKIP.test(rel)) return;
        const dir = nfc(rel.split('/')[0]);
        clearTimeout(this.timers.get(dir));
        this.timers.set(dir, setTimeout(() => this.onExternal(dir), 600));
      });
      return true;
    } catch (err) { this.log('Live watching is not available on this system: ' + err.message); return false; }
  }
  onExternal(dir) {
    const e = [...this.entries.values()].find(x => nfc(x.dir) === dir); if (!e) return;
    if (e.busy) { e.pending = true; return; }
    try { if (this.pullEdits(e)) { this.log(`Picked up your edits in "${dir}".`); this.events.memory?.(e.id); } }
    catch (err) { this.log('Could not read your note edits: ' + err.message); }
  }
}
