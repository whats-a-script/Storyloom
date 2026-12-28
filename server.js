// Storyloom local server. Run with: node server.js   (or double-click start.bat, or start.command on a Mac)
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { clone, cleanName, TYPES, readJSON, atomicWrite } from './lib/util.js';
import { IDEAS, normWorld, normNarrator, NARRATORS } from './lib/worlds.js';
import { TEMPLATE } from './lib/worldfiles.js';
import { scanStory } from './lib/scan.js';
import { ScanJobs } from './lib/scanjob.js';
import { createImages, picFile, picRe, MODES, LOOKS } from './lib/images.js';
import { judgePrompt, resolve, narratePrompt, statePrompt, summaryPrompt, wholePrompt, worldPrompt, applyState, nextGoalPrompt, factCount, notedIn, storyTokens, storyRoom, cutsPlot, repeatRules, rollsOn, steerOf } from './lib/engine.js';
import { repeatFilter, writeFresh, storyOnly } from './lib/repeat.js';
import { skillsOf, findTracked, changeTracked } from './lib/rules.js';
import { createAI, stopped } from './lib/ai.js';
import { cleanFacts, newName, heroNow, withHero, MAX_FACTS, MAX_HERO } from './lib/facts.js';
import { chaptersOf, foldChapter, closeChapter } from './lib/chapters.js';
import { present, talkPrompt, cleanAnswer, talkText, MOST_SAID } from './lib/talk.js';
import { STAKES } from './lib/stakes.js';
import { nextToPlan, whoActs, goalPrompt, goalForm, saveGoal, spend, moveGoal } from './lib/goals.js';
import { closest, MEANING_MODEL } from './lib/meaning.js';
import { BACKDROPS, MOODS, stateForm, judgeForm, mergeNotes, turnRecords, correctTurn } from './lib/records.js';
import { fit, sendFitted, tokensIn } from './lib/fit.js';
import { Store, unTurn } from './lib/store.js';
import { createUpdater } from './lib/updater.js';
import { MAC, PLATFORM, W, thisComputer, profileKey, newProfileKey } from './lib/host.js';
import { findToken } from './lib/mac.js';
import { readTerms } from './lib/terms.js';
import { createVoice, MOST_READ } from './lib/voice.js';
import { createNotion, storyPages, TOKEN_PAGE } from './lib/notion.js';

const here = path.dirname(fileURLToPath(import.meta.url));
if (+process.versions.node.split('.')[0] < 22) { console.error(`Storyloom needs Node.js 22 or newer. You have ${process.versions.node}. Get the LTS version from https://nodejs.org`); process.exit(1); }
const say = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

/* ---------- config ---------- */
const cfgFile = process.env.STORYLOOM_CONFIG || path.join(here, 'config.json');
if (!fs.existsSync(cfgFile)) { fs.copyFileSync(path.join(here, 'config.example.json'), cfgFile); say('Created config.json. Open it to set your Obsidian vault folder.'); }
const raw = readJSON(cfgFile, null);
if (!raw) { console.error('config.json is not valid JSON. Fix it or delete it to start fresh.'); process.exit(1); }
const ex = readJSON(path.join(here, 'config.example.json'), {});
// Settings for this computer. The app folder may sync between computers (OneDrive, for
// example), so each computer keeps its own models and tuning under "profiles" in
// config.json, keyed by its name. Anything not set there comes from the shared settings.
const HOST = thisComputer().name;
const profKey = r => profileKey(r);
const prof = (profKey(raw) && raw.profiles[profKey(raw)]) || {};
const cfg = { ...ex, ...raw, ...(prof.vaultPath ? { vaultPath: prof.vaultPath } : {}), ai: { ...ex.ai, ...raw.ai, ...prof.ai }, memory: { ...ex.memory, ...raw.memory, ...prof.memory }, saves: { ...ex.saves, ...raw.saves }, images: { ...ex.images, ...raw.images, ...prof.images } };
delete cfg.profiles;
if (raw.profiles && Object.keys(raw.profiles).length && !profKey(raw)) say(`This ${W.pc} (${HOST}) has no settings of its own yet, so it uses the shared ones. Run ${W.setup} once on this ${W.pc} so it gets models and tuning that fit it.`);
function saveMine(fn) {
  const now = readJSON(cfgFile, raw); now.profiles = now.profiles || {};
  const k = profKey(now) || newProfileKey(now); now.profiles[k] = now.profiles[k] || {}; if (thisComputer().id) now.profiles[k].id = thisComputer().id; fn(now.profiles[k]);
  atomicWrite(cfgFile, JSON.stringify(now, null, 2));
}
if (!cfg.vaultPath || !fs.existsSync(cfg.vaultPath) || /YOUR-NAME/.test(cfg.vaultPath)) {
  const fallback = path.join(here, 'vault');
  say(`The vault folder in config.json wasn't found ("${cfg.vaultPath}"). Using ${fallback} for now; you can open that folder as a vault in Obsidian, or fix vaultPath and restart.`);
  cfg.vaultPath = fallback; fs.mkdirSync(fallback, { recursive: true });
}
if (cfg.allowPhone && !raw.accessKey) { raw.accessKey = crypto.randomBytes(6).toString('hex'); atomicWrite(cfgFile, JSON.stringify(raw, null, 2)); }
cfg.accessKey = raw.accessKey;

// Nothing can be played until the disclaimer and waiver (TERMS.md) is agreed to on this computer, once for each version of it.
const terms = readTerms(here); if (!terms) say('TERMS.md is missing or damaged, so Storyloom can\'t show its disclaimer. Update or reinstall Storyloom.');
let agreed = prof.agreed?.terms || '';
const mayPlay = () => !!terms && agreed === terms.id;

let ai = createAI(cfg.ai);
// When the image app turns up at another address (or for the first time), remember it for this PC.
const images = createImages(cfg.images, cfg.ai, m => say(m), f => { cfg.images = { ...cfg.images, ...f }; saveMine(p => { p.images = { ...(cfg.images || {}), ...(p.images || {}), backend: f.backend, url: f.url, mode: f.mode }; }); });
// Scanning can use another backend (for example "scanBackend": "claude" for speed on a PC without a graphics card).
let scanAI = makeScanAI();
function makeScanAI() { return cfg.ai.scanBackend && cfg.ai.scanBackend !== (cfg.ai.backend || 'ollama') ? createAI({ ...cfg.ai, backend: cfg.ai.scanBackend }) : ai; }
// A model per job: the storyteller writes the story and keeps the records, scanning
// reads stories, and quick jobs (the rules check) can use a tiny model.
const modelInfo = async () => ({ model: cfg.ai.model, scanModel: cfg.ai.scanModel || '', helperModel: cfg.ai.helperModel || '', installed: ai.models ? await ai.models() : [] });
const SMALL = ['qwen2.5:1.5b', 'qwen2.5:3b', 'llama3.2:3b', 'hermes3:3b', 'gemma3:4b', 'phi3.5', 'gemma2:2b', 'llama3.2:1b'];
async function smallModel() {
  if (!scanAI.models || cfg.ai.scanModel) return '';
  const have = (await scanAI.models()).map(n => n.replace(/:latest$/, ''));
  const main = String(cfg.ai.model || '').replace(/:latest$/, '');
  if (SMALL.includes(main)) return '';
  return SMALL.find(m => have.includes(m) || have.includes(m.replace(/:latest$/, ''))) || '';
}
const clients = new Set();
const push = o => { for (const c of clients) c.write(`data: ${JSON.stringify(o)}\n\n`); };
// The natural reading voice is a download the player asks for. It's kept beside config.json.
const voice = createVoice(path.join(path.dirname(path.resolve(cfgFile)), 'voice'), { log: m => say(m), changed: v => push({ type: 'voice', voice: v }) });
const store = new Store(cfg, { log: m => say(m), memory: id => push({ type: 'memory', gameId: id }) });
store.seedWorlds();
const watching = store.watch();
// Whole-story scans run in the background, one at a time, and pause while a turn is written.
const scans = new ScanJobs({
  dir: path.join(store.root, '.storyloom-scans'), store, getAI: () => scanAI, log: m => say(m), push,
  busy: () => [...store.entries.values()].some(e => e.busy),
  beforeRun: async () => { if (images.enabled && await images.free()) say('Freed the image model\'s graphics memory for the scan.'); },
  partSize: () => cfg.ai.scanPartChars || 8000,
  opts: async () => ({ stepSec: cfg.ai.scanStepSeconds || 150, model: cfg.ai.scanModel || '', mainModel: cfg.ai.model, fallbackModel: await smallModel(), numCtx: cfg.ai.scanWholeCtx || 8192, parallel: cfg.ai.scanParallel ?? 2, gpu: scanAI.gpuShare ? name => scanAI.gpuShare(name) : null })
});
scans.kick();

/* ---------- helpers ---------- */
// A talk that isn't finished yet is kept beside the save, so closing the window doesn't lose it.
const talkOf = e => { if (e.talk === undefined) e.talk = readJSON(store.sl(e.dir, 'talk.json'), null); return e.talk && e.talk.after === (e.turns.at(-1)?.n ?? -1) && e.talk.lines?.length ? e.talk : null; };
function keepTalk(e, t) { e.talk = t; atomicWrite(store.sl(e.dir, 'talk.json'), JSON.stringify(t)); }
const pub = e => ({ game: { id: e.id, dir: e.dir, world: e.meta.world, char: heroNow(e.meta), st: e.meta.st, createdAt: e.meta.createdAt, updatedAt: e.meta.updatedAt, parentId: e.meta.parentId || null, branchFrom: e.meta.branchFrom ?? null, approx: !!e.approx }, turns: e.turns, talk: talkOf(e), here: present(e.meta, e.turns, notedIn(e.meta, e.turns.at(-1)?.text || '')), canUndo: store.canUndo(e), recovered: e.recovered || null, pics: Object.fromEntries(store.pics(e)), painting: [...(e.painting || [])], picError: e.picError || null , picCode: !!e.picCode});
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const fail = (res, code, msg) => send(res, code, { error: msg });
function body(req, limit = 2e6) {
  return new Promise((ok, no) => { let b = ''; req.on('data', c => { b += c; if (b.length > limit) { no(new Error(limit > 2e6 ? 'That story is too big to scan in one go (over 10 MB). Scan one part of it at a time.' : 'Request too large')); req.resume(); b = ''; } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch { no(new Error('Bad JSON')); } }); });
}
const isLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
function allowed(req, url) {
  if (isLocal(req)) return true;
  if (!cfg.allowPhone) return false;
  const k = req.headers['x-storyloom-key'] || url.searchParams.get('key') || '';
  return k.length === cfg.accessKey.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(cfg.accessKey));
}
function sanitizeChar(world, c) {
  const base = world.chars?.[0] || {};
  const total = Math.max(...(world.chars || [base]).map(x => Object.values(x.skills || {}).reduce((a, b) => a + b, 0)), 9);
  const skills = {}; for (const k of world.skills) skills[k] = Math.max(0, Math.min(5, Math.round(+c?.skills?.[k] || 0)));
  if (Object.values(skills).reduce((a, b) => a + b, 0) > total) throw new Error('Too many skill points.');
  const pick = world.chars.find(x => x.name === c?.pickName) || base;
  return { name: cleanName(c?.name) || pick.name, desc: String(c?.desc || pick.desc || '').slice(0, 400), skills, items: (pick.items || []).slice(0, 6) };
}
const findWorld = w => store.worlds().find(x => x.id === w?.id) || null;

/* ---------- a turn ---------- */
// A passage that ran out of room stops anywhere, so end it at its last whole sentence.
const wholeSentences = t => /[.!?…]["'”’)*]*$/.test(t) ? t : (t.match(/^[\s\S]*[.!?…]["'”’)*]*(?=\s)/) || [t])[0];
// Said when a turn can't fit even with the least memory. A long direction is the usual reason, so say how long it can be.
function tooLong(over, direct) {
  const words = String(direct || '').split(/\s+/).filter(Boolean).length, size = tokensIn(direct), fits = size ? Math.floor(words * (size - over) / size / 50) * 50 : 0;
  return Object.assign(new Error(words > 150 && fits >= 50
    ? `Your direction is too long for the storyteller to read in one turn. About ${fits} words fit, and yours has ${words}. Split it over a few turns, or raise numCtx in config.json if your computer has the memory for it. Nothing was lost.`
    : 'This story has too much for the storyteller to read at once, even with most of its memory left out. Shorten the storyteller notes or remove a standing direction, or raise numCtx in config.json.'), { long: true });
}
// Finding memories by meaning: off unless it's turned on in Settings, which also downloads the small model for it.
let meaning = { on: cfg.memory.meaning === true, busy: false, done: 0, error: '' };
async function setMeaning(on) {
  meaning = { on: false, busy: false, done: 0, error: '' };
  if (on && !ai.meaning) throw new Error('This needs Ollama.');
  const has = on && (await ai.models()).some(m => m.replace(/:latest$/, '') === MEANING_MODEL);
  const save = v => { meaning = { on: v, busy: false, done: 0, error: '' }; saveMine(p => { p.memory = { ...(p.memory || {}), meaning: v }; }); };
  if (!on || has) return save(!!on);
  const mine = meaning = { on: false, busy: true, done: 0, error: '' };
  ai.pull(MEANING_MODEL, x => { mine.done = x; }).then(() => { if (meaning === mine) save(true); }, err => { if (meaning === mine) meaning = { on: false, busy: false, done: 0, error: err.message }; say('Could not download the memory search model:', err.message); });
}
// What the player's words come close to in meaning. A turn never waits long for it, and never fails because of it.
async function nearIn(e, text, signal) {
  if (!meaning.on || !ai.meaning || !text) return undefined;
  const st = e.meta.st, limit = AbortSignal.any([signal, AbortSignal.timeout(20000)]);
  try { return await closest(t => ai.meaning(MEANING_MODEL, t, limit), store.sl(e.dir, 'meaning.json'), [...chaptersOf(st).filter(c => c.closed).map(c => c.text), ...st.mem.events.map(x => x.text)], text); }
  catch (err) { if (!signal.aborted) say('Memory search by meaning was skipped this turn:', err.message); return undefined; }
}
async function runTurn(e, action, res, direct = null, keep = false, regen = false, talk = null) {
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' });
  const out = o => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(o)}\n\n`); };
  e.planning?.abort();   // a goal being thought up in the background waits, so the turn isn't held up
  const g = e.meta; e.busy = true; let committed = false, finished = false; const before = clone(g.st);
  // Cancel: closing the request (the Cancel button) stops the AI and saves nothing.
  const ac = new AbortController(); res.on('close', () => { if (!finished) ac.abort(); });
  let replaced = null;
  try {
    store.pullEdits(e);
    if (!regen) store.beforeTurn(e);
    if (regen) {
      if (e.turns.at(-1)?.talk) throw new Error('This turn is a talk, so it can\'t be written again. Undo it to talk again.');
      replaced = e.turns.at(-1); if (!replaced) throw new Error('There is no turn to regenerate yet.');
      const prev = e.turns.at(-2), prevSt = prev ? store.stateAt(e, prev) : clone(g.initial);
      if (!prevSt) throw new Error('This turn was saved before regenerating was possible, so it can\'t be regenerated. Undo is still available for recent turns.');
      e.turns.pop();
      g.st = unTurn(prevSt, store.stateAt(e, replaced), g.st, replaced.n);
      if (action === undefined) action = replaced.action;
      if (direct === undefined) { direct = replaced.direct; keep = replaced.keep; }
    }
    if (!talk && !regen && talkOf(e)) throw new Error(`You are still talking with ${e.talk.name}. Finish or drop that talk first.`);
    if (g.st.ended && (action || direct)) throw new Error('This story has ended. Choose Keep playing to go on.');
    if (!action && !direct && e.turns.length) throw new Error('Type an action, a direction for the story, or both.');
    if (direct && keep) addPlot(g.st, direct, e.turns.length ? e.turns.at(-1).n + 1 : 0);
    const n = e.turns.length ? e.turns.at(-1).n + 1 : 0;
    let ev = null;
    // Someone in the story may act on their own goal this turn. Not when the player directs the story.
    const move = action && !direct && !talk ? whoActs(g.st, n) : null;
    const near = talk ? undefined : await nearIn(e, [action, direct].filter(Boolean).join(' '), ac.signal); if (ac.signal.aborted) throw stopped();
    // Check that the turn fits before anything is asked of the AI, so a direction that's too long is caught at once.
    const passage = cut => narratePrompt(g, e.turns, action, ev || { verdict: 'trivial', outcome: 'trivial' }, { ...cfg.memory, near, move, cut }, direct), full = ai.room?.(storyRoom(g, cfg.ai)); let room = full;
    if (room && !(g.world.resumeText && !action && !direct && !e.turns.length)) {
      // With no room for a passage of the length asked for, a shorter one is better than none.
      if (fit(passage, room).over > 0) room = Math.max(room, ai.room(400));
      const f = fit(passage, room); if (f.over > 0) throw tooLong(f.over, direct);
    }
    let left = null;
    if (talk) ev = null;   // nothing was attempted, so nothing is judged
    else if (action && !rollsOn(g)) { ev = { verdict: 'free', outcome: 'free', reason: '' }; out({ type: 'judge', ev }); }
    else if (action) {
      out({ type: 'status', text: 'Judging your action…' });
      const { got } = await sendFitted(cut => judgePrompt(g, e.turns, action, { ...cfg.memory, near, goals: false, cut }, direct), ai.room?.(300), p => ai.json(p, ac.signal, { model: cfg.ai.helperModel || undefined, whole: true, form: judgeForm(Object.keys(skillsOf(g))) }));
      ev = resolve(g, got);
      out({ type: 'judge', ev });
    }
    if (!talk) out({ type: 'status', text: 'The storyteller is writing…' });
    // A world built from a story that starts where the story stops opens with the story's own
    // last passage, word for word, so play picks up exactly where the uploaded text ends.
    const resume = !action && !direct && !e.turns.length && g.world.resumeText;
    let text;
    if (talk) text = talkText(g, talk.name, talk.lines, normNarrator(g.st.narrator, g.world).person);
    else if (resume) { text = g.world.resumeText; out({ type: 'text', text }); }
    else {
      const maxTokens = storyTokens(g, cfg.ai); let tries = 0;
      const write = onText => { if (tries++) out({ type: 'status', text: 'That was repeating itself. Writing it again…' }); return sendFitted(passage, room, p => ai.stream(p, onText, ac.signal, { maxTokens })).then(r => { left = r.cut; return r.got; }); };
      text = (await writeFresh(write, t => out({ type: 'text', text: t }), ai.canned ? {} : repeatRules(g, e.turns, action, direct))).trim();
      text = storyOnly(text);
      if (room !== full) text = wholeSentences(text);
    }
    if (!text) throw new Error('The storyteller returned nothing. Try again.');
    out({ type: 'status', text: 'Updating memory…' });
    let j = null; try { j = (await sendFitted(cut => statePrompt(g, action, ev, text, direct, steerOf(e.turns), cut), ai.room?.(800), p => ai.json(p, ac.signal, { whole: true, form: stateForm(g, factCount(g, text), ev) }))).got; } catch (err) { if (ac.signal.aborted) throw stopped(); say('Record keeper failed, keeping the story without changes:', err.message); }
    if (ac.signal.aborted) throw stopped();
    const turn = { n, action: action || null, direct: direct || null, keep: !!(direct && keep), ev, text, ch: null, at: Date.now(), ...(resume ? { resumed: true } : {}), ...(talk ? { talk: talk.name } : {}) };
    turn.ch = applyState(g, j, n, text, ev, [action, direct, ...(talk?.lines || []).filter(x => x.me).map(x => x.text)].filter(Boolean).join('\n')); g.st.turn = n;
    if (move) { spend(g.st, move.name, n); turn.move = { name: move.name, want: move.want, next: move.next }; }
    if (g.st.needGoal) {
      out({ type: 'status', text: 'Goal reached. Choosing the next one…' });
      let next = '';
      try { const r = await ai.json(nextGoalPrompt(g, text.slice(-1500)), ac.signal, { maxTokens: 200 }); next = String(r?.objective || '').replace(/\s+/g, ' ').trim().slice(0, 200); } catch (err) { if (ac.signal.aborted) throw stopped(); say('Could not choose the next goal:', err.message); }
      g.st.objective = next || 'Follow the story\'s open threads and see where they lead.'; delete g.st.needGoal;
      if (turn.ch.goal) turn.ch.goal.next = g.st.objective;
    }
    if (j && typeof j.picture === 'string' && j.picture.trim()) turn.pic = j.picture.replace(/\s+/g, ' ').trim().slice(0, 400);
    // The live background behind this moment: a scene and a mood, each from a short list.
    { const sc = String(j?.backdrop || '').toLowerCase().trim(), md = String(j?.mood || '').toLowerCase().trim();
      const bg = { ...(BACKDROPS.includes(sc) ? { scene: sc } : {}), ...(MOODS.includes(md) ? { mood: md } : {}) }; if (bg.scene || bg.mood) turn.bg = bg; }
    if (j && typeof j.secret === 'string' && j.secret.trim()) turn.secret = j.secret.trim().slice(0, 600);
    if (direct) { const lg = g.st.mem.events.findLast(x => x.n === n); if (lg) lg.direct = direct; }
    if (replaced) turn.versions = [...(replaced.versions || []), versionOf(replaced)].slice(-5);
    store.commitTurn(e, turn); committed = true; if (talk) keepTalk(e, null);
    if (left?.focus != null) say(`Turn ${n} was long, so some older memory was left out of it to fit what the model can read (numCtx ${cfg.ai.numCtx || 8192}).`);
    out({ type: 'done', ...pub(e), turn, ...(room !== full ? { note: 'There was a lot to read this turn, so this passage had to be kept short. Shorter directions or storyteller notes leave more room for the story.' } : cutsPlot(g, left) ? { note: 'This turn was very long, so the storyteller only read the start of your longest standing directions. Shorten them to have them followed in full.' } : {}) });
  } catch (err) {
    if (!committed) { g.st = before; if (replaced && e.turns.at(-1) !== replaced) e.turns.push(replaced); }
    if (err.cancelled || ac.signal.aborted) say('Turn cancelled. Nothing was saved.');
    else say('Turn failed:', err.message);
    out({ type: 'error', long: !!err.long, message: err.cancelled || ac.signal.aborted ? 'Turn cancelled. Nothing was saved.' : err.message || 'Something went wrong.', cancelled: !!(err.cancelled || ac.signal.aborted) });
  } finally {
    finished = true; e.busy = false; res.end();
    if (e.pending) { e.pending = false; store.onExternal(e.dir); }
    if (committed) { summarize(e).then(() => plan(e)); const t = e.turns.at(-1); if (images.wants({ ...t, ended: e.meta.st.ended }, e.meta.st.mem.events.findLast(x => x.n === t.n)?.key)) paint(e, t); }
  }
}
// An earlier version of a turn, kept when you regenerate. Its game state stays in the states folder.
const versionOf = t => ({ action: t.action, direct: t.direct, keep: t.keep, ev: t.ev, text: t.text, ch: t.ch, secret: t.secret, pic: t.pic, picOwn: t.picOwn, picSteer: t.picSteer, bg: t.bg, at: t.at, edits: t.edits });

// Put an earlier version of the latest turn back, keeping edits made since.
function useVersion(e, k) {
  const cur = e.turns.at(-1), v = cur?.versions?.[k]; if (!v) throw new Error('That version was not found.');
  const vSt = store.stateFile(e, cur.n, v.at), curSt = store.stateAt(e, cur);
  if (!vSt) throw new Error('That version\'s saved state is missing, so it can\'t be put back.');
  const g = e.meta, n = cur.n;
  const st = unTurn(vSt, curSt, g.st, n);
  st.mem.events = [...st.mem.events.filter(x => x.n !== n), ...vSt.mem.events.filter(x => x.n === n)].sort((a, b) => a.n - b.n);
  for (const key of ['health', 'inv', 'location', 'time', 'objective', 'goals', 'secret', 'sugg', 'ended', 'turn']) if (JSON.stringify(g.st[key]) === JSON.stringify(curSt?.[key])) st[key] = clone(vSt[key]);
  const turn = { ...clone(v), n, versions: [...cur.versions.filter((_, i) => i !== k), versionOf(cur)].slice(-5) };
  e.turns.pop(); g.st = st; store.commitTurn(e, turn, { keepAt: true });
}

// Export story: one Markdown file, a "## Turn N" heading per turn, in order.
function exportStory(e, { secret = false, from = null, to = null } = {}) {
  const g = withHero(e.meta), lo = from == null || from === '' ? -Infinity : +from, hi = to == null || to === '' ? Infinity : +to;
  const s = g.st, objective = s.hideObj && !s.ended ? '(secret)' : s.objective;
  let md = `# ${g.world.title}\n\n*${g.char.name}, turns ${Math.max(lo, e.turns[0]?.n ?? 0)} to ${Math.min(hi, e.turns.at(-1)?.n ?? 0)}. Exported ${new Date().toLocaleString()} from Storyloom.*\n\n## Background\n\n${g.world.background}\n\n## Character\n\n**${g.char.name}.** ${g.char.desc}\n\nSkills: ${Object.entries(g.char.skills).map(([k, v]) => `${k} ${v}`).join(', ')}\n\nObjective: ${objective}\n`;
  for (const t of e.turns) {
    if (t.n < lo || t.n > hi) continue;
    md += `\n## Turn ${t.n}\n\n`;
    if (t.direct) md += `> Direction${t.keep ? ' (standing)' : ''}: ${t.direct}\n\n`;
    if (t.action) md += `*${t.action.replace(/\*/g, '')}*\n\n`;
    md += `${t.text.trim()}\n`;
    if (secret && t.secret) md += `\n> Secret info: ${t.secret}\n`;
  }
  return md;
}

// Save to Notion (optional). The player's key and the pages each story was saved to are kept in this
// computer's own settings, and the key is never sent to the browser.
let notion = { ...(prof.notion || {}) };
const notionSaving = new Set();
function setNotion(f) { notion = { ...notion, ...f }; for (const k of Object.keys(notion)) if (notion[k] == null) delete notion[k]; saveMine(p => { p.notion = notion; }); }
const notionFor = token => createNotion({ token, api: cfg.notion?.api });
function notionState(req, e) {
  const s = notion.stories?.[e.id];
  return { connected: !!notion.token, workspace: notion.workspace || '', canConnect: isLocal(req), tokenPage: TOKEN_PAGE, saved: s?.pages?.length ? { url: s.pages[0].url, pages: s.pages.length, at: s.at } : null };
}
async function saveToNotion(e, { secret = false, fresh = false } = {}) {
  if (!notion.token) throw new Error('Connect your Notion account first.');
  if (!e.turns.length) throw new Error('There is nothing to save yet. Play the first turn.');
  if (notionSaving.has(e.id)) throw new Error('This story is already being saved to Notion.');
  notionSaving.add(e.id);
  try {
    const pages = storyPages(e.meta, e.turns, { secret });
    const keep = (list, at = null) => setNotion({ stories: { ...notion.stories, [e.id]: { pages: list.slice(), at } } });   // no time until every page is written
    keep(await notionFor(notion.token).save(pages, fresh ? [] : notion.stories?.[e.id]?.pages, list => keep(list)), Date.now());
    say(`Saved "${e.dir}" to Notion.`);
  } finally { notionSaving.delete(e.id); }
}

// One picture at a time, so the graphics card isn't asked for two at once.
let paintQueue = Promise.resolve();
const imagesInfo = async () => ({ enabled: images.enabled, backend: images.backend, app: images.appName, canLeave: images.canLeaveLU, mode: images.mode, ...(await images.health()), paired: images.luPaired });
function paint(e, t) {
  e.painting = e.painting || new Set(); if (e.painting.has(t.n)) return;
  e.painting.add(t.n); e.picError = null; e.picCode = false; push({ type: 'picture', gameId: e.id, n: t.n, state: 'start' });
  paintQueue = paintQueue.then(async () => {
    try {
      if (!e.turns.some(x => x.n === t.n && x.at === t.at)) return;
      const cur = e.turns.find(x => x.n === t.n && x.at === t.at) || t;
      const r = await images.make(e.meta.world, cur.picOwn || cur.pic || cur.text.slice(0, 400), path.join(store.picDir(e), picFile(t.n, t.at)), { own: !!cur.picOwn });
      store.setTurnPic(e, t.n, { picUsed: r?.prompt || null, picAt: Date.now(), picDesc: null });
      store.writeNotes(e);
    } catch (err) { e.picError = err.message; e.picCode = !!err.needCode; }
    finally { e.painting.delete(t.n); push({ type: 'picture', gameId: e.id, n: t.n, state: 'done' }); }
  });
}

// Think up what one of the story's people wants or does next, after a turn. At most one a turn, and a new turn stops it.
async function plan(e) {
  const st = e.meta.st, who = !e.busy && !st.ended && !ai.canned && nextToPlan(st); if (!who || e.planning) return;
  const ac = e.planning = new AbortController();
  try {
    const p = goalPrompt(e.meta, who); if (ai.room && tokensIn(p) > ai.room(300)) return;
    const j = await ai.json(p, ac.signal, { model: cfg.ai.helperModel || undefined, maxTokens: 220, temperature: 0.7, form: goalForm });
    if (!ac.signal.aborted && !e.busy && e.meta.st === st && st.mem.ents.includes(who) && saveGoal(st, who.name, j)) store.commitMem(e);
  } catch (err) { if (!ac.signal.aborted) say(`Could not think up what ${who.name} wants:`, err.message); }
  finally { if (e.planning === ac) e.planning = null; }
}
async function summarize(e) {
  const s = e.meta.st, last = e.turns.at(-1)?.n || 0;
  if (e.summing || last - s.sumThrough <= (cfg.memory.summarizeAfter || 10)) return;
  let fold = e.turns.filter(t => t.n > s.sumThrough && t.n <= last - 5); if (!fold.length) return;
  // Long turns are folded in a few at a time, as many as the model can read at once. The rest follow after the next turn.
  const room = ai.room?.(800); if (room) while (fold.length > 1 && tokensIn(summaryPrompt(e.meta, fold)) > room) fold = fold.slice(0, -1);
  e.summing = true;
  try {
    let raw; for (;;) { try { raw = await ai.text(summaryPrompt(e.meta, fold)); break; } catch (err) { if (!err.tooLong || fold.length < 2) throw err; fold = fold.slice(0, -1); } }
    const txt = repeatFilter()(raw).text, upto = fold.at(-1).n;
    if (txt && !e.busy) {
      const st = e.meta.st, done = foldChapter(st, txt.slice(0, 2500), upto); store.commitMem(e); push({ type: 'memory', gameId: e.id });
      // The chapter is long enough: close it, and fold it into the summary of the whole story. If that fails, the next fold tries again.
      if (done) {
        const whole = st.summary ? repeatFilter()(await ai.text(wholePrompt(e.meta, done))).text.slice(0, 3000) : done.text;
        if (whole && !e.busy && e.meta.st === st) { closeChapter(st, whole); store.commitMem(e); push({ type: 'memory', gameId: e.id }); }
      }
    }
  } catch (err) { say('Summary skipped:', err.message); }
  e.summing = false;
}

// Directions have no fixed limit: what fits is checked when the turn is played. Line breaks are kept; only a runaway paste (over 50,000 characters) is cut.
const cleanDir = v => String(v ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 50000);
// Stats for one story: dice rolls and health on or off, skills renamed, added, removed, changed
// or turned off, and tracked values turned off or set. Kept with the story's state.
function setStats(e, b) {
  const g = e.meta, s = g.st, next = { ...(s.stats || {}) };
  if (typeof b.rolls === 'boolean') next.rolls = b.rolls;
  if (b.die != null && b.die !== '') { if (![20, 24].includes(+b.die)) throw new Error('The die can be a d20 or a d24.'); next.die = +b.die; }
  if (typeof b.health === 'boolean') { next.health = b.health; if (b.health && s.ended === 'defeat' && s.health <= 0) s.health = 1; }
  if (Number.isFinite(+b.hp) && b.hp !== null && b.hp !== '') s.health = Math.max(0, Math.min(10, Math.round(+b.hp)));
  if (Array.isArray(b.skills)) {
    if (b.skills.length > 8) throw new Error('A character can have up to 8 skills.');
    const skills = {}, off = [], mod = {};
    for (const x of b.skills) {
      const name = cleanName(x?.name).slice(0, 24); if (!name) throw new Error('Every skill needs a name.');
      if (Object.keys(skills).some(k => k.toLowerCase() === name.toLowerCase())) throw new Error(`There are two skills called ${name}.`);
      skills[name] = Math.max(0, Math.min(5, Math.round(+x.value || 0)));
      if (x.on === false) off.push(name);
      const from = typeof x.from === 'string' ? x.from : name; if (s.skillMod?.[from]) mod[name] = s.skillMod[from];
    }
    next.skills = skills; next.off = off; s.skillMod = mod;
  }
  if (Array.isArray(b.tracked)) {
    const offT = [];
    for (const x of b.tracked) {
      const t = findTracked(g.world, x?.name); if (!t) continue;
      if (x.on === false) offT.push(t.name);
      if (x.value !== undefined && x.value !== null) { s.tracked = s.tracked || {}; s.tracked[t.name] = changeTracked(t, s.tracked[t.name], '=', String(x.value)); }
    }
    next.trackedOff = offT;
  }
  s.stats = next;
}
function addPlot(s, text, n) {
  text = cleanDir(text); if (!text) throw new Error('Write the direction first.');
  s.plot = s.plot || [];
  if (s.plot.some(p => p.text.toLowerCase() === text.toLowerCase())) return;
  if (s.plot.length >= 12) throw new Error('You already have 12 standing directions. Remove one first.');
  s.plot.push({ id: 'p' + crypto.randomBytes(3).toString('hex'), text, n });
}
function memoryOp(e, b) {
  const s = e.meta.st, m = s.mem;
  if (b.op === 'summary') s.summary = String(b.text || '').slice(0, 3000);
  else if (b.op === 'chapter') { s.chapters = chaptersOf(s).map(c => ({ ...c })); const c = s.chapters[+b.i]; if (!c) throw new Error('That chapter was not found.'); c.text = String(b.text || '').slice(0, 2500); }
  else if (b.op === 'key') { const ev = m.events.find(x => x.n === +b.n); if (ev) { ev.key = !!b.on; if (b.on) ev.star = true; else { delete ev.star; if (ev.weight > 3) ev.weight = 3; } } }
  else if (b.op === 'delEnt') { const k = m.ents.findIndex(x => x.name === b.name); if (k >= 0) m.ents.splice(k, 1); }
  else if (b.op === 'stakes') { if (!Object.hasOwn(STAKES, b.value)) throw new Error('Unknown stakes.'); s.stakes = b.value; }
  else if (b.op === 'costDel') s.costs = (s.costs || []).filter((_, i) => i !== +b.i);
  else if (b.op === 'agenda') { if (b.on) delete s.agendaOff; else s.agendaOff = true; }
  else if (b.op === 'mergeEnt') mergeNotes(s, String(b.name), String(b.into));
  else if (b.op === 'putEnt') {
    const name = cleanName(b.name); if (!name) throw new Error('A note needs a name.');
    const type = TYPES.includes(b.type) ? b.type : 'character', note = String(b.note || '').trim().slice(0, 300), facts = Array.isArray(b.facts) ? cleanFacts(b.facts).slice(0, MAX_FACTS) : null;
    const cur = b.old ? m.ents.find(x => x.name === b.old) : null;
    const clash = m.ents.find(x => x.name.toLowerCase() === name.toLowerCase() && x !== cur);
    if (clash) throw new Error(`There is already a note called ${clash.name}.`);
    if (cur) moveGoal(s, cur.name, name);
    if (b.goal && typeof b.goal === 'object' && type === 'character') { if (!saveGoal(s, name, b.goal) && s.agenda?.[name]) { const { [name]: _, ...rest } = s.agenda; s.agenda = rest; } }
    if (cur) Object.assign(cur, { name, type, note, ...(facts ? { facts } : {}) }); else m.ents.push({ name, type, note, facts: facts?.length ? facts : cleanFacts([note]), links: [], extra: '', first: s.turn, last: s.turn });
  } else if (b.op === 'hero') {
    // Who the hero is now, set by the player. set: from here on only the player changes the name and pronouns.
    const name = cleanName(b.name).slice(0, 40); if (!name) throw new Error('Your character needs a name.');
    const was = heroNow(e.meta).name, summary = s.summary;
    s.hero = { name, pronouns: String(b.pronouns || '').replace(/[^\p{L}\/ ]/gu, '').trim().slice(0, 24), lines: cleanFacts(b.lines).slice(0, MAX_HERO), set: true };
    if (was !== name && was !== e.meta.char.name) { const now = t => newName({ char: { name: was }, st: s }, t); s.summary = now(summary); if (s.chapters) s.chapters = s.chapters.map(c => ({ ...c, text: now(c.text) })); }
  } else if (b.op === 'keepPlaying') { s.ended = null; s.endedKept = true; }
  else if (b.op === 'narrator') s.narrator = normNarrator(b, e.meta.world);
  else if (b.op === 'notes') { s.notes = { mine: String(b.mine ?? s.notes?.mine ?? '').slice(0, 8000), ai: String(b.ai ?? s.notes?.ai ?? '').slice(0, 8000) }; }
  else if (b.op === 'revealObj') s.hideObj = false;
  else if (b.op === 'hideObj') s.hideObj = true;
  else if (b.op === 'stats') setStats(e, b);
  else if (b.op === 'objMode') {
    if (b.mode === 'none') { s.noObj = true; s.objective = ''; s.goals = { on: false, done: s.goals?.done || [] }; }
    else { s.noObj = false; if (!s.objective) s.objective = e.meta.world.objective; s.hideObj = b.mode === 'secret'; }
  }
  else if (b.op === 'goals') { s.goals = { on: !!b.on, done: s.goals?.done || [] }; if (b.on && s.ended === 'victory') { s.ended = null; s.endedKept = false; } }
  else if (b.op === 'plotAdd') addPlot(s, b.text, s.turn);
  else if (b.op === 'plotDel') s.plot = (s.plot || []).filter(p => p.id !== b.id);
  else throw new Error('Unknown change.');
  store.commitMem(e);
}

/* ---------- routes ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (!url.pathname.startsWith('/api/')) {
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (!/^[\w.-]+$/.test(file)) return fail(res, 404, 'Not found');
      const abs = path.join(here, 'public', file);
      if (!fs.existsSync(abs)) return fail(res, 404, 'Not found');
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain', '.woff2': 'font/woff2' }[path.extname(abs)] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': /^(text|application|image\/svg)/.test(type) ? type + '; charset=utf-8' : type, 'cache-control': type === 'font/woff2' ? 'max-age=604800' : 'no-cache' }); return fs.createReadStream(abs).pipe(res);
    }
    if (!allowed(req, url)) return fail(res, 401, 'This device needs the access link shown in the Storyloom window on your ' + W.pc + '.');
    const p = url.pathname.split('/').filter(Boolean).slice(1), M = req.method;

    if (p[0] === 'terms' && M === 'GET') return terms ? send(res, 200, { ...terms, agreed: mayPlay(), here: isLocal(req) }) : fail(res, 500, 'The disclaimer file (TERMS.md) is missing. Update or reinstall Storyloom.');
    if (p[0] === 'terms' && M === 'POST') {
      if (!isLocal(req)) return fail(res, 403, 'Agree on the computer that runs Storyloom first.');
      const b = await body(req); if (!terms || b.id !== terms.id || b.adult !== true) return fail(res, 400, 'The disclaimer has changed. Reload the page and read it again.');
      saveMine(p => { p.agreed = { terms: terms.id, version: updater.version(), at: new Date().toISOString() }; }); agreed = terms.id; say('The disclaimer was agreed to on this computer.');
      return send(res, 200, { ok: true });
    }
    if (!mayPlay() && !['state', 'events', 'update'].includes(p[0]) && !(p[0] === 'scans' && !p[1] && M === 'GET')) return fail(res, 403, 'Read and agree to the disclaimer on the start menu first.');

    if (p[0] === 'events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); res.write(': hi\n\n');
      clients.add(res); const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(ping); clients.delete(res); }); return;
    }
    if (p[0] === 'state' && M === 'GET') {
      return send(res, 200, { info: { agreed: mayPlay(), voice: voice.status(), meaning: ai.meaning ? meaning : null, platform: MAC ? 'mac' : 'pc', backend: ai.name, model: ai.model, ai: await ai.health(), gpu: ai.gpuShare ? await ai.gpuShare() : null, models: (cfg.ai.backend || 'ollama') === 'ollama' ? await modelInfo() : null, images: await imagesInfo(), version: updater.version(), update: updateInfo, updated: justUpdated, vault: cfg.vaultPath, folder: cfg.folder, obsidianVault: path.basename(cfg.vaultPath), watching }, worlds: store.worlds(), worldErrors: store.worldErrors, worldsFolder: store.worldDir, ideas: IDEAS, narrators: Object.fromEntries(Object.entries(NARRATORS).map(([k, v]) => [k, v.label])), games: store.scan() });
    }
    if (p[0] === 'update') {
      if (!isLocal(req)) return fail(res, 403, `Updates can only be started on the ${W.pc} that runs Storyloom.`);
      if (p[1] === 'check' && M === 'POST') return send(res, 200, { update: await checkUpdate() });
      if (!p[1] && M === 'POST') {
        if (scans.running || [...store.entries.values()].some(e => e.busy || e.painting?.size)) return fail(res, 400, 'Wait for the current turn or scan to finish, then update.');
        say('Updating Storyloom...');
        const r = await updater.apply(); updateInfo = { current: r.to, latest: r.to, available: false, at: Date.now() };
        // start.bat (start.command on a Mac) restarts Storyloom on exit code 75. An older start.bat picks up the new one's restart lines too.
        const restart = r.changed && (process.env.STORYLOOM_LOOP === '1' || PLATFORM === 'win32');
        send(res, 200, { ...r, restart });
        if (restart) { say('Restarting with the new version...'); setTimeout(() => process.exit(75), 400); }
        return;
      }
    }
    if (p[0] === 'voice') {
      if (!p[1] && M === 'GET') return send(res, 200, { voice: voice.status() });
      if (p[1] === 'say' && M === 'POST') {
        const b = await body(req); if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > MOST_READ) return fail(res, 400, 'Nothing to read, or too much for one go.');
        const wav = await voice.read(b.text, b.voice); res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': wav.length, 'cache-control': 'no-store' }); return res.end(wav);
      }
      if (M === 'POST' && ['install', 'cancel', 'remove'].includes(p[1])) {
        if (!isLocal(req)) return fail(res, 403, 'Do this on the computer that runs Storyloom.');
        return send(res, 200, { voice: await voice[p[1]]() });
      }
    }
    if (p[0] === 'meaning' && M === 'GET') return send(res, 200, { meaning: ai.meaning ? meaning : null });
    if (p[0] === 'settings' && M === 'POST') {
      const b = await body(req);
      if (typeof b.meaning === 'boolean') { await setMeaning(b.meaning); return send(res, 200, { meaning }); }
      if (b.imageMode !== undefined) {
        if (!MODES.includes(b.imageMode)) return fail(res, 400, 'Unknown picture setting.');
        if (!images.enabled && b.imageMode !== 'off') return fail(res, 400, 'Pictures need Locally Uncensored. Pair it first, in the menu under Scene pictures.');
        images.mode = b.imageMode; saveMine(p => { p.images = { ...(p.images || {}), mode: b.imageMode }; });
      }
      if (b.imageLook !== undefined) {
        if (!LOOKS.includes(b.imageLook)) return fail(res, 400, 'Unknown picture look.');
        images.look = b.imageLook; saveMine(p => { p.images = { ...(p.images || {}), look: b.imageLook }; });
      }
      if (b.luModel !== undefined) {
        if (typeof b.luModel !== 'string' || b.luModel.length > 200) return fail(res, 400, 'That model name is not valid.');
        images.luModel = b.luModel; saveMine(p => { p.images = { ...(p.images || {}), luModel: b.luModel }; });
      }
      if (b.models && typeof b.models === 'object') {
        const ok = v => typeof v === 'string' && (v === '' || /^[\w.:\/-]{1,80}$/.test(v));
        const m = b.models; if (![m.model, m.scanModel, m.helperModel].every(v => v === undefined || ok(v))) return fail(res, 400, 'That model name is not valid.');
        if (m.model === '') return fail(res, 400, 'Choose a storyteller model.');
        for (const k of ['model', 'scanModel', 'helperModel']) if (m[k] !== undefined) cfg.ai[k] = m[k];
        saveMine(p => { p.ai = { ...(p.ai || {}), model: cfg.ai.model, scanModel: cfg.ai.scanModel || '', helperModel: cfg.ai.helperModel || '' }; });
        ai = createAI(cfg.ai); scanAI = makeScanAI();
        say(`Models: storyteller ${cfg.ai.model}, scanning ${cfg.ai.scanModel || 'same as storyteller'}, quick jobs ${cfg.ai.helperModel || 'same as storyteller'}.`);
        return send(res, 200, { models: await modelInfo() });
      }
      return send(res, 200, { mode: images.mode });
    }
    if (p[0] === 'notion' && !p[1] && (M === 'POST' || M === 'DELETE')) {
      if (!isLocal(req)) return fail(res, 403, 'Connect or disconnect Notion on the computer that runs Storyloom.');
      if (M === 'DELETE') { setNotion({ token: null, workspace: null }); return send(res, 200, { ok: true }); }
      const token = String((await body(req)).token || '').trim();
      if (!/^[\x21-\x7e]{20,500}$/.test(token)) return fail(res, 400, 'That doesn\'t look like a Notion key. Copy the whole key from Notion and paste it here.');
      const { workspace } = await notionFor(token).me();
      setNotion({ token, workspace }); say('Connected to Notion.');
      return send(res, 200, { ok: true });
    }
    if (p[0] === 'pictures' && p[1] === 'app' && M === 'GET') return send(res, 200, { images: await imagesInfo() });
    // Which app draws the pictures: Locally Uncensored, paired with its code, or the one used before it.
    if (p[0] === 'pictures' && p[1] === 'app' && M === 'POST') {
      if (!isLocal(req)) return fail(res, 403, `Change the picture app on the ${W.pc} that runs Storyloom.`);
      const b = await body(req);
      if (b.app === 'lu') {
        let set; try { set = await images.useLU(b.code); } catch (err) { return fail(res, 400, err.message); }
        saveMine(p => { p.images = { ...(p.images || {}), ...set }; }); say('Pictures are now drawn by Locally Uncensored.');
      } else if (b.app === 'clear') { await images.clearLU(); say('Cleared the connection to Locally Uncensored.');
      } else if (b.app === 'other') { const set = await images.leaveLU(); saveMine(p => { p.images = { ...(p.images || {}), ...set }; }); say('Pictures are now drawn by the image app used before.'); }
      else return fail(res, 400, 'Unknown picture app.');
      return send(res, 200, { images: await imagesInfo() });
    }
    if (p[0] === 'pictures' && p[1] === 'test' && M === 'POST') {
      const file = path.join(store.root, '.storyloom-test.png'); try { fs.rmSync(file, { force: true }); } catch {}
      say('Testing pictures...');
      const r = await images.test(file);
      if (r.ok) { r.image = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'); try { fs.rmSync(file, { force: true }); } catch {} }
      say(r.ok ? `Test picture made in ${r.seconds}s with ${r.model || 'the image app'} at ${r.url}.` : 'Test picture failed: ' + r.error);
      return send(res, 200, { ...r, enabled: images.enabled, health: await images.health() });
    }
    if (p[0] === 'scans') {
      if (!p[1] && M === 'GET') return send(res, 200, { jobs: scans.list() });
      if (!p[1] && M === 'POST') { const b = await body(req, 10e6); return send(res, 200, scans.create(b.text, { name: b.name, start: b.start })); }
      const j = p[1] && scans.get(p[1]); if (!j) return fail(res, 404, 'That scan was not found.');
      if (M === 'DELETE' && !p[2]) { scans.remove(j.id); return send(res, 200, { ok: true }); }
      if (M === 'POST' && p[2] === 'pause') return send(res, 200, { job: scans.pause(j.id) });
      if (M === 'POST' && p[2] === 'resume') return send(res, 200, { job: scans.resume(j.id) });
      if (M === 'POST' && p[2] === 'build') { const b = await body(req); return send(res, 200, { job: scans.build(j.id, b.start) }); }
    }
    if (p[0] === 'worlds') {
      if (p[1] === 'template' && M === 'GET') return send(res, 200, { text: TEMPLATE });
      if (p[1] === 'scan' && M === 'POST') {
        const b = await body(req, 10e6);
        res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' });
        const ac = new AbortController(); let done = false, last = null;
        const out = o => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(o)}\n\n`); };
        res.on('close', () => { if (!done) { ac.abort(); say('Scan cancelled.'); } });
        // A heartbeat every few seconds keeps the time counting on screen during a slow step.
        const beat = setInterval(() => { if (last) out({ type: 'status', ...last, elapsed: Date.now() - last.at + last.elapsed }); }, 4000);
        const quick = b.quick !== false;
        say(`Scanning a story (${Math.round(String(b.text || '').length / 1000)}k characters, ${quick ? 'quick scan' : 'full scan'})...`);
        if (images.enabled && await images.free()) say('Freed the image model\'s graphics memory for the scan.');
        try {
          const r = await scanStory(scanAI, b.text, { name: String(b.name || '').slice(0, 80), signal: ac.signal, stepSec: cfg.ai.scanStepSeconds || 150, log: m => say(m), quick, model: cfg.ai.scanModel || '', numCtx: cfg.ai.scanNumCtx || 4096, gpu: scanAI.gpuShare ? name => scanAI.gpuShare(name) : null, mainModel: cfg.ai.model, fallbackModel: await smallModel(), start: b.start === 'end' ? 'end' : 'beginning', onStatus: s => { last = { ...s, at: Date.now() }; out({ type: 'status', ...s }); } });
          say(`Scanned a story in ${r.seconds}s: ${r.world.title}, ${r.world.chars.length} playable characters, ${r.parts} part${r.parts > 1 ? 's' : ''}${r.sampled ? ` sampled from ${r.total}` : ''}${r.skipped.length ? `, ${r.skipped.length} skipped (${r.skipWhy})` : ''}.`);
          out({ type: 'done', md: r.md, title: r.world.title, chars: r.world.chars.map(c => c.name), cast: r.notes.characters.map(c => c.name), themes: r.notes.themes, places: r.notes.places.map(p => p.name), sampled: r.sampled, parts: r.parts, total: r.total, skipped: r.skipped, skipWhy: r.skipWhy, seconds: r.seconds, warn: r.warn, start: r.start });
        } catch (err) { if (!ac.signal.aborted) { say('Scan failed:', err.message); out({ type: 'error', message: err.message }); } }
        finally { done = true; clearInterval(beat); res.end(); }
        return;
      }
      if (p[1] === 'import' && M === 'POST') { const b = await body(req); return send(res, 200, store.importWorld(b.text)); }
      if (!p[1] && M === 'POST') { const b = await body(req); const idea = String(b.idea || '').trim().slice(0, 400); if (!idea) return fail(res, 400, 'Describe the world first.'); return send(res, 200, store.saveWorld(normWorld(await ai.json(worldPrompt(idea))))); }
      if (p[2] === 'share' && M === 'POST') { const b = await body(req); return send(res, 200, store.shareWorld(p[1], b.passage === true)); }
      if (M === 'DELETE' && p[1]) { store.deleteWorld(p[1]); return send(res, 200, { ok: true }); }
    }
    if (p[0] === 'games') {
      if (!p[1] && M === 'POST') {
        const b = await body(req); const w = findWorld(b.world); if (!w) return fail(res, 400, 'That world was not found.');
        const e = store.create(w, sanitizeChar(w, b.char), b.narrator ? normNarrator(b.narrator, w) : null, typeof b.hideObj === 'boolean' ? b.hideObj : null); if (b.stats === true && (e.meta.st.stats?.rolls === false || e.meta.st.stats?.health === false)) { for (const st of [e.meta.st, e.meta.initial]) { delete st.stats.rolls; delete st.stats.health; } store.snapshot(e); }
        if (Object.hasOwn(STAKES, b.stakes)) { for (const st of [e.meta.st, e.meta.initial]) st.stakes = b.stakes; store.snapshot(e); }
 if (b.mode === 'story' || b.mode === 'rpg') { for (const st of [e.meta.st, e.meta.initial]) { st.stats = { ...(st.stats || {}) }; if (b.mode === 'story') st.stats.rolls = false; else delete st.stats.rolls; } store.snapshot(e); }
 if (b.stats === false) { for (const st of [e.meta.st, e.meta.initial]) st.stats = { ...(st.stats || {}), rolls: false, health: false }; store.snapshot(e); }
 if (b.goals === false || b.objMode === 'none') { for (const st of [e.meta.st, e.meta.initial]) { st.goals.on = false; if (b.objMode === 'none') { st.noObj = true; st.objective = ''; } } store.snapshot(e); } return send(res, 200, pub(e));
      }
      const e = p[1] && store.get(p[1]); if (!e) return fail(res, 404, 'That story was not found.');
      if (!p[2] && M === 'GET') return send(res, 200, pub(e));
      if (!p[2] && M === 'DELETE') { if (e.busy) return fail(res, 409, 'Wait for the turn to finish.'); store.remove(e); return send(res, 200, { ok: true }); }
      if (e.busy && M !== 'GET') return fail(res, 409, 'The storyteller is still working on the last turn.');
      if (p[2] === 'turn' && M === 'POST') { const b = await body(req); const dir = b.direct ? cleanDir(b.direct) || null : null; return runTurn(e, b.action ? String(b.action).trim().slice(0, 600) || null : null, res, dir || null, !!b.keep); }
      if (p[2] === 'regenerate' && M === 'POST') {
        const b = await body(req);
        const act = 'action' in b ? (b.action ? String(b.action).trim().slice(0, 600) || null : null) : undefined;
        const dir = 'direct' in b ? (b.direct ? cleanDir(b.direct) || null : null) : undefined;
        return runTurn(e, act, res, dir, !!b.keep, true);
      }
      if (p[2] === 'version' && M === 'POST') { useVersion(e, +(await body(req)).k); return send(res, 200, pub(e)); }
      if (p[2] === 'edit' && M === 'POST') { const b = await body(req); store.editTurn(e, +b.n, b.text); return send(res, 200, pub(e)); }
      // Talking to someone in the scene. say adds a line and gets an answer, end makes the talk a turn, drop forgets it.
      if (p[2] === 'talk' && M === 'POST') {
        const b = await body(req); if (e.busy) return fail(res, 409, 'Wait for the turn to finish.');
        const cur = talkOf(e);
        if (b.drop) { keepTalk(e, null); return send(res, 200, pub(e)); }
        if (b.end) { if (!cur) return fail(res, 400, 'There is no talk to finish.'); return runTurn(e, `I talk with ${cur.name}.`, res, null, false, false, cur); }
        const say1 = String(b.say || '').replace(/\s+/g, ' ').trim().slice(0, 400), name = cur?.name || String(b.name || ''); if (!say1) return fail(res, 400, 'Say something first.');
        if (!cur && !present(e.meta, e.turns, notedIn(e.meta, e.turns.at(-1)?.text || '')).includes(name)) return fail(res, 400, `${name || 'That person'} isn't here to talk to.`);
        const lines = [...(cur?.lines || []), { me: true, text: say1 }]; if (lines.filter(x => x.me).length > MOST_SAID) return fail(res, 400, 'This talk has gone on for a while. Leave it now, and talk again after.');
        const ac = new AbortController(); let done = false; res.on('close', () => { if (!done) ac.abort(); }); e.planning?.abort(); e.busy = true;
        try {
          const { got } = await sendFitted(cut => talkPrompt(e.meta, e.turns, name, lines, cut), ai.room?.(220), x => ai.stream(x, () => {}, ac.signal, { maxTokens: 220 }));
          const text = cleanAnswer(e.meta, name, got); if (!text) return fail(res, 500, `${name} gave no answer. Try again.`);
          keepTalk(e, { name, after: e.turns.at(-1)?.n ?? -1, lines: [...lines, { text }] });
          return send(res, 200, { talk: e.talk, left: MOST_SAID - lines.filter(x => x.me).length });
        } finally { done = true; e.busy = false; if (e.pending) { e.pending = false; store.onExternal(e.dir); } }
      }
      // "That's not right": what this turn put in the records, and corrections to it.
      if (p[2] === 'records' && M === 'GET') { const t = e.turns.find(x => x.n === +p[3]); return t ? send(res, 200, { list: turnRecords(e.meta.st, t, e.meta.st.hideObj && !e.meta.st.ended), summed: t.n <= (e.meta.st.sumThrough ?? -1) }) : fail(res, 404, 'That turn was not found.'); }
      if (p[2] === 'records' && M === 'POST') { const b = await body(req); store.correct(e, +p[3], (states, t) => correctTurn(states, t, b.fixes, b.item)); return send(res, 200, pub(e)); }
      if (p[2] === 'branch' && M === 'POST') { const e2 = store.branch(e, +(await body(req)).n); say(`Started a new playthrough from turn ${e2.meta.branchFrom} of "${e.dir}".`); return send(res, 200, pub(e2)); }
      if (p[2] === 'save' && M === 'POST') { const name = String((await body(req)).name || '').trim().slice(0, 60) || `Turn ${e.meta.st.turn}`; store.backup(e, 'save', name); return send(res, 200, { backups: store.backups(e) }); }
      if (p[2] === 'undo' && M === 'POST') { store.undo(e); return send(res, 200, pub(e)); }
      if (p[2] === 'restart' && M === 'POST') { store.restart(e); return send(res, 200, pub(e)); }
      if (p[2] === 'memory' && M === 'POST') { memoryOp(e, await body(req)); return send(res, 200, pub(e)); }
      if (p[2] === 'pictures' && p[3] && M === 'GET') {
        const f = decodeURIComponent(p[3]); if (!picRe.test(f)) return fail(res, 404, 'Not found');
        const abs = path.join(store.picDir(e), f); if (!fs.existsSync(abs)) return fail(res, 404, 'Not found');
        res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'private, max-age=86400' }); return fs.createReadStream(abs).pipe(res);
      }
      if (p[2] === 'picture' && M === 'POST') {
        const b = await body(req), draw = b.draw !== false, n = +b.n, t = e.turns.find(x => x.n === n); if (!t) return fail(res, 404, 'That turn was not found.');
        if (draw && !images.enabled && !(await images.locate())) return fail(res, 400, images.notAnswering() + ' You can still save the description for the story.');
        // The player's own description of what to draw ('' goes back to the story's own), and their character's look.
        // With steer, the description is also true in the story and shapes the next passage; draw: false only saves it.
        if (typeof b.prompt === 'string') { const own = b.prompt.replace(/\s+/g, ' ').trim().slice(0, 800) || null; store.setTurnPic(e, n, { picOwn: own, picSteer: own && b.steer === true ? true : null }); store.writeNotes(e); }
        if (typeof b.look === 'string') { e.meta.st.look = b.look.replace(/\s+/g, ' ').trim().slice(0, 300); store.commitMem(e); }
        if (draw) paint(e, t);
        return send(res, 200, pub(e));
      }
      if (p[2] === 'describe' && M === 'POST') {
        const n = +(await body(req)).n, t = e.turns.find(x => x.n === n); if (!t) return fail(res, 404, 'That turn was not found.');
        const abs = path.join(store.picDir(e), picFile(t.n, t.at)); if (!fs.existsSync(abs)) return fail(res, 400, 'This turn has no picture yet.');
        const scene = t.picOwn || t.pic || '';
        try {
          const d = await ai.describeImage(fs.readFileSync(abs), `Describe this picture in 2 to 4 plain sentences: who is in it and what they look like, the place, the light, and what is happening. Say only what you can see.${scene ? `\nThen, on a new line that starts "Differs from the scene:", say briefly what in the picture doesn't match this scene description, or "nothing obvious": ${scene}` : ''}`);
          store.setTurnPic(e, n, { picDesc: d.text.slice(0, 1500) || 'The model gave no description.' });
          return send(res, 200, pub(e));
        } catch (err) {
          if (err.noVision || !ai.describeImage) return fail(res, 400, `${err.noVision ? err.message : 'This storyteller can\'t look at pictures.'} Until then, "Drawn from" under the picture shows what was sent to the image app.`);
          throw err;
        }
      }
      if (p[2] === 'export' && M === 'GET') {
        const md = exportStory(e, { secret: url.searchParams.get('secret') === '1', from: url.searchParams.get('from'), to: url.searchParams.get('to') });
        const name = `${e.meta.world.title} - ${heroNow(e.meta).name}.md`.replace(/[\\/:*?"<>|]/g, '');
        res.writeHead(200, { 'content-type': 'text/markdown; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' });
        return res.end(md);
      }
      if (p[2] === 'notion' && M === 'GET') return send(res, 200, notionState(req, e));
      if (p[2] === 'notion' && M === 'POST') { const b = await body(req); await saveToNotion(e, { secret: !!b.secret, fresh: !!b.fresh }); return send(res, 200, notionState(req, e)); }
      if (p[2] === 'backups' && M === 'GET') return send(res, 200, { backups: store.backups(e) });
      if (p[2] === 'restore' && M === 'POST') { store.restore(e, String((await body(req)).file || '')); return send(res, 200, pub(e)); }
    }
    fail(res, 404, 'Not found');
  } catch (err) {
    say('Error:', err.message);
    if (!res.headersSent) fail(res, 400, err.message || 'Something went wrong.'); else res.end();
  }
});

// Update Storyloom: check for a newer version on GitHub and install it, keeping settings, worlds and saves.
const upCfg = cfg.update || {};
const updater = createUpdater(here, { repo: upCfg.repo, branch: upCfg.branch, token: upCfg.token, url: upCfg.url, api: upCfg.api, method: upCfg.method, log: say, ...(MAC ? { findToken } : {}) });
let updateInfo = null, justUpdated = null;
async function checkUpdate() { try { updateInfo = { ...(await updater.check()), at: Date.now() }; } catch (err) { updateInfo = { current: updater.version(), error: err.message, at: Date.now() }; } push({ type: 'update', update: updateInfo }); return updateInfo; }
{ // The first start after an update says what changed.
  const vf = path.join(here, '.storyloom-version.json'), last = readJSON(vf, null), now = updater.version();
  if (last?.version && last.version !== now) { let cl = ''; try { cl = updater.changes(fs.readFileSync(path.join(here, 'CHANGELOG.md'), 'utf8'), last.version, now); } catch {} justUpdated = { from: last.version, to: now, changes: cl }; }
  if (last?.version !== now) try { atomicWrite(vf, JSON.stringify({ version: now })); } catch {}
}
if (upCfg.check !== false) setTimeout(checkUpdate, 15000).unref?.();

const host = cfg.allowPhone ? '0.0.0.0' : '127.0.0.1';
server.listen(cfg.port || 3000, host, async () => {
  const port = server.address().port;
  console.log(`\n  Storyloom is running.\n\n  On this ${W.pc}:   http://localhost:${port}`);
  if (cfg.allowPhone) for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  On your phone (same Wi-Fi): http://${a.address}:${port}/?key=${cfg.accessKey}`);
  console.log(`\n  Notes are saved in: ${store.root}`);
  const h = await ai.health(); console.log(`  Storyteller: ${ai.name} (${ai.model}) - ${h.note}`);
  console.log(`  Live note watching: ${watching ? 'on' : 'off'}\n\n  Keep this window open while you play. Close it or press Ctrl+C to stop.\n`);
});
server.on('error', err => { console.error(err.code === 'EADDRINUSE' ? `Port ${cfg.port} is busy. Is Storyloom already running? Change "port" in config.json to use another.` : err.message); process.exit(1); });
