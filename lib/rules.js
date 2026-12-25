// World rules beyond the basics: tracked values (gold, reputation, a quest stage),
// triggers that fire when conditions are met (a turn number, a situation in the
// story, a tracked value, a chance roll) and lore entries that the storyteller
// only reads when their keywords come up. All three are plain sections in a world
// file, so they can be written and edited in Obsidian.

const s = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const num = v => { const n = parseFloat(String(v).replace(/[^0-9.+-]/g, '')); return Number.isFinite(n) ? n : 0; };
const roll = (expr, rand) => String(expr).replace(/(\d+)d(\d+)/gi, (_, a, b) => { let t = 0; for (let i = 0; i < Math.min(+a, 50); i++) t += 1 + Math.floor(rand() * Math.max(1, +b)); return String(t); });

/* ---------- tracked values ---------- */
// "- Gold (number, 10, shown, 0 to 999): coins the player carries. Update: add what they find."
export function parseTracked(txt) {
  const out = [];
  for (const L of String(txt).split('\n')) {
    const m = L.match(/^\s*[-*]\s*([^(:]+?)\s*(?:\(([^)]*)\))?\s*(?::\s*(.*))?$/); if (!m) continue;
    const name = s(m[1]).slice(0, 40); if (!name) continue;
    const opts = (m[2] || '').split(',').map(x => x.trim()).filter(Boolean);
    const t = { name, type: 'number', start: 0, shown: true, min: null, max: null, desc: '', update: '' };
    for (const o of opts) {
      if (/^(number|text)$/i.test(o)) t.type = o.toLowerCase();
      else if (/^(shown|visible)$/i.test(o)) t.shown = true;
      else if (/^(hidden|secret)$/i.test(o)) t.shown = false;
      else if (/^(locked|game only)$/i.test(o)) t.locked = true;   // only triggers change it, never the storyteller
      else if (/^-?\d+(\.\d+)?\s*(to|-)\s*-?\d+(\.\d+)?$/.test(o)) { const [a, b] = o.split(/\s*(?:to|(?<=\d)-)\s*/).map(Number); t.min = a; t.max = b; }
      else t.start = o.replace(/^["']|["']$/g, '');
    }
    if (t.type === 'number' && opts.length && !opts.some(o => /^(number|text)$/i.test(o)) && !/^-?\d/.test(String(t.start))) t.type = 'text';
    const rest = s(m[3]), um = rest.match(/^(.*?)\s*Update:\s*(.*)$/i);
    t.desc = (um ? um[1] : rest).slice(0, 300); t.update = (um ? um[2] : '').slice(0, 300);
    t.start = t.type === 'number' ? num(t.start) : s(t.start).slice(0, 200);
    out.push(t);
  }
  return out.slice(0, 12);
}
// Tracked values a model proposed (from a scanned story), made safe.
export function normTracked(list) {
  return (Array.isArray(list) ? list : []).slice(0, 4).map(t => {
    const name = s(t?.name).replace(/[(),:]/g, '').slice(0, 40); if (!name) return null;
    const type = /text/i.test(t?.type) || (t?.start != null && !/^-?[\d.]+$/.test(String(t.start).trim()) && String(t.start).trim() !== '') ? 'text' : 'number';
    return { name, type, start: type === 'number' ? num(t?.start) : s(t?.start).replace(/"/g, "'").slice(0, 200), shown: t?.shown !== false, min: type === 'number' ? 0 : null, max: type === 'number' ? 999999 : null, desc: s(t?.desc).replace(/Update:/gi, '').slice(0, 300), update: s(t?.update).slice(0, 300) };
  }).filter(Boolean);
}
export const trackedMd = list => list.map(t => `- ${t.name} (${t.type}, ${t.type === 'text' ? JSON.stringify(String(t.start)) : t.start}, ${t.shown ? 'shown' : 'hidden'}${t.locked ? ', locked' : ''}${t.min != null && t.max != null ? `, ${t.min} to ${t.max}` : ''})${t.desc || t.update ? `: ${t.desc}${t.update ? ` Update: ${t.update}` : ''}` : ''}`).join('\n');
const clamp = (t, v) => { if (t.type !== 'number') return s(v).slice(0, 200); v = Math.round(num(v) * 100) / 100; if (t.min != null) v = Math.max(t.min, v); if (t.max != null) v = Math.min(t.max, v); return v; };
export const initTracked = w => Object.fromEntries((w.tracked || []).map(t => [t.name, t.start]));
export const findTracked = (w, name) => (w.tracked || []).find(t => t.name.toLowerCase() === s(name).toLowerCase());

// Change a tracked value: "+ 10", "- 1d6", "= 0", "= Found the map", "+= text to add"
export function changeTracked(t, cur, op, value, rand = Math.random) {
  if (t.type === 'number') {
    const v = num(roll(value, rand));
    return clamp(t, op === '+' ? num(cur) + v : op === '-' ? num(cur) - v : v);
  }
  const v = s(value);
  if (op === '+') return clamp(t, s(`${cur || ''} ${v}`));
  if (op === '-') return clamp(t, s(String(cur || '').split(v).join('')));
  return clamp(t, v);
}

/* ---------- triggers ---------- */
// ### Name
// - When: turn 10 | situation: the player enters the lighthouse | Gold at least 50 | chance 20 | playing as Wren | start
// - After: other trigger | Not after: other trigger | Repeat: yes
// - Show / Guide / Secret / Objective / Set: Gold + 10 / Skill: Wits + 1 / Choices: a | b / End: victory|defeat
export function parseTriggers(txt, tracked = []) {
  const out = [];
  for (const block of String(txt).split(/\n(?=###\s)/)) {
    const m = block.match(/^###\s+([^\n]+)\n?([\s\S]*)$/); if (!m) continue;
    const t = { name: s(m[1]).slice(0, 60), when: { situation: '', turn: null, tracked: [], chance: null, chars: [], start: false, roll: '', carrying: '', place: '' }, after: [], notAfter: [], repeat: false, effects: { show: '', guide: '', secret: '', objective: '', take: '', set: [], skill: [], choices: [], end: '' } };
    for (const L of m[2].split('\n')) {
      const k = L.match(/^\s*[-*]\s*([A-Za-z ]+?)\s*:\s*(.*)$/); if (!k) continue;
      const key = k[1].toLowerCase(), val = s(k[2]); if (!val) continue;
      if (key === 'when' || key === 'if') parseWhen(t.when, val, tracked);
      else if (key === 'after' || key === 'needs') t.after.push(...val.split(/\s*,\s*/).filter(Boolean));
      else if (key === 'not after' || key === 'blocked by') t.notAfter.push(...val.split(/\s*,\s*/).filter(Boolean));
      else if (key === 'repeat' || key === 'repeats') t.repeat = /^(yes|true|on|every turn)$/i.test(val);
      else if (['show', 'message'].includes(key)) t.effects.show = val.slice(0, 600);
      else if (['guide', 'guidance'].includes(key)) t.effects.guide = val.slice(0, 600);
      else if (key === 'secret') t.effects.secret = val.slice(0, 600);
      else if (['objective', 'goal'].includes(key)) t.effects.objective = val.slice(0, 300);
      else if (key === 'take') t.effects.take = val.slice(0, 90);
      else if (key === 'set' || key === 'change') { const e = parseChange(val); if (e) t.effects.set.push(e); }
      else if (key === 'skill') { const e = val.match(/^(.+?)\s*([+-])\s*(\d+)$/); if (e) t.effects.skill.push({ skill: s(e[1]), delta: (e[2] === '-' ? -1 : 1) * +e[3] }); }
      else if (['choices', 'choice', 'options'].includes(key)) t.effects.choices = val.split('|').map(x => s(x).slice(0, 60)).filter(Boolean).slice(0, 4);
      else if (key === 'end' || key === 'ends') t.effects.end = /defeat|lose|loss/i.test(val) ? 'defeat' : 'victory';
    }
    if (t.name) out.push(t);
  }
  return out.slice(0, 40);
}
function parseWhen(w, val, tracked) {
  let m;
  if (/^start( of (the )?game)?$/i.test(val)) w.start = true;
  else if (/^every turn$/i.test(val)) w.turn = 1;
  else if ((m = val.match(/^roll (succeeds|fails|critical|fumble|free)$/i))) w.roll = m[1].toLowerCase();
  else if ((m = val.match(/^carrying\s*:\s*(.+)$/i))) w.carrying = m[1].slice(0, 200);
  else if ((m = val.match(/^place\s*:\s*(.+)$/i))) w.place = m[1].slice(0, 200);
  else if ((m = val.match(/^turn\s+(\d+)/i))) w.turn = +m[1];
  else if ((m = val.match(/^(?:chance|random)\s+(\d+)\s*%?/i))) w.chance = Math.max(1, Math.min(100, +m[1]));
  else if ((m = val.match(/^playing as\s+(.+)$/i))) w.chars.push(...m[1].split(/\s*(?:,|\bor\b)\s*/).map(s).filter(Boolean));
  else if ((m = val.match(/^situation\s*:\s*(.+)$/i))) w.situation = m[1].slice(0, 300);
  else {
    const t = tracked.find(x => val.toLowerCase().startsWith(x.name.toLowerCase() + ' '));
    if (t) {
      const rest = val.slice(t.name.length).trim();
      if ((m = rest.match(/^(?:at least|>=)\s*(-?[\d.]+)$/i))) w.tracked.push({ item: t.name, op: '>=', value: +m[1] });
      else if ((m = rest.match(/^(?:at most|<=)\s*(-?[\d.]+)$/i))) w.tracked.push({ item: t.name, op: '<=', value: +m[1] });
      else if ((m = rest.match(/^(?:is|=)\s*(.+)$/i))) w.tracked.push({ item: t.name, op: '=', value: m[1].trim() });
      else if ((m = rest.match(/^(?:has|contains)\s+(.+)$/i))) w.tracked.push({ item: t.name, op: 'has', value: m[1].trim() });
      else if ((m = rest.match(/^(?:lacks|does not contain)\s+(.+)$/i))) w.tracked.push({ item: t.name, op: 'lacks', value: m[1].trim() });
      else w.situation = w.situation || val.slice(0, 300);
    } else w.situation = w.situation || val.slice(0, 300);   // plain words: the storyteller judges it
  }
}
function parseChange(val) {
  const m = val.match(/^(.+?)\s*(\+=|-=|\+|-|=)\s*(.*)$/); if (!m) return null;
  return { item: s(m[1]), op: m[2][0] === '+' ? '+' : m[2][0] === '-' ? '-' : '=', value: m[3] };
}
export function triggersMd(list) {
  return list.map(t => {
    const L = [`### ${t.name}`], w = t.when, e = t.effects;
    if (w.start) L.push('- When: start');
    if (w.turn != null) L.push(`- When: turn ${w.turn}`);
    if (w.roll) L.push(`- When: roll ${w.roll}`);
    if (w.carrying) L.push(`- When: carrying: ${w.carrying}`);
    if (w.place) L.push(`- When: place: ${w.place}`);
    if (w.situation) L.push(`- When: situation: ${w.situation}`);
    for (const c of w.tracked) L.push(`- When: ${c.item} ${{ '>=': 'at least', '<=': 'at most', '=': 'is', has: 'has', lacks: 'lacks' }[c.op]} ${c.value}`);
    if (w.chance != null) L.push(`- When: chance ${w.chance}`);
    if (w.chars.length) L.push(`- When: playing as ${w.chars.join(', ')}`);
    if (t.after.length) L.push(`- After: ${t.after.join(', ')}`);
    if (t.notAfter.length) L.push(`- Not after: ${t.notAfter.join(', ')}`);
    if (t.repeat) L.push('- Repeat: yes');
    for (const k of ['show', 'guide', 'secret', 'objective']) if (e[k]) L.push(`- ${k[0].toUpperCase() + k.slice(1)}: ${e[k]}`);
    if (e.take) L.push(`- Take: ${e.take}`);
    for (const c of e.set) L.push(`- Set: ${c.item} ${c.op} ${c.value}`);
    for (const c of e.skill) L.push(`- Skill: ${c.skill} ${c.delta < 0 ? '-' : '+'} ${Math.abs(c.delta)}`);
    if (e.choices.length) L.push(`- Choices: ${e.choices.join(' | ')}`);
    if (e.end) L.push(`- End: ${e.end}`);
    return L.join('\n');
  }).join('\n\n');
}

// "a | b": true when the text contains any of them.
const anyOf = (text, list) => list.split('|').map(x => s(x).toLowerCase()).some(x => x && String(text || '').toLowerCase().includes(x));

// How a turn's result matches a trigger's "roll ..." line.
const ROLLS = { succeeds: ['success', 'critical'], fails: ['failure', 'fumble'], critical: ['critical'], fumble: ['fumble'], free: ['free'] };

// The situations the storyteller is asked to judge this turn, numbered. Ones still waiting for another trigger are left out.
export function situations(g) {
  const fired = g.st.fired || {};
  return (g.world.triggers || []).filter(t => t.when.situation && (t.repeat || fired[t.name] == null) && !t.after.some(x => fired[x] == null) && !t.notAfter.some(x => fired[x] != null)).slice(0, 10).map(t => ({ name: t.name, text: t.when.situation }));
}

// Check every trigger in order, after a turn (or at the start of a game) and apply its effects.
export function runTriggers(g, n, ch, { trueSituations = [], start = false, outcome = '', rand = Math.random } = {}) {
  const st = g.st, list = g.world.triggers || []; if (!list.length) return;
  st.fired = st.fired || {}; st.tracked = st.tracked || initTracked(g.world);
  const truth = new Set(trueSituations);
  for (const t of list) {
    const w = t.when, was = st.fired[t.name];
    if (start !== w.start) continue;
    if (was != null && (!t.repeat || was === n)) continue;
    if (w.turn != null && n < w.turn) continue;
    if (w.roll && !ROLLS[w.roll].includes(outcome)) continue;
    if (w.carrying && !(st.inv || []).some(i => anyOf(i, w.carrying))) continue;
    if (w.place && !anyOf(st.location, w.place)) continue;
    if (w.situation && !truth.has(t.name)) continue;
    if (w.chars.length && !w.chars.some(c => c.toLowerCase() === String(g.char.name).toLowerCase())) continue;
    if (t.after.some(x => st.fired[x] == null)) continue;
    if (t.notAfter.some(x => st.fired[x] != null)) continue;
    if (!w.tracked.every(c => checkTracked(g, c))) continue;
    if (w.chance != null && rand() * 100 >= w.chance) continue;
    // A trigger with no condition at all never fires, so an empty block can't fire every turn.
    if (!w.start && w.turn == null && !w.roll && !w.carrying && !w.place && !w.situation && !w.tracked.length && w.chance == null && !w.chars.length && !t.after.length) continue;
    st.fired[t.name] = n;
    applyEffects(g, t, ch, rand);
  }
}
function checkTracked(g, c) {
  const t = findTracked(g.world, c.item); if (!t) return false;
  const v = g.st.tracked[t.name];
  if (c.op === '>=') return num(v) >= +c.value;
  if (c.op === '<=') return num(v) <= +c.value;
  if (c.op === '=') return t.type === 'number' ? num(v) === num(c.value) : s(v).toLowerCase() === s(c.value).toLowerCase();
  if (c.op === 'has') return s(v).toLowerCase().includes(s(c.value).toLowerCase());
  if (c.op === 'lacks') return !s(v).toLowerCase().includes(s(c.value).toLowerCase());
  return false;
}
function applyEffects(g, t, ch, rand) {
  const st = g.st, e = t.effects;
  ch.triggers = ch.triggers || []; ch.triggers.push({ name: t.name, show: e.show || '' });
  if (e.guide) st.guide = s(`${st.guide || ''} ${e.guide}`).slice(0, 1200);
  if (e.secret) st.secret = s(`${st.secret || ''} ${e.secret}`).slice(-900);
  if (e.take) for (const i of (st.inv || []).filter(i => anyOf(i, e.take))) { st.inv.splice(st.inv.indexOf(i), 1); (ch.rem = ch.rem || []).push(i); }
  if (e.objective) { st.objective = e.objective; ch.objective = e.objective; }
  for (const c of e.set) {
    const tr = findTracked(g.world, c.item); if (!tr) continue;
    const old = st.tracked[tr.name]; st.tracked[tr.name] = changeTracked(tr, old, c.op, c.value, rand);
    if (tr.shown && old !== st.tracked[tr.name]) { ch.tracked = ch.tracked || []; ch.tracked.push({ name: tr.name, from: old, to: st.tracked[tr.name] }); }
  }
  for (const c of e.skill) {
    const k = Object.keys(baseSkills(g)).find(x => x.toLowerCase() === c.skill.toLowerCase()); if (!k) continue;
    st.skillMod = st.skillMod || {}; st.skillMod[k] = (st.skillMod[k] || 0) + c.delta;
    ch.skills = ch.skills || []; ch.skills.push({ skill: k, delta: c.delta });
  }
  if (e.choices.length) st.sugg = e.choices;
  if (e.end && !st.endedKept) st.ended = e.end;
}

// Skills with any trigger changes, kept between 0 and 5.
// A story's stats settings: dice rolls, health, and each skill and tracked value, each on or off.
// Skills edited during play are kept here too, so the character's sheet from the start stays as it was.
export const DICE = [20, 24];
export const statsOf = g => { const s = g.st.stats || {}; return { rolls: s.rolls !== false, health: s.health !== false, skills: s.skills || null, off: s.off || [], trackedOff: s.trackedOff || [], die: DICE.includes(+s.die) ? +s.die : DICE.includes(+g.world?.die) ? +g.world.die : 24 }; };
// d20-style checks: a skill level (0 to 5) gives a modifier from -2 to +8, and a difficulty (1 to 5) a target number
// that scales with the die, so d20 and d24 feel the same.
export const modOf = level => (Math.max(0, Math.min(5, +level || 0)) - 1) * 2;
export const DC_SHARE = [0.4, 0.55, 0.7, 0.85, 1];
export const dcOf = (diff, die) => Math.round(die * DC_SHARE[Math.max(1, Math.min(5, Math.round(+diff || 3))) - 1]);
export const sign = n => (n >= 0 ? '+' : '') + n;
export const baseSkills = g => statsOf(g).skills || g.char.skills;
// Skills in play: the ones turned on, with any trigger changes, kept between 0 and 5.
export const skillsOf = g => { const S = statsOf(g); return Object.fromEntries(Object.entries(baseSkills(g)).filter(([k]) => !S.off.includes(k)).map(([k, v]) => [k, Math.max(0, Math.min(5, v + (g.st.skillMod?.[k] || 0)))])); };
// Dice rolls happen only with rolls on and at least one skill on.
export const rollsOn = g => statsOf(g).rolls && Object.keys(skillsOf(g)).length > 0;
export const healthOn = g => statsOf(g).health;
export const trackedOn = g => (g.world.tracked || []).filter(t => !statsOf(g).trackedOff.includes(t.name));

// Apply what the record keeper reported for tracked values.
export function applyTracked(g, rep, ch) {
  if (!rep || typeof rep !== 'object' || !trackedOn(g).length) return;
  g.st.tracked = g.st.tracked || initTracked(g.world);
  for (const [k, v] of Object.entries(rep).slice(0, 12)) {
    const t = findTracked(g.world, k); if (!t || t.locked || v == null || v === '' || statsOf(g).trackedOff.includes(t.name)) continue;
    const old = g.st.tracked[t.name], nv = clamp(t, v);
    if (nv === old) continue;
    g.st.tracked[t.name] = nv;
    if (t.shown) { ch.tracked = ch.tracked || []; ch.tracked.push({ name: t.name, from: old, to: nv }); }
  }
}

/* ---------- keyword lore ---------- */
// ### The Quiet
// Keywords: quiet, silence, the hush
// A fog that eats memories...
export function parseLorebook(txt) {
  const out = [];
  for (const block of String(txt).split(/\n(?=###\s)/)) {
    const m = block.match(/^###\s+([^\n]+)\n?([\s\S]*)$/); if (!m) continue;
    const name = s(m[1]).slice(0, 60); let keys = [], body = [];
    for (const L of m[2].split('\n')) { const k = L.match(/^\s*(?:[-*]\s*)?(?:keywords?|keys)\s*:\s*(.*)$/i); if (k) keys.push(...k[1].split(',').map(x => s(x).toLowerCase()).filter(Boolean)); else if (L.trim()) body.push(L.trim()); }
    if (!keys.length) keys = [name.toLowerCase()];
    if (name && body.length) out.push({ name, keys: [...new Set(keys)].slice(0, 12), text: body.join(' ').slice(0, 1500) });
  }
  return out.slice(0, 60);
}
export const lorebookMd = list => list.map(l => `### ${l.name}\nKeywords: ${l.keys.join(', ')}\n${l.text}`).join('\n\n');
export function loreFor(g, text, max = 4) {
  const book = g.world.lorebook || []; if (!book.length) return [];
  const t = ' ' + String(text).toLowerCase() + ' ';
  return book.filter(l => l.keys.some(k => new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(t))).slice(0, max);
}

/* ---------- prompt pieces ---------- */
export function trackedText(g, forRecords = false) {
  const list = trackedOn(g).filter(t => !forRecords || !t.locked); if (!list.length) return '';
  const cur = g.st.tracked || initTracked(g.world);
  return `Tracked values${forRecords ? '' : ' (the game keeps these; hidden ones are not shown to the player)'}:\n${list.map(t => `- ${t.name}: ${t.type === 'text' ? JSON.stringify(String(cur[t.name] ?? '')) : cur[t.name]}${t.shown ? '' : ' (hidden)'}${t.desc ? `, ${t.desc}` : ''}${forRecords && t.update ? ` Update rule: ${t.update}` : ''}${forRecords && t.min != null && t.max != null ? ` (${t.min} to ${t.max})` : ''}`).join('\n')}`;
}
