// What the story's people want. Up to six important characters each have a goal, a next step and something they refuse to
// do. Every few turns one of them takes that step, so the world moves without waiting for the player. The program picks who
// and when, because small models are unreliable at keeping such a schedule. Goals are secret unless Storyteller mode is on.
import { nz } from './util.js';
import { factsOf, heroNow } from './facts.js';
import { chaptersOf } from './chapters.js';

export const MOST = 6, EVERY = 3;
const GONE = /\b(?:is|now|lies|found|was|been|left for)\s+(?:dead|killed|murdered|executed|buried)\b|\b(?:died|deceased|a corpse)\b/i;
export const isGone = e => GONE.test([e.note, ...(e.facts || [])].join('. '));
export const goalsOn = st => st.agendaOff !== true;
export const goalOf = (st, name) => (goalsOn(st) && st.agenda?.[name]) || null;
const people = st => st.mem.ents.filter(e => e.type === 'character' && !isGone(e));

// Who matters enough to have a goal: seen in at least two turns, most often first. Those who have one keep it.
export function whoMatters(st) {
  const seen = new Map(); for (const ev of st.mem.events) for (const l of new Set(ev.links || [])) seen.set(l, (seen.get(l) || 0) + 1);
  const all = people(st), has = all.filter(e => st.agenda?.[e.name]);
  return [...has, ...all.filter(e => !st.agenda?.[e.name] && (seen.get(e.name) || 0) >= 2).sort((a, b) => seen.get(b.name) - seen.get(a.name) || (b.last || 0) - (a.last || 0))].slice(0, MOST);
}
// Whose goal to write next: someone whose step was just taken, then someone who has none.
export function nextToPlan(st) {
  if (!goalsOn(st)) return null;
  const who = whoMatters(st); return who.find(e => st.agenda?.[e.name]?.spent) || who.find(e => !st.agenda?.[e.name]) || null;
}
// Who takes a step this turn, if anyone does: the one who has waited longest, and on a tie the one seen last.
export function whoActs(st, n) {
  if (!goalsOn(st) || !st.agenda) return null;
  const past = Object.values(st.agenda).map(a => a.moved ?? -Infinity).filter(x => x < n); if (past.length && n - Math.max(...past) < EVERY) return null;
  const e = whoMatters(st).filter(x => { const a = st.agenda[x.name]; return a?.next && !a.spent; }).sort((a, b) => (st.agenda[a.name].moved ?? -1) - (st.agenda[b.name].moved ?? -1) || (b.last || 0) - (a.last || 0))[0];
  return e ? { name: e.name, ...st.agenda[e.name] } : null;
}
const end = t => /[.!?]$/.test(t) ? t : t + '.';
export const moveLine = m => m ? `Behind the scenes (never explain this to the player): ${m.name} wants this: ${end(m.want)} In this passage ${m.name} takes a step toward it: ${end(m.next)} Show only what the player character could notice. If ${m.name} is not there, that is a sign of it, such as a message, a rumor, a sound or something out of place. It doesn't undo the player's action or its resolution.\n\n` : '';
// Said again at the very end of the prompt: small models pass over it when it is only in the middle.
export const moveEnd = m => m ? ` Include one concrete sign of what ${m.name} is doing (${m.next.replace(/[.\s]+$/, '')}), something the player character sees, hears or finds, and don't explain it.` : '';
export const goalNote = (st, name) => { const a = goalOf(st, name); return a ? ` (secret: wants ${a.want.replace(/[.\s]+$/, '')}${a.never ? `; refuses to ${a.never.replace(/^(?:to|refuses? to|never|will never|would never)\s+/i, '').replace(/[.\s]+$/, '')}` : ''})` : ''; };

export const goalForm = { type: 'object', properties: { want: { type: 'string' }, next: { type: 'string' }, never: { type: 'string' } }, required: ['want', 'next', 'never'] };
export function goalPrompt(g, e) {
  const st = g.st, hero = heroNow(g).name, had = st.agenda?.[e.name], about = st.mem.events.filter(x => x.links?.includes(e.name)).slice(-6), others = people(st).filter(x => x !== e).slice(-12).map(x => x.name);
  return `You plan what a side character of an interactive story does on their own, away from the player character.

World: ${g.world.title}. ${String(g.world.instructions || '').slice(0, 1500)}
Story so far: ${chaptersOf(st).at(-1)?.text || st.summary || '(it has just begun)'}
The latest events: ${st.mem.events.slice(-5).map(x => x.text).join(' ')}
Player character: ${hero}
Other people: ${others.join(', ') || 'none'}

The character: ${e.name}. ${factsOf(e, g.world).join('. ')}. Now: ${e.note || 'unknown'}
What they did: ${about.map(x => x.text).join(' ') || 'little so far'}
${had ? `Their goal so far: ${had.want}\nThe step they just took: ${had.next}\n` : ''}
${had ? 'Keep the goal unless the story has settled it. Give the next step after the one just taken.' : `Decide what ${e.name} wants for their own reasons. It fits who they are and what happened, and it isn't simply to help or stop ${hero}.`} The next step is one small thing ${e.name} can do alone within a day, that ${hero} could notice. It must not kill anyone, end the story or decide what ${hero} does.

Reply with JSON only: {"want":"their goal, under 15 words","next":"the next step, starting with a verb, under 15 words","never":"one thing they refuse to do, starting with a verb, under 10 words"}`;
}
export function saveGoal(st, name, j) {
  const t = (x, n) => typeof x === 'string' ? nz(x).slice(0, n) : '', want = t(j?.want, 160), next = t(j?.next, 160), never = t(j?.never, 100);
  if (!want || !next) return false;
  const was = st.agenda?.[name]; st.agenda = { ...(st.agenda || {}), [name]: { want, next, never, ...(was?.moved != null ? { moved: was.moved } : {}) } };
  return true;
}
// A step that is told in this turn. The next one is thought up after the turn.
export function spend(st, name, n) { if (st.agenda?.[name]) st.agenda = { ...st.agenda, [name]: { ...st.agenda[name], moved: n, spent: true } }; }
// The goal goes along when a note gets another name or is merged into another.
export function moveGoal(st, from, to) { if (!st.agenda?.[from] || from === to) return; const { [from]: a, ...rest } = st.agenda; st.agenda = { ...rest, [to]: rest[to] || a }; }
