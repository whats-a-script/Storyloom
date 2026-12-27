// Turns game memory into linked Obsidian notes, and reads your edits back.
import { LABELS, TYPES, FOLDERS, cleanName, fname, escRe, nz } from './util.js';
import { outLine } from './engine.js';
import { factsOf, cleanFacts, heroLines, withHero, MAX_FACTS, MAX_HERO } from './facts.js';

const yaml = o => '---\n' + Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n') + '\n---\n';
export const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SECRET = 'secret';
const sess = d => `Session ${d}`;
export const unlink = t => String(t ?? '').replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_, a, b) => (b || a).trim());

function linker(g) {
  const m = g.st.mem, files = new Map(), used = new Set(['home', 'summary', 'memory', 'notes', 'story so far']);
  const pf = fname(g.char.name); files.set(g.char.name.toLowerCase(), pf); used.add(pf.toLowerCase());
  for (const e of m.ents) { let f = fname(e.name); if (used.has(f.toLowerCase())) f = fname(`${e.name} (${e.type})`); used.add(f.toLowerCase()); files.set(e.name.toLowerCase(), f); }
  const names = [...files.keys()].sort((a, b) => b.length - a.length);
  const re = names.length ? new RegExp('(^|[^\\w\\[])(' + names.map(escRe).join('|') + ')(?![\\w\\]])', 'gi') : null;
  const wl = (name, shown) => { const f = files.get(String(name).toLowerCase()) || fname(name); return shown && shown !== f ? `[[${f}|${shown}]]` : `[[${f}]]`; };
  const link = t => re ? String(t ?? '').replace(re, (_, pre, mm) => pre + wl(mm, mm)) : String(t ?? '');
  return { files, wl, link };
}

// Returns { files: Map(relativePath -> text), owner: Map(relativePath -> what it holds) }.
export function renderVault(g, turns, pics = new Map()) {
  g = withHero(g);
  const s = g.st, m = s.mem, { files, wl, link } = linker(g), out = new Map(), owner = new Map();
  const put = (rel, text, who) => { out.set(rel, text); owner.set(rel, who); };
  const byDay = new Map(), appears = new Map(), turnBy = new Map(turns.map(t => [t.n, t]));
  for (const e of m.events) {
    const d = dayOf(e.at || Date.now()); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(e);
    for (const l of e.links || []) { const k = l.toLowerCase(); if (!appears.has(k)) appears.set(k, new Set()); appears.get(k).add(d); }
  }
  const days = [...byDay.keys()].sort();
  const invLine = x => { const k = m.ents.find(e => e.type === 'item' && e.name.toLowerCase() === x.toLowerCase()); return k ? wl(k.name, x) : x; };

  put(`Characters/${files.get(g.char.name.toLowerCase())}.md`, yaml({ type: 'player', name: g.char.name, pronouns: g.char.pronouns || undefined, health: s.health, inventory: s.inv, skills: g.char.skills, location: s.location || '', in_game_time: s.time || '', tags: ['storyloom', 'player'] })
    + `# ${g.char.name}\n\n## Who they are now\n${heroLines(g).map(x => '- ' + x).join('\n') || '- (nothing yet)'}\n\n## Inventory\n${s.inv.map(x => '- ' + invLine(x)).join('\n') || '- (empty)'}\n\n## Skills\n${Object.entries(g.char.skills).map(([k, v]) => `- ${k}: ${v} (${LABELS[v]})`).join('\n')}\n`, { kind: 'player' });

  for (const e of m.ents) {
    const ds = [...(appears.get(e.name.toLowerCase()) || [])].sort();
    put(`${FOLDERS[e.type]}/${files.get(e.name.toLowerCase())}.md`, yaml({ type: e.type, name: e.name, first_seen_turn: e.first ?? 0, last_seen_turn: e.last ?? 0, tags: ['storyloom', e.type] })
      + `${link(e.note) || '(no notes yet)'}\n\n## Facts\n${factsOf(e, g.world).map(f => '- ' + link(f)).join('\n') || '- (none yet)'}\n\n${e.extra ? e.extra.trim() + '\n\n' : ''}## Related\n${(e.links || []).map(l => '- ' + wl(l)).join('\n') || '- (none)'}\n\n## Appears in\n${ds.map(d => '- ' + wl(sess(d))).join('\n') || '- (not in the log yet)'}\n`, { kind: 'ent', name: e.name });
  }

  for (const d of days) {
    const es = byDay.get(d), ns = es.map(e => e.n); let body = `# ${sess(d)}\n\n`;
    for (const e of es) {
      const t = turnBy.get(e.n);
      body += `## Turn ${e.n}${e.time ? ' · ' + e.time.replace(/·/g, '-') : ''}${e.key ? ' · key event' : ''}\n${link(e.text)}\n`;
      const extra = (e.links || []).filter(l => !new RegExp(escRe(l), 'i').test(e.text));
      if (extra.length) body += `\nAlso: ${extra.map(l => wl(l)).join(', ')}\n`;
      if (pics.get(e.n)) body += `\n![[${pics.get(e.n)}]]\n`;
      if (t?.direct) body += `\n- Player direction${t.keep ? ' (standing)' : ''}: ${t.direct.replace(/\s+/g, ' ')}\n`;
      if (t?.action) body += `${t?.direct ? '' : '\n'}- Action: ${t.action.replace(/\s+/g, ' ')}\n`;
      if (t?.ev) body += `- Roll: ${outLine(t.ev)}\n`;
      if (t?.text) body += `\n> [!quote]- Full passage\n${t.text.split(/\n+/).map(p => '> ' + p).join('\n>\n')}\n`;
      body += '\n';
    }
    put(`Log/${sess(d)}.md`, yaml({ type: 'session-log', date: d, first_turn: Math.min(...ns), last_turn: Math.max(...ns), tags: ['storyloom', 'log'] }) + body, { kind: 'log' });
  }

  // Cold memory: older turns folded into a summary. You can edit it here.
  put('Summary.md', yaml({ type: 'story-summary', summarized_through_turn: Math.max(0, s.sumThrough), tags: ['storyloom'] }) + `# Summary\n\n${link(s.summary || '')}\n${(s.chapters || []).map((c, i) => `\n## Chapter ${i + 1} (turns ${c.from} to ${c.to})\n${link(c.text)}\n`).join('')}`, { kind: 'summary' });
  // Hot memory: every key event, hard-logged with its turn and in-game time.
  const keyEv = m.events.filter(e => e.key);
  put('Memory.md', yaml({ type: 'storyloom-memory', key_events: keyEv.length, tags: ['storyloom'] }) + `# Memory\n\nThe key events of the story. Each turn the storyteller gets the ones that matter to the scene, starred ones first. Star or unstar events in Storyloom, or add "· key event" to a turn heading in a session log.\n\n${keyEv.map(e => `- Turn ${e.n}${e.time ? ' · ' + e.time.replace(/·/g, '-') : ''}: ${link(e.text)}`).join('\n') || '- (none yet)'}\n`, { kind: 'memory' });
  // Notes: yours are never sent to the AI; the storyteller's go into every prompt.
  const nt = s.notes || {};
  put('Notes.md', yaml({ type: 'storyloom-notes', tags: ['storyloom'] }) + `# Notes\n\n## Your notes\n${(nt.mine || '').trim()}\n\n## For the storyteller AI\n${(nt.ai || '').trim()}\n`, { kind: 'notes' });
  // One note per turn, rebuilt from the save; edit turns in Storyloom (Storyteller mode).
  for (const t of turns) {
    const ev = m.events.find(e => e.n === t.n), ch = t.ch || {};
    const changes = [...(ch.add || []).map(x => `Gained ${x}`), ...(ch.rem || []).map(x => `Lost ${x}`), ch.hp ? `Health ${ch.hp > 0 ? '+' : ''}${ch.hp}` : '', ch.objective && !s.hideObj ? `New objective: ${ch.objective}` : ''].filter(Boolean);
    put(`Turns/Turn ${String(t.n).padStart(3, '0')}.md`, yaml({ type: 'storyloom-turn', turn: t.n, in_game_time: ev?.time || '', key_event: !!ev?.key, tags: ['storyloom', 'turn'] })
      + `# Turn ${t.n}\n\n${pics.get(t.n) ? `![[${pics.get(t.n)}]]\n\n` : ''}${t.direct ? `> Player direction${t.keep ? ' (standing)' : ''}: ${t.direct.replace(/\s+/g, ' ')}\n\n` : ''}${t.action ? `**Action:** ${t.action.replace(/\s+/g, ' ')}${t.ev ? ` (${outLine(t.ev)})` : ''}\n\n` : t.n === 0 ? '*Opening scene*\n\n' : ''}${link(t.text)}\n${t.picSteer && t.picOwn ? `\n> How the scene looks, set by the player: ${t.picOwn}\n` : ''}${changes.length ? `\n## Changes\n${changes.map(c => '- ' + c).join('\n')}\n` : ''}${ev?.text ? `\n## Log\n${link(ev.text)}\n` : ''}`, { kind: 'turn', n: t.n });
  }

  let home = yaml({ type: 'storyloom-home', storyloom_game: g.id, world: g.world.title, character: g.char.name, objective: s.hideObj ? SECRET : s.objective, location: s.location || '', in_game_time: s.time || '', turn: s.turn, tags: ['storyloom'] })
    + `# ${g.world.title}\n\n${g.world.tagline || ''}\n\nPlaying as ${wl(g.char.name)} · turn ${s.turn}${s.time ? ' · ' + s.time : ''}\n\n## Objective\n${s.hideObj ? 'Secret for now. Find it as you play, or choose Reveal objective in Storyloom.' : s.objective}\n\n## Story so far\nSee [[Summary]], [[Memory]] and [[Notes]]. Each turn is in the Turns folder.\n\n## Key events\n${m.events.filter(e => e.key).map(e => `- Turn ${e.n}: ${link(e.text)} (${wl(sess(dayOf(e.at)))})`).join('\n') || '- (none yet)'}\n`;
  home += `\n## Standing directions\n${(s.plot || []).map(p => '- ' + p.text).join('\n') || '- (none, add them in Storyloom)'}\n`;
  for (const t of TYPES) home += `\n## ${FOLDERS[t]}\n${m.ents.filter(e => e.type === t).map(e => '- ' + wl(e.name)).join('\n') || '- (none yet)'}\n`;
  home += `\n## Session logs\n${days.map(d => '- ' + wl(sess(d))).join('\n') || '- (none yet)'}\n\n---\nStoryloom keeps these notes up to date while you play, and picks up your edits as soon as you save them. This Home note and the session logs are rebuilt each turn: edit the objective in the properties above, and edit or star events by changing their line or adding "· key event" to a turn heading. The hidden .storyloom folder holds the game's saves; leave it as it is.\n`;
  put('Home.md', home, { kind: 'home' });
  return { files: out, owner };
}

export function parseYaml(y) {
  const o = {}; let cur = null;
  const val = v => { v = v.trim(); try { return JSON.parse(v); } catch {} if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(',').map(x => val(x)).filter(x => x !== ''); if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'"); return v; };
  for (const line of y.split('\n')) {
    const li = line.match(/^\s+-\s*(.*)$/); if (li && cur) { if (!Array.isArray(o[cur])) o[cur] = []; o[cur].push(val(li[1])); continue; }
    const mm = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/); if (mm) { cur = mm[1]; o[cur] = mm[2] === '' ? [] : val(mm[2]); }
  }
  return o;
}
export function parseNote(txt) {
  txt = String(txt).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); let fm = {}, body = txt;
  if (txt.startsWith('---\n')) { const e = txt.indexOf('\n---', 3); if (e > 0) { fm = parseYaml(txt.slice(4, e)); body = txt.slice(e + 4).replace(/^[^\n]*\n?/, ''); } }
  return { fm, body };
}

const str = v => Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v);
const ftype = Object.fromEntries(Object.entries(FOLDERS).map(([k, v]) => [v.toLowerCase(), k]));

// What a note file holds, judged by its properties first and its folder second.
export function classify(rel, fm) {
  const t = String(fm.type || '').toLowerCase();
  if (['player', 'storyloom-home', 'session-log', 'story-summary', 'storyloom-memory', 'storyloom-notes', 'storyloom-turn'].includes(t)) return t;
  if (/^turns\//i.test(rel)) return 'storyloom-turn';
  if (TYPES.includes(t)) return 'ent';
  const parts = rel.split('/');
  if (parts.length === 2 && ftype[parts[0].toLowerCase()]) return 'ent';
  if (parts.length === 1 && /^home\.md$/i.test(parts[0])) return 'storyloom-home';
  return null;
}

function parseEntity(rel, fm, body) {
  const parts = rel.split('/'), file = parts.at(-1).replace(/\.md$/i, '');
  const t = String(fm.type || '').toLowerCase(), type = TYPES.includes(t) ? t : ftype[parts[0].toLowerCase()] || 'character';
  const fmName = cleanName(str(fm.name));
  const name = fmName && (fname(fmName) === file || fname(`${fmName} (${type})`) === file) ? fmName : cleanName(file);
  const sect = body.split(/\n(?=##\s)/);
  const note = unlink(sect[0].replace(/^\s*#\s+[^\n]*\n/, '')).replace(/\(no notes yet\)/i, '').replace(/\s+/g, ' ').trim().slice(0, 300);
  const rel2 = sect.find(x => /^##\s+Related/i.test(x)) || '';
  const links = [...new Set([...rel2.matchAll(/\[\[([^\]|#]+)/g)].map(x => cleanName(x[1])).filter(Boolean))].slice(0, 16);
  const extra = sect.slice(1).filter(x => !/^##\s+(Related|Appears in|Facts)\b/i.test(x)).join('\n').trim().slice(0, 4000);
  // No Facts section (a note from before v35, or one you wrote yourself): leave the facts as they are.
  const fs = sect.find(x => /^##\s+Facts\b/i.test(x)), facts = fs ? cleanFacts([...fs.matchAll(/^\s*[-*]\s+(.+)$/gm)].map(x => unlink(x[1])).filter(x => !/^\(none yet\)$/i.test(x.trim()))).slice(0, MAX_FACTS) : null;
  return { name, type, note, links, extra, ...(facts ? { facts } : {}) };
}

// Apply edits made outside the game. changes: [{ rel, text }] where text is null
// for a deleted file. owner: what each file held when the game last wrote it.
export function applyNoteChanges(g, changes, owner) {
  const s = g.st, m = s.mem; let n = 0;
  for (const { rel, text } of changes) {
    const was = owner.get(rel);
    if (text == null) {
      if (was?.kind === 'ent') { const k = m.ents.findIndex(e => e.name === was.name); if (k >= 0) { m.ents.splice(k, 1); n++; } }
      continue;
    }
    const { fm, body } = parseNote(text), kind = classify(rel, fm);
    if (kind === 'storyloom-home') {
      const o = unlink(str(fm.objective)).trim(); if (o && o !== SECRET && nz(o) !== nz(s.objective)) { s.objective = o.slice(0, 200); n++; }
      const t = str(fm.in_game_time).trim(); if (t && nz(t) !== nz(s.time)) { s.time = t.slice(0, 60); n++; }
      const l = str(fm.location).trim(); if (l && nz(l) !== nz(s.location)) { s.location = l.slice(0, 60); n++; }
    } else if (kind === 'story-summary') {
      const [whole, ...parts] = body.replace(/^\s*#\s+(Story so far|Summary)\s*\n/i, '').split(/\n?(?=^##\s+Chapter \d+\b)/m);
      const v = unlink(whole).trim().slice(0, 3000); if (nz(v) !== nz(s.summary)) { s.summary = v; n++; }
      for (const p of parts) {
        const pm = p.match(/^##\s+Chapter (\d+)[^\n]*\n?([\s\S]*)$/), c = pm && s.chapters?.[+pm[1] - 1]; if (!c) continue;
        const tx = unlink(pm[2]).trim().slice(0, 2500); if (nz(tx) !== nz(c.text)) { c.text = tx; n++; }
      }
    } else if (kind === 'storyloom-notes') {
      const sec = h => (body.split(/\n(?=##\s)/).find(x => new RegExp('^##\\s+' + h, 'i').test(x)) || '').replace(/^##[^\n]*\n?/, '').trim().slice(0, 8000);
      const mine = sec('Your notes'), ai = sec('For the storyteller');
      s.notes = s.notes || { mine: '', ai: '' };
      if (nz(mine) !== nz(s.notes.mine)) { s.notes.mine = mine; n++; }
      if (nz(ai) !== nz(s.notes.ai)) { s.notes.ai = ai; n++; }
    } else if (kind === 'player') {
      const who = body.split(/\n(?=##\s)/).find(x => /^##\s+Who they are now/i.test(x));
      if (who) { const v = cleanFacts([...who.matchAll(/^\s*[-*]\s+(.+)$/gm)].map(x => unlink(x[1])).filter(x => !/^\(nothing yet\)$/i.test(x.trim()))).slice(0, MAX_HERO); if (JSON.stringify(v) !== JSON.stringify(cleanFacts(heroLines(g)))) { s.hero = { ...(s.hero || {}), lines: v }; n++; } }
      const h = Math.round(+fm.health); if (Number.isFinite(h) && h >= 0 && h <= 10 && h !== s.health) { s.health = h; n++; }
      if (Array.isArray(fm.inventory)) { const v = fm.inventory.map(x => unlink(String(x)).trim().slice(0, 90)).filter(Boolean).slice(0, 40); if (JSON.stringify(v) !== JSON.stringify(s.inv)) { s.inv = v; n++; } }
    } else if (kind === 'ent') {
      const v = parseEntity(rel, fm, body); if (!v.name || [g.char.name, withHero(g).char.name].some(x => x.toLowerCase() === v.name.toLowerCase())) continue;
      if (was?.kind === 'ent' && was.name.toLowerCase() !== v.name.toLowerCase()) { const k = m.ents.findIndex(e => e.name === was.name); if (k >= 0) m.ents.splice(k, 1); }
      const cur = m.ents.find(e => e.name.toLowerCase() === v.name.toLowerCase());
      if (!cur) { m.ents.push({ ...v, first: +fm.first_seen_turn || s.turn, last: +fm.last_seen_turn || s.turn }); n++; }
      else if (cur.type !== v.type || nz(cur.note) !== nz(v.note) || JSON.stringify(cur.links || []) !== JSON.stringify(v.links) || nz(cur.extra) !== nz(v.extra) || (v.facts && JSON.stringify(factsOf(cur, g.world).map(unlink)) !== JSON.stringify(v.facts))) { Object.assign(cur, v); n++; }
    } else if (kind === 'session-log') {
      for (const blk of body.split(/\n(?=## Turn \d+)/)) {
        const hm = blk.match(/^## Turn (\d+)([^\n]*)\n?([\s\S]*)$/); if (!hm) continue;
        const num = +hm[1], parts = hm[2].split('·').map(x => x.trim()).filter(Boolean);
        const key = parts.some(p => /^key event$/i.test(p)) || /(^|\s)#key\b/i.test(blk);
        const time = (parts.find(p => !/^key event$/i.test(p)) || '').slice(0, 60);
        const lines = []; for (const L of hm[3].split('\n')) { if (/^(Also:|- Action:|- Player direction|- Roll:|!\[\[|>|## )/.test(L)) break; lines.push(L); }
        const tx = unlink(lines.join(' ').replace(/(^|\s)#key\b/gi, ' ')).replace(/\s+/g, ' ').trim().slice(0, 300);
        const ev = m.events.find(e => e.n === num); if (!ev || !tx) continue;
        if (nz(ev.text) !== nz(tx) || !!ev.key !== key || nz(String(ev.time || '').replace(/·/g, '-')) !== nz(time)) { if (key && !ev.key) ev.star = true; if (!key) { delete ev.star; if (ev.weight > 3) ev.weight = 3; } ev.text = tx; ev.key = key; ev.time = time; n++; }
      }
    }
  }
  return n;
}
