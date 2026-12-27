// How hard the story hits. Gentle: you can't die and setbacks are short. Fair: as the storyteller sees fit. Harsh: a failure
// can leave something that lasts, an injury, a debt, a grudge or a loss. The program keeps that list, not the storyteller,
// so a broken wrist isn't forgotten two turns later and nothing is healed without a reason.
import { nz } from './util.js';
import { rollsOn } from './rules.js';

export const STAKES = { gentle: 'Gentle', fair: 'Fair', harsh: 'Harsh' }, COST_KINDS = ['injury', 'debt', 'grudge', 'loss'], MOST_COSTS = 8;
export const stakesOf = st => (Object.hasOwn(STAKES, st.stakes) ? st.stakes : 'fair');
export const costsOf = st => st.costs || [];
const end = t => nz(t).replace(/[.;\s]+$/, '');

// In every prompt that has the character sheet.
export function costsText(st) {
  const c = costsOf(st); if (!c.length) return '';
  return `\nLasting costs the player character carries (all still true; let them make things harder where they matter): ${c.map((x, i) => `(${i + 1}) ${x.kind}: ${end(x.text)}${x.clears ? `, until ${end(x.clears)}` : ''}`).join('; ')}`;
}
const bad = ev => ['failure', 'fumble'].includes(ev?.outcome);
export const mayCost = (g, ev) => stakesOf(g.st) === 'harsh' && costsOf(g.st).length < MOST_COSTS && (bad(ev) || (!rollsOn(g) && ev?.outcome === 'free'));
// For the storyteller, after the resolution of the action.
export function stakesLine(g, ev) {
  const s = stakesOf(g.st);
  if (s === 'gentle') return 'Stakes are gentle: the player character cannot die, be maimed or lose anything for good. A setback is short and leaves a way forward.\n\n';
  if (s !== 'harsh') return '';
  return bad(ev) && mayCost(g, ev) ? 'Stakes are harsh: this failure leaves something that lasts beyond the scene, in proportion to what was attempted: an injury, a debt, someone\'s grudge, or something lost. Show it plainly.\n\n'
    : 'Stakes are harsh: danger is real, nobody rescues the player character by luck, and what went wrong before still counts.\n\n';
}
// What a failure leaves, picked here from what the player tried: a small model told to leave "something lasting" leaves nothing.
const TALK = /\b(?:talk|ask|tell|say|persuade|convince|beg|plead|bargain|haggle|negotiate|lie|bluff|charm|flirt|flatter|threaten|intimidate|accuse|demand|borrow|bribe|apologi[sz]e|promise|order)\w*/i;
const BODY = /\b(?:leap|jump|climb|run|sprint|chase|flee|dodge|fight|attack|punch|kick|hit|strike|stab|slash|shoot|tackle|grab|wrestle|swim|dive|swing|push|pull|lift|break|smash|charge|block|duck|roll|balance)\w*/i;
const LEFT = {
  injury: 'The player character is injured in it. Write the moment it happens, name the part of the body and the wound, and let it still hurt at the end.',
  grudge: 'The answer is no, and nobody gives in or helps later in the passage. Whoever the player character tried this on is insulted, says so out loud, sends them away, and will hold it against them from now on.',
  loss: 'It costs the player character something they had with them or could count on. Name it, and write the moment it is broken, taken or gone for good.',
};
export const harmOf = action => (TALK.test(action || '') ? 'grudge' : BODY.test(action || '') ? 'injury' : 'loss');
// Said at the very end of the prompt, where small models follow it best.
export const stakesEnd = (g, action, ev) => action && bad(ev) && mayCost(g, ev) ? ` This failure has a lasting price, and it must happen early in the passage. ${LEFT[harmOf(action)]}` : '';
/* ---------- the record keeper's part ---------- */
export const costAsk = (g, ev) => `${mayCost(g, ev) ? `,"cost":${bad(ev) ? '' : 'null or '}{"kind":"injury, debt, grudge or loss","text":"what this failure left the player character with that lasts beyond this scene, under 12 words","clears":"what would end it, under 10 words"}` : ''}${costsOf(g.st).length ? ',"costs_ended":[numbers of the lasting costs that this passage shows are healed, paid or settled, usually empty]' : ''}`;
export function costForm(g, ev) {
  const t = { type: 'string' }, cost = { type: 'object', properties: { kind: { type: 'string', enum: COST_KINDS }, text: t, clears: t }, required: ['kind', 'text', 'clears'] }, n = costsOf(g.st).length;
  return { ...(mayCost(g, ev) ? { cost: { anyOf: [cost, { type: 'null' }] } } : {}), ...(n ? { costs_ended: { type: 'array', items: { type: 'integer', minimum: 1, maximum: n }, maxItems: n } } : {}) };
}
const same = (a, b) => { const w = t => new Set(end(t).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []), x = w(a), y = w(b); let n = 0; for (const k of x) if (y.has(k)) n++; return n >= 1 && n >= Math.min(x.size, y.size) * 0.6; };
export function applyCosts(g, j, n, ev, ch) {
  const st = g.st, had = costsOf(st), may = mayCost(g, ev);
  const over = new Set((Array.isArray(j.costs_ended) ? j.costs_ended : []).map(Number)), ended = had.filter((_, i) => over.has(i + 1));
  let list = had.filter(x => !ended.includes(x));
  const c = j.cost, text = typeof c?.text === 'string' ? end(c.text).slice(0, 120) : '';
  if (may && text && !/^(?:none|nothing|null|n\/a)$/i.test(text) && !list.some(x => same(x.text, text))) {
    const cost = { kind: COST_KINDS.includes(c.kind) ? c.kind : 'loss', text, clears: typeof c.clears === 'string' ? end(c.clears).slice(0, 100) : '', n };
    list = [...list, cost]; ch.costs = [cost];
  }
  if (ended.length) ch.costsEnded = ended;
  if (ch.costs || ended.length) st.costs = list;
}
// Gentle stories: a turn takes at most one health, and never the last.
export const gentleHealth = (st, change) => stakesOf(st) === 'gentle' && change < 0 ? Math.max(-1, 1 - st.health, change) : change;
