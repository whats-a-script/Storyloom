// Talking to one of the story's people: short lines back and forth, no dice. When you leave, the whole talk becomes one
// turn, so undo, the records and the memory treat it like any other.
import { nz } from './util.js';
import { factsOf, heroNow, withHero, newName, heroLines, TITLES } from './facts.js';
import { goalOf, isGone } from './goals.js';
import { costsText } from './stakes.js';
import { chaptersOf, pickEvents } from './chapters.js';
import { clip } from './fit.js';

export const MOST_SAID = 14;
// Who can be talked to: the people in the last passage, going by its names and by what was noted about it.
export function present(g, turns, noted) {
  const last = turns.at(-1); if (!last || g.st.ended) return [];
  const ev = g.st.mem.events.findLast(x => x.n === last.n), names = new Set([...noted.map(e => e.name), ...(ev?.links || [])]);
  return g.st.mem.ents.filter(e => e.type === 'character' && names.has(e.name) && !isGone(e)).slice(0, 4).map(e => e.name);
}
// "Mags" for Mags Tolliver, but all of "Old Mags".
const speaker = name => TITLES.has(name.split(' ')[0].toLowerCase()) ? name : name.split(' ')[0];
const spoken = (g, who, lines) => lines.map(x => `${x.me ? heroNow(g).name : who}: ${x.text}`).join('\n');
export function talkPrompt(g, turns, who, lines, cut = {}) {
  const story = g, st = g.st, e = st.mem.ents.find(x => x.name === who), goal = goalOf(st, who); g = withHero(g);
  const about = pickEvents(st.mem.events.filter(x => x.links?.includes(who) || x.text.includes(who)), { turn: st.turn, action: lines.at(-1)?.text || '', named: [who], names: [] }, cut.keys ?? 10);
  const hero = heroLines(story).join(' ');
  return newName(story, `You play one character in an interactive story, in a talk with the player character. Answer as ${who} and nobody else.

World: ${g.world.title} (${g.world.genre}). ${clip(g.world.background, cut.lore ?? 1200)}
Storyteller rules: ${clip(g.world.instructions, cut.lore ?? 1500)}
Story so far: ${clip([st.summary, chaptersOf(st).at(-1)?.text].filter((x, i, a) => x && a.indexOf(x) === i).join(' '), cut.summary ?? 1500) || '(it has just begun)'}

You are ${who}. ${factsOf(e, g.world).join('. ')}. Now: ${e.note || 'nothing special'}
What you have been part of: ${about.map(x => x.text).join(' ') || 'little so far'}
${goal ? `What you want, and don't say outright: ${goal.want}${goal.never ? `\nWhat you refuse to do: ${goal.never}` : ''}\n` : ''}
You are talking to ${g.char.name}${g.char.pronouns ? ` (${g.char.pronouns})` : ''}. ${clip(hero, cut.facts ? 300 : 900)} They carry: ${st.inv.join(', ') || 'nothing'}.${costsText(st)}
Where you are: ${st.location || 'unknown'}. ${st.time || ''}
What just happened: ${clip(turns.at(-1)?.text, cut.turn ?? 1200, true)}

The talk so far:
${spoken(g, who, lines.slice(-(cut.recent ? cut.recent * 3 : 40)))}

Write ${who}'s next answer: 1 to 4 short sentences of speech in their own voice, with at most one small gesture between *stars*. ${who} knows only what they could know, can be wrong, lie, refuse, get angry or end the talk, and doesn't give in just because ${g.char.name} asks. Say something new, not what was said before. Never speak, act or decide for ${g.char.name}. Reply with the answer only, without a name in front.`);
}
// Hermes likes to add thoughts, a second and third gesture and lines of narration. What stays is the first gesture and what is
// said aloud, up to five sentences of it. An answer without quotes around the speech keeps its words and loses the extra gestures.
function onlySpeech(t) {
  t = t.replace(/\*["\u201c][^"\u201c\u201d*]*["\u201d]\*/g, ' ');   // *"a thought"*
  const act = (t.match(/\*[^*"\u201c\u201d]+\*/) || [''])[0], bare = t.replace(/\*[^*]*\*/g, ' '), said = [...bare.matchAll(/["\u201c]([^"\u201c\u201d]+)["\u201d]/g)].map(m => nz(m[1]));
  const words = said.length ? said.join(' ') : nz(bare.replace(/[*"\u201c\u201d]/g, '')); if (!words) return act;
  const some = (words.match(/[^.!?\u2026]+(?:[.!?\u2026]+(?=\S)[^.!?\u2026\s]+[^.!?\u2026]*)*[.!?\u2026]*\s*/g) || [words]).slice(0, 5).join('').trim();
  return [act, act || said.length ? `"${some}"` : some].filter(Boolean).join(' ');
}
// One answer, cleaned: no name in front, no quotes around all of it, and nothing said for the player or anyone else.
export function cleanAnswer(g, who, raw) {
  let t = String(raw || '').trim(); const names = [who, speaker(who), heroNow(g).name, speaker(heroNow(g).name), g.char.name, 'You', 'Player'].map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  t = t.replace(new RegExp(`^\\**(?:${speaker(who)}|${who})\\**\\s*:\\s*\\**\\s*`, 'i'), '');
  const next = t.search(new RegExp(`\\n\\s*\\**(?:${names})\\**\\s*:`, 'i')); if (next >= 0) t = t.slice(0, next);
  t = onlySpeech(nz(t).slice(0, 900)); if (/^["\u201c][^"\u201c\u201d]*["\u201d]$/.test(t)) t = t.slice(1, -1);
  return /[.!?\u2026*"\u201d]$/.test(t) ? t : (t.match(/^[\s\S]*[.!?\u2026][*\"\u201d]*/) || [t])[0];
}
// The talk as a passage.
const quote = t => t.split(/(\*[^*]+\*)/).map(x => nz(x)).filter(Boolean).map(x => /^\*.*\*$/.test(x) ? `(${x.slice(1, -1).replace(/[.\s]+$/, '')})` : /^["\u201c]/.test(x) ? x : `"${x}"`).join(' ');
export const talkText = (g, who, lines, person) => lines.map(x => `${x.me ? (person === 'third' ? speaker(heroNow(g).name) : person === 'first' ? 'I' : 'You') : speaker(who)}: ${quote(x.text)}`).join('\n\n');
