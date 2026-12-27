// The story's longer memory. Older turns are folded into a summary of the chapter being played. After about 25 turns the
// chapter is closed and folded into one summary of the whole story, so neither has to hold everything. Of the closed
// chapters and the event log, each turn gets the parts that matter to the scene: what weighed most, what is recent, and
// what is about the same people, places and things.
import { hasWord } from './facts.js';

export const CHAPTER = 25;
// Stories from before v38 have one summary and no chapters: it becomes the first, so nothing is lost.
export function chaptersOf(st) {
  if (Array.isArray(st.chapters)) return st.chapters;
  return st.summary && st.sumThrough >= 0 ? [{ from: 0, to: st.sumThrough, text: st.summary, closed: true }] : [];
}
export const openChapter = st => { const c = chaptersOf(st).at(-1); return c && !c.closed ? c : null; };

/* ---------- how much an event matters now ---------- */
// Events from before v38 have no weight: a key event counts as 4, the rest as 2.
export const weightOf = e => e.star ? 5 : e.weight || (e.key ? 4 : 2);
const COMMON = new Set('the and for with from that this they them their then than when what who his her him she you your are was were has have had not but into out over under after before about there here all one two its look looks ask asks tell tells say says take takes make makes want wants will would could should again back now just some any'.split(' '));
export const topicWords = t => new Set((String(t || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !COMMON.has(w)).map(w => w.length > 5 ? w.slice(0, 5) : w));
const shared = (a, text) => { let n = 0; for (const w of topicWords(text)) if (a.has(w)) n++; return n; };

// now: { turn, action, scene (recent text and the place), names: notes in the scene, named: notes the action names, near: closeness in meaning by text }
function score(text, links, n, weight, now) {
  const about = names => names.filter(x => links.includes(x) || hasWord(text, x)).length;
  return weight + 2 * 0.98 ** Math.max(0, now.turn - n) + Math.min(6, 3 * about(now.named)) + Math.min(2, about(now.names)) * 0.75
    + Math.min(4, 1.3 * shared(now.words, text)) + 6 * (now.near?.get(text) || 0);
}
// The events worth telling the storyteller, oldest first. Small ones are sent only when they are about this scene.
export function pickEvents(events, now, count) {
  now = { ...now, words: topicWords(now.action) };
  return events.map(e => ({ e, w: weightOf(e), s: score(e.text, e.links || [], e.n, weightOf(e), now) }))
    .filter(x => x.w >= 4 || x.s >= 6).sort((a, b) => (b.e.star ? 1 : 0) - (a.e.star ? 1 : 0) || b.s - a.s || b.e.n - a.e.n).slice(0, count).map(x => x.e).sort((a, b) => a.n - b.n);
}
// Closed chapters that speak of what is going on now, besides the one just before.
export function pickChapters(st, now, count) {
  const closed = chaptersOf(st).filter(c => c.closed && c.text && c.text !== st.summary); if (!closed.length || count <= 0) return [];
  now = { ...now, words: topicWords(now.action) };
  const last = closed.at(-1), rest = closed.slice(0, -1).map(c => [c, score(c.text, [], c.to, 0, now)]).filter(x => x[1] >= 3).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return [last, ...rest].slice(0, count).sort((a, b) => a.from - b.from);
}

/* ---------- folding turns in ---------- */
// Put a new summary of the open chapter in the save. Returns the chapter when it is long enough to close.
export function foldChapter(st, text, upto) {
  const list = chaptersOf(st).map(c => ({ ...c })); let c = list.at(-1);
  if (!c || c.closed) { c = { from: c ? c.to + 1 : 0, to: upto, text }; list.push(c); } else { c.text = text; c.to = upto; }
  st.chapters = list; st.sumThrough = upto;
  return c.to - c.from + 1 >= CHAPTER ? c : null;
}
// Close a chapter with the new summary of the whole story. The first chapter is the whole story so far.
export function closeChapter(st, whole) { const c = openChapter(st); if (!c) return; c.closed = true; st.summary = whole; }
// Everything the summaries say, for the check against repeated text.
export const toldBefore = st => [st.summary, openChapter(st)?.text].filter(Boolean).join('\n');
