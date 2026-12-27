// What the storyteller's record keeper reports after a turn: the exact form it has to fill in, the checks before anything
// is saved, and correcting it afterwards ("That's not right" under a turn).
import { TYPES, nz, clone } from './util.js';
import { addFacts, cleanFacts, factsOf, hasWord, hasGender, plainName } from './facts.js';
import { costForm } from './stakes.js';
import { moveGoal } from './goals.js';
import { trackedOn, situations, healthOn } from './rules.js';

/* ---------- the form ---------- */
const text = { type: 'string' }, flag = { type: 'boolean' }, maybe = x => ({ anyOf: [x, { type: 'null' }] });
const list = (items, maxItems) => ({ type: 'array', items, maxItems });
const form = properties => ({ type: 'object', properties, required: Object.keys(properties) });
export const BACKDROPS = ['rain', 'storm', 'snow', 'stars', 'city', 'embers', 'fog', 'plain'], MOODS = ['calm', 'warm', 'tense', 'danger', 'mystery', 'sad', 'joyful'];

// The same fields, in the same order, as statePrompt asks for. facts: how many facts were given a number.
export function stateForm(g, facts, ev) {
  const s = g.st, tracked = trackedOn(g).filter(t => !t.locked), sits = situations(g).length;
  return form({
    inventory_add: list(text, 5),
    inventory_remove: list(s.inv.length ? { type: 'string', enum: [...new Set(s.inv)] } : text, s.inv.length ? 10 : 0),
    ...(healthOn(g) ? { health_change: { type: 'integer', minimum: -3, maximum: 3 } } : {}),
    log: text, hero_facts: list(text, 4), hero_name: maybe(text),
    not_true_now: list({ type: 'integer', minimum: 1, maximum: Math.max(1, facts) }, 4),
    importance: { type: 'integer', minimum: 1, maximum: 5 }, time: text,
    entities: list(form({ name: text, type: { type: 'string', enum: TYPES }, facts: list(text, 4), note: text, links: list(text, 6) }), 4),
    location: text, objective: maybe(text), secret: text, suggestions: list(text, 3), picture: text,
    backdrop: { type: 'string', enum: BACKDROPS }, mood: { type: 'string', enum: MOODS },
    ...(s.goals?.on ? { goal_done: flag } : {}),
    ended: maybe({ type: 'string', enum: s.goals?.on || s.noObj ? ['defeat'] : ['victory', 'defeat'] }),
    ...(tracked.length ? { tracked: { type: 'object', properties: Object.fromEntries(tracked.map(t => [t.name, text])) } } : {}),
    ...(sits ? { situations: list({ type: 'integer', minimum: 1, maximum: sits }, sits) } : {}),
    ...costForm(g, ev)
  });
}
export const judgeForm = names => form({
  verdict: { type: 'string', enum: ['trivial', 'impossible', 'check'] }, skill: { type: 'string', enum: ['', ...names] },
  difficulty: { type: 'integer', minimum: 0, maximum: 5 }, bonus: { type: 'integer', minimum: -3, maximum: 3 }, bonus_reason: text, reason: text
});

/* ---------- checks before saving ---------- */
const words = t => String(t).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
const FILL = new Set('the and with for her his their its your some one two small old new'.split(' '));
// Whether a text speaks of a thing at all: one of its words is there, whatever its ending. A name made only of short words passes.
export function mentions(said, name) {
  const w = words(name).filter(x => !FILL.has(x)), low = String(said).toLowerCase();
  return !w.length || w.some(x => low.includes(x.length > 5 ? x.slice(0, x.length - 2) : x));
}
// Whether a thing itself is named, by one of its own words: a report may not take away what nobody spoke of.
export const spokenOf = (item, told) => { const w = words(item).filter(x => !FILL.has(x) && x !== 'can'); return !w.length || w.some(x => new RegExp(`(^|[^\\p{L}])${x.length > 5 ? x.slice(0, x.length - 2) : x}`, 'iu').test(told)); };
// "the brass key", "a Brass Key" and "Brass key" are one thing.
export const sameItem = (inv, name) => { const p = plainName(name); return inv.findIndex(x => plainName(x) === p); };
// An item the report says is lost: by its name, or by part of it when only one thing carried fits.
export function carried(inv, name) {
  const k = sameItem(inv, name); if (k >= 0) return k;
  const w = words(name).filter(x => !FILL.has(x)); if (!w.length) return -1;
  const hits = inv.flatMap((x, i) => { const h = words(x); return h.length && (w.every(y => h.includes(y)) || h.every(y => w.includes(y))) ? [i] : []; });
  return hits.length === 1 ? hits[0] : -1;
}
// A key that opened a lock is still there afterwards, but some models report whatever was used as gone. When every sentence that
// names the thing only uses it, and none of them says it broke, ran out or went anywhere, it stays.
const USES = /\b(?:us(?:e|es|ed|ing)|(?:un)?lock(?:s|ed|ing)?|open(?:s|ed|ing)?|turn(?:s|ed|ing)?|insert(?:s|ed|ing)?|reach(?:es|ed|ing)? for|hold(?:s|ing)?|held|grip(?:s|ped|ping)?|clutch(?:es|ed|ing)?|draw(?:s|ing)?|drew|pull(?:s|ed|ing)? out|cut(?:s|ting)?|fit(?:s|ted|ting)?)\b/i;
const LOSES = /\b(?:g[ai]ve[sn]?|giving|hand(?:s|ed|ing)?(?= (?:it|him|her|them|over|the|your?|back))|pass(?:es|ed|ing)?|lend(?:s|ing)?|lent|sells?|sold|trad(?:e|es|ed|ing)|drop(?:s|ped|ping)?|los[et]s?|losing|br[eo]a?k(?:s|en|ing)?|broken?|snap(?:s|ped|ping)?|shatter\w*|bend(?:s|ing)?|bent|burn\w*|melt\w*|st[eo]al(?:s|ing)?|stolen?|tak(?:e|es|en|ing)|took|snatch\w*|grab\w*|thr[eo]w\w*|toss\w*|le(?:ave|aves|aving|ft)|behind|empt\w*|pour\w*|dr[aiu]nk\w*|eat\w*|ate|last of|gone|vanish\w*|disappear\w*|f[ae]ll\w*|slip\w*|slid\w*|dissolv\w*|crumbl\w*|surrender\w*|plac(?:e|es|ed|ing)|puts?|set(?:s|ting)?|jam(?:s|med|ming)?|stuck|without|no longer|up)\b/i;
export function onlyUsed(item, told) {
  const about = String(told).split(/(?<=[.!?]["”']?)\s+|\n+/).filter(s => words(item).some(w => hasWord(s, w)));
  return about.some(s => USES.test(s)) && !about.some(s => LOSES.test(s));
}
// "I give my brass key to Bram": what the player hands over, for when the report forgets it. Only plain words count: not what is
// said aloud, offered, refused or asked of someone else. rest: the sentence it is in, to find who got it.
const GIVE = /(?:^|[.,;!?]\s*|\bI\s+|\band\s+|\bthen\s+)(?:\p{L}+ly\s+)?(?:give|hand|lend|sell|gift|donate)(?:\s+(?:over|away))?(?:\s+(?!(?:from|with|using|some|of|and|or|to|at|on|in|into|for|up|my|the|this|that|back)\b)[\p{L}'\u2019-]+){0,3}?\s+(?:my|the|this|that)\s+(?=((?:[\p{L}\p{N}'\u2019-]+\s*){1,4}))/giu;
export function givenAway(inv, said, passage) {
  const out = [], plain = String(said).replace(/["“][^"“”]*["”]/g, ' ');
  if (/\b(?:refus\w+|won't (?:take|accept)|hands? it back|gives? it back|pushe?s? it back|shoves? it back)\b/i.test(passage)) return out;
  for (const line of plain.split(/(?<=[.!?])\s+|\n+/)) for (const m of line.matchAll(GIVE)) {
    const w = m[1].trim().split(/\s+/), stop = w.findIndex(x => /^(?:to|and|so|for|as|in|on|with|but|then|before|after)$/i.test(x)), name = (stop < 0 ? w : w.slice(0, stop)).join(' ');
    const k = name ? carried(inv, name) : -1;
    if (k >= 0 && mentions(passage, inv[k]) && !out.some(x => x.item === inv[k])) out.push({ item: inv[k], rest: line });
  }
  return out;
}
// "I tell him my middle name is Wren": something about the hero that only the player can know. Kept as said, since it may be a lie.
const TOLD = /\b(my (?:(?:[\p{L}'\u2019-]+ ){1,2}name|(?:[\p{L}'\u2019-]+ ){0,2}(?:birthday|hometown|secret|fear)) (?:is|was) [^,.;:!?"“”\n]{2,60})/giu;
// "I cut off my braid", "I swear to come back", "I forget my mother's face": what the player does to the hero for good.
const DONE = /(?:^|[.,:;!?]\s*|\band\s+|\bthen\s+)(I (?:(?:cut(?: off)?|shave(?: off)?|chop off|dye|bleach) my (?:[\p{L}-]+ ){0,2}(?:hair|braid|ponytail|locks|curls|beard|moustache|head|finger|ear|hand|toe)|forget (?:my|who|how) [\p{L}'\u2019 -]{2,50}?|(?:swear|vow|promise) [\p{L}'\u2019 -]{4,70}?|marry [\p{L}'\u2019 -]{2,40}?))(?=\s+(?:and|with|but|so|while|then|because)\b|[.,;:!?\n]|$)/giu;
export const doneForGood = said => [...String(said).replace(/["“][^"“”]*["”]/g, ' ').matchAll(DONE)].slice(0, 2).map(m => `did for good: "${m[1].trim()}"`);
export const toldAbout = said => /\b(?:tell|say|admit|confess|whisper|reveal|explain|answer|reply)\b|["“]/i.test(said) ? [...String(said).matchAll(TOLD)].slice(0, 2).map(m => ({ what: m[1].trim(), rest: String(said).split(/(?<=[.!?])\s+|\n+/).find(l => l.includes(m[1])) || String(said) })) : [];
// The record keeper is asked for what lasts, but often gives a mood, a plan or what just happened. Those aren't facts about the hero.
export const lasting = f => !/\b(?:determined|resolved?|trying|hop(?:es?|ing)|feels? (?:a|the|un|that|like|more)|feeling|wonders?|wondering|curious|decide[sd]?|plans? to|planning|intends?|investigating|successfully|focused on|ready to|eager|vows? to find out|must find|needs? to|notic(?:es?|ed|ing)|investigates?|discover(?:s|ing)|reconnect\w*|clutch(?:es|ing)|suspicious|suspects?|seeks?|seeking|searching|aware|resolute|determination|now knows|(?:is|feels) (?:now )?stronger)\b/i.test(f) && f.split(/\s+/).length <= 24;
// The same for other people: how they look for a moment, or what you did with them, isn't who they are.
const GESTURE = /^(?:\p{Lu}[\p{L}'\u2019-]+\s+){1,2}(?:\p{Ll}+ly\s+)?(?:continues|stares|glances|gazes|taps|waits|watches|hesitates|nods|smiles|frowns|sighs|shrugs|pauses|leans|murmurs|whispers|flinches|trembles|shivers)\b(?!\s+(?:over|tables|on (?:guests|customers)))|\b(?:tapping|smile|gaze|voice|expression|composure|breathing) (?:\p{Ll}+ly )?(?:ceases|stops|falters|fades|shatters|breaks|softens|hardens|tightens)\b/u;
export const ofThem = f => !GESTURE.test(f) && !/^you\b|\b(?:looks?|looked|seems?|seemed|appears?) (?:\p{L}+ly )?(?:guilty|nervous|tired|worried|scared|afraid|surprised|shocked|angry|sad|uneasy|desperate|confused|relieved|hesitant|to (?:be|know|remember))\b|\bas (?:he|she|they|you) (?:approach|walk|stand|speak|talk|turn|enter|leav)\w*/iu.test(f);
// "You, Ines Calder, are left-handed" and "Ines Calder is left-handed" are both kept as they read best: without the name in front.
export const aboutHero = (f, names) => { for (const n of names) f = f.replace(new RegExp(`^you,? ${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},?\\s+`, 'i'), ''); return f.replace(/^you (?=(?:are|have|now)\b)/i, '').replace(/^are\b/, 'is').replace(/^have\b/, 'has'); };
// "your late father, Thomas Calder" is Thomas Calder.
export const betterName = n => { const m = nz(n).match(/^\p{Ll}[^,]*,\s+(\p{Lu}[\p{L}'-]+(?:\s\p{Lu}[\p{L}'-]+)*)$/u); return m ? m[1] : n; };
export const isPlayer = name => /^(?:you|me|i|(?:the )?(?:player|hero|protagonist)(?: character)?|player's character)$/i.test(nz(name));

/* ---------- one person, two notes ---------- */
export function mergeNotes(st, from, into) {
  const m = st.mem, a = m.ents.find(x => x.name === from), b = m.ents.find(x => x.name === into);
  if (!a || !b || a === b) throw new Error('Pick two different notes to merge.');
  const newer = (a.last || 0) > (b.last || 0) ? a : b;
  b.facts = addFacts(factsOf(b), factsOf(a)); b.note = newer.note || b.note || a.note;
  b.extra = [b.extra, a.extra].filter(x => x?.trim()).join('\n\n').slice(0, 4000);
  b.first = Math.min(a.first ?? 0, b.first ?? 0); b.last = Math.max(a.last || 0, b.last || 0);
  // The old name still finds the note, so the storyteller doesn't start a second one again.
  b.aka = [...new Set([...(b.aka || []), a.name, ...(a.aka || [])])].filter(x => x !== b.name).slice(0, 8);
  b.links = [...(b.links || []), ...(a.links || [])];
  moveGoal(st, a.name, b.name);
  m.ents.splice(m.ents.indexOf(a), 1);
  const swap = l => [...new Set((l || []).map(x => x === a.name ? b.name : x))];
  for (const e of m.ents) e.links = swap(e.links).filter(x => x !== e.name).slice(0, 16);
  for (const ev of m.events) if (ev.links?.includes(a.name)) ev.links = swap(ev.links);
}

/* ---------- "That's not right" ---------- */
// Everything a turn put in the records, one line each. kind: undo can only be taken back, text can also be reworded.
export function turnRecords(st, turn, secretGoal = false) {
  const ch = turn.ch || {}, out = [], put = (id, kind, label, value) => out.push({ id, kind, label, ...(value != null ? { value } : {}) });
  (ch.add || []).forEach((x, i) => put(`add:${i}`, 'undo', `You gained: ${x}`));
  (ch.rem || []).forEach((x, i) => put(`rem:${i}`, 'undo', `You lost: ${x}`));
  if (ch.hp) put('hp:0', 'undo', `Health ${ch.hp > 0 ? '+' : ''}${ch.hp}`);
  if (ch.heroName && ch.was?.name) put('name:0', 'undo', `Your character is now called ${ch.heroName}`);
  (ch.hero || []).forEach((x, i) => put(`hero:${i}`, 'text', 'Now true of your character', x));
  (ch.facts || []).forEach((x, i) => put(`fact:${i}`, 'text', `Now true of ${x.name}`, x.text));
  (ch.crossed || []).forEach((x, i) => put(`crossed:${i}`, 'undo', `No longer true${x.name ? ` of ${x.name}` : ''}: ${x.text}`));
  (ch.ents || []).forEach((x, i) => { if (st.mem.ents.some(e => e.name === x)) put(`ent:${i}`, 'undo', `New note: ${x}`); });
  (ch.tracked || []).forEach((x, i) => put(`tracked:${i}`, 'undo', `${x.name}: ${x.from} to ${x.to}`));
  (ch.costs || []).forEach((x, i) => put(`cost:${i}`, 'text', `A lasting ${x.kind}`, x.text));
  (ch.costsEnded || []).forEach((x, i) => put(`ended:${i}`, 'undo', `No longer weighs on you: ${x.text}`));
  if (ch.objective && ch.was?.objective && !secretGoal) put('goal:0', 'undo', `New objective: ${ch.objective}`);
  const ev = st.mem.events.find(x => x.n === turn.n);
  if (ev) { put('log:0', 'line', 'What happened, in the event log', ev.text); if (ev.key) put('key:0', 'undo', 'Kept as a key event'); }
  return out;
}
// Correct one line in one saved state. The states after the turn are corrected too, so undo doesn't bring the mistake back.
function correct(st, turn, id, to) {
  const ch = turn.ch || {}, [what, k] = id.split(':'), x = what === 'name' || what === 'hp' || what === 'goal' || what === 'log' || what === 'key' ? null : ch[{ add: 'add', rem: 'rem', hero: 'hero', fact: 'facts', crossed: 'crossed', ent: 'ents', tracked: 'tracked', cost: 'costs', ended: 'costsEnded' }[what]]?.[+k];
  const note = n => st.mem.ents.find(e => e.name === n || e.aka?.includes(n)), swap = (l, a, b) => { const i = l.indexOf(a); if (i >= 0) l.splice(i, 1, ...(b ? [b] : [])); return i >= 0; };
  if (what === 'add') swap(st.inv, x);
  else if (what === 'rem') { if (!st.inv.includes(x)) st.inv.push(x); }
  else if (what === 'hp') { st.health = Math.max(0, Math.min(10, st.health - ch.hp)); if (st.health > 0 && st.ended === 'defeat' && ch.hp < 0) st.ended = null; }
  else if (what === 'name') { if (st.hero?.name === ch.heroName) st.hero.name = ch.was.name; }
  else if (what === 'hero') {
    if (st.hero?.lines) swap(st.hero.lines, x, to);
    if (st.hero && !st.hero.set && 'pronouns' in (ch.was || {}) && hasGender(x) && !hasGender(to || '')) st.hero.pronouns = ch.was.pronouns;
  }
  else if (what === 'fact') { const e = note(x.name); if (e && Array.isArray(e.facts)) swap(e.facts, x.text, to); }
  else if (what === 'crossed') {
    if (!x.name) { if (st.hero?.lines && !st.hero.lines.includes(x.text)) st.hero.lines.splice(Math.min(x.at ?? 99, st.hero.lines.length), 0, x.text); }
    else { const e = note(x.name); if (e && !factsOf(e).includes(x.text)) e.facts = [x.text, ...factsOf(e)]; }
  }
  else if (what === 'ent') { const i = st.mem.ents.findIndex(e => e.name === x); if (i >= 0) st.mem.ents.splice(i, 1); }
  else if (what === 'tracked') {
    const now = st.tracked?.[x.name]; if (now === x.to) st.tracked[x.name] = x.from;
    else if ([now, x.from, x.to].every(Number.isFinite)) st.tracked[x.name] = now - (x.to - x.from);   // changed again since
  }
  else if (what === 'cost') st.costs = (st.costs || []).flatMap(c => c.text !== x.text ? [c] : to ? [{ ...c, text: to }] : []);
  else if (what === 'ended') { if (!(st.costs || []).some(c => c.text === x.text)) st.costs = [...(st.costs || []), x]; }
  else if (what === 'goal') { if (st.objective === ch.objective) st.objective = ch.was.objective; }
  else { const ev = st.mem.events.find(z => z.n === turn.n); if (ev) { if (what === 'log' && to) ev.text = to; if (what === 'key') { ev.key = false; delete ev.star; ev.weight = Math.min(ev.weight || 2, 2); } } }
}
// fixes: [{ id, off: true }] takes a line back, [{ id, text }] rewords it. item: something the player has that was missed.
// Returns the turn's new list of changes.
export function correctTurn(states, turn, fixes, item = '') {
  const known = new Map(turnRecords(states[0], turn).map(x => [x.id, x])), did = [];
  for (const f of Array.isArray(fixes) ? fixes.slice(0, 60) : []) {
    const r = known.get(f?.id); if (!r) continue; known.delete(f.id);
    const to = r.kind !== 'undo' && !f.off ? r.kind === 'line' ? nz(f.text).slice(0, 300) : cleanFacts([f.text])[0] || '' : '';
    if (!f.off && (!to || to === r.value)) continue;
    if (f.off && r.kind === 'line') continue;
    did.push([f.id, to]);
  }
  for (const st of states) for (const [id, to] of did) correct(st, turn, id, to);
  const ch = clone(turn.ch || {}), gone = { add: 'add', rem: 'rem', hero: 'hero', fact: 'facts', crossed: 'crossed', ent: 'ents', tracked: 'tracked', cost: 'costs', ended: 'costsEnded' };
  for (const [id, to] of did) {
    const [what, k] = id.split(':');
    if (gone[what]) {
      const l = ch[gone[what]], old = l[+k];
      if (what === 'crossed' && ch.gone) ch.gone = ch.gone.filter(x => x !== (old.name ? `${old.name}: ${old.text}` : old.text));
      l[+k] = !to ? null : what === 'fact' || what === 'cost' ? { ...old, text: to } : to;
    } else if (what === 'hp') ch.hp = 0; else if (what === 'name') delete ch.heroName; else if (what === 'goal') ch.objective = null; else if (what === 'key') ch.key = null; else if (what === 'log' && ch.key) ch.key = to;
  }
  for (const l of Object.values(gone)) if (ch[l]) ch[l] = ch[l].filter(Boolean);
  item = nz(item).slice(0, 90);
  if (item && sameItem(states[0].inv, item) < 0) { for (const st of states) if (sameItem(st.inv, item) < 0) st.inv.push(item); ch.add = [...(ch.add || []), item]; did.push(['item', item]); }
  return did.length ? ch : null;
}
