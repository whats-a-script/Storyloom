// What is true about the hero and about the people, places, items and groups of a story. Each note has a line about where
// things stand now, which every turn may rewrite, and a list of facts that stays: who someone is, how they look, what
// they swore. A fact is only crossed out when the story changes it, and something new takes its place. Without this list
// the storyteller forgot such things and made up new ones, and the hero always went back to how the world file has them.
import { nz } from './util.js';

export const MAX_FACTS = 12, MAX_HERO = 20;
const words = t => new Set(String(t).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
// Whether a fact says nothing the others don't: nearly all of its words are already in one of them.
const known = (fact, list) => { const w = [...words(fact)]; return !w.length || list.some(x => { const h = words(x); return w.filter(k => h.has(k)).length >= w.length * 0.8; }); };

export const cleanFacts = a => (Array.isArray(a) ? a : []).map(x => typeof x === 'string' ? nz(x).slice(0, 160) : '').filter(Boolean);
// The facts of a note. Notes from before v35 have none, so theirs start from the world's own text or the note itself.
export function factsOf(e, world) {
  if (Array.isArray(e.facts)) return e.facts;
  const l = (world?.lore || []).find(x => x.name.toLowerCase() === e.name.toLowerCase());
  return cleanFacts([l?.note, l && nz(l.note) === nz(e.note) ? '' : e.note]);
}
// Add what's new. A full list keeps its first two facts, which say who someone is, and drops the oldest of the rest.
export function addFacts(list, more, max = MAX_FACTS) {
  const out = [...list];
  for (const f of cleanFacts(more)) if (!known(f, out)) { out.push(f); if (out.length > max) out.splice(2, 1); }
  return out;
}

/* ---------- the hero ---------- */
// The hero as they are now. The save keeps the character the story started with; st.hero holds what changed since:
// a new name, pronouns, and the lines about them (the starting description, a sentence to a line, until something changes).
const sentences = t => (String(t || '').match(/[^.!?]+(?:[.!?]+["'\u201d\u2019)]*|$)/g) || []).map(nz).filter(Boolean);
export const heroLines = g => g.st.hero?.lines || sentences(g.char.desc);
export const heroNow = g => {
  const h = g.st.hero || {}, lines = heroLines(g);
  return { ...g.char, name: h.name || g.char.name, desc: h.lines ? lines.map(x => /[.!?]["'\u201d\u2019)]*$/.test(x) ? x : x + '.').join(' ') : g.char.desc, pronouns: h.pronouns || '', changed: !!g.st.hero };
};
// The same story, with the hero as they are now.
export const withHero = g => ({ ...g, char: heroNow(g) });
// Once the hero has a new name, the world's text and the older turns use it too, or the storyteller slips back to the old one.
export function newName(g, text) {
  const was = g.char.name, now = g.st.hero?.name; if (!now || now === was) return text;
  const swap = (t, a, b) => t.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu'), (_, p) => p + b);
  const a = was.split(' ')[0], b = now.split(' ')[0]; let out = swap(text, was, now);
  if (a !== b && a.length > 2 && !TITLES.has(a.toLowerCase())) out = swap(out, a, b);
  return out;
}
const IS = '\\b(?:is|now|as|into|became|become|becomes|turned|body)\\b(?:\\s+(?:now|a|an|into|to|fully|physically|permanently|biologically|truly|young|grown|adult|pregnant))*\\s+';
const SHE = new RegExp(IS + '(?:woman|female|girl)\\b', 'i'), HE = new RegExp(IS + '(?:man|male|boy)\\b', 'i');
const genderOf = f => SHE.test(f) ? 'she/her' : HE.test(f) ? 'he/him' : '';
// Put what the record keeper noticed about the hero into the save. said is what the player typed this turn: a new name or
// a change back to another gender counts only when it comes from the player, because the storyteller sometimes slips.
export function changeHero(g, { facts = [], gone = [], name = '' }, said = '') {
  const h = g.st.hero || {}, before = heroLines(g), done = { add: [], gone: [] };
  const fresh = cleanFacts(facts).filter(f => { const s = genderOf(f); return !s || !h.pronouns || s === h.pronouns || (!h.set && /\b(m[ae]n|male|boy|wom[ae]n|female|girl|gender|body|transform\w*|chang\w*)\b/i.test(said)); });
  const kept = gone.length && fresh.length ? before.filter((_, i) => !gone.includes(i)) : before;
  const lines = addFacts(kept, fresh, MAX_HERO);
  done.add = lines.filter(x => !before.includes(x)); done.gone = done.add.length ? before.filter(x => !lines.includes(x)) : [];
  const s = done.add.map(genderOf).filter(Boolean).at(-1), nm = String(name || '').replace(/["\[\]|#^\\/:*?<>]/g, '').trim().slice(0, 40);
  const named = nm && !h.set && nm.toLowerCase() !== heroNow(g).name.toLowerCase() && hasWord(said, nm.split(' ')[0]) ? nm : '';
  if (!done.add.length && !named) return done;
  g.st.hero = { ...h, ...(done.add.length ? { lines } : {}), ...(s && !h.set ? { pronouns: s } : {}), ...(named ? { name: named } : {}) };
  if (named) done.name = named;
  return done;
}

const TITLES = new Set('the a an of and old young little big sister brother mother father aunt uncle captain doctor dr mr mrs miss ms sir lady lord king queen prince princess professor officer sergeant agent master mistress saint man woman boy girl guard keeper'.split(' '));
const nameWords = n => String(n).toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(w => w.length > 1);
const own = n => nameWords(n).filter(w => w.length > 2 && !TITLES.has(w));
// The parts of each character's name that nobody else in the story shares, so "Mags" finds the note on Mags Tolliver.
export function shortNames(ents, skip = '') {
  const count = new Map(), out = new Map(), people = ents.filter(e => e.type === 'character');
  for (const w of new Set(own(skip))) count.set(w, 1);
  for (const e of ents) for (const w of new Set(own(e.name))) count.set(w, (count.get(w) || 0) + 1);
  for (const e of people) out.set(e, own(e.name).filter(w => count.get(w) === 1));
  return out;
}
export const hasWord = (text, w) => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);
// How a text names a note: 2 by its whole name, 1 by a part only it has, 0 not at all.
export const namedIn = (text, e, short) => hasWord(text, e.name) ? 2 : (short.get(e) || []).some(w => hasWord(text, w)) ? 1 : 0;

// The note a name belongs to. "Mags" is Mags Tolliver when only one person is called that, so nobody gets two notes.
export function findNote(ents, name, type) {
  const same = ents.find(e => e.name.toLowerCase() === name.toLowerCase()); if (same || type !== 'character') return same;
  const a = nameWords(name), mine = own(name); if (!mine.length || /['\u2019]s\b/.test(name)) return undefined;
  const hits = ents.filter(e => {
    if (e.type !== 'character' || /['\u2019]s\b/.test(e.name)) return false;
    const b = nameWords(e.name), theirs = own(e.name); if (!theirs.length) return false;
    return mine.every(w => b.includes(w)) || theirs.every(w => a.includes(w));
  });
  return hits.length === 1 ? hits[0] : undefined;
}
