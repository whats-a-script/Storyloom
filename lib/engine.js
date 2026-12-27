// The game rules: prompts, skill checks, applying the storyteller's changes,
// and choosing which memory notes to page into each turn.
import { LABELS, TYPES, cleanName, escRe, clone } from './util.js';
import { NARRATORS, normNarrator, LENGTHS } from './worlds.js';
import { withoutRepeats } from './repeat.js';
import { clip } from './fit.js';
import { factsOf, addFacts, cleanFacts, findNote, shortNames, namedIn, heroLines, withHero, newName, changeHero, dropMadeUpName, newHeroName, replaces } from './facts.js';
import { chaptersOf, openChapter, pickEvents, pickChapters, toldBefore } from './chapters.js';
import { stakesOf, stakesLine, stakesEnd, costsText, costAsk, applyCosts, gentleHealth } from './stakes.js';
import { goalNote, moveLine, moveEnd } from './goals.js';
import { carried, sameItem, mentions, isPlayer, lasting, aboutHero, betterName, givenAway, toldAbout, onlyUsed, ofThem, doneForGood, spokenOf } from './records.js';
import { skillsOf, statsOf, modOf, dcOf, sign, trackedText, loreFor, situations, runTriggers, applyTracked, initTracked, rollsOn, healthOn, trackedOn } from './rules.js';

export const OUT = { critical: 'Critical success', success: 'Success', partial: 'Partial success', failure: 'Failure', trivial: 'No roll needed', impossible: 'Not possible', free: 'No roll (Story mode)', fumble: 'Critical failure' };
const GUIDE = {
  trivial: 'It simply happens. Move the story forward.',
  impossible: 'It cannot happen. Show why within the story, keep it brief, make no progress, and hint at something that could work instead.',
  critical: 'A natural top roll: the action works brilliantly, with an extra benefit or an opening the player did not expect. Move the story forward.',
  success: 'The action works as intended. Move the story forward.',
  partial: 'The action mostly works, but with a real cost, complication or new danger.',
  failure: 'The action fails and the situation changes for the worse. The story still moves on.',
  fumble: 'A natural 1: the action goes badly wrong, with a real setback, but the story still moves on. Keep it proportionate to what was attempted.',
  free: 'This story has no dice rolls. Decide what happens from the action, who the character is and the situation: keep it believable and interesting, let some attempts go wrong or cost something, and move the story forward.'
};

export const outLine = ev => !ev ? '' : ev.verdict === 'free' ? 'No roll: the storyteller decides (this story is in Story mode, with no dice)' : ev.verdict === 'trivial' ? 'Automatic success, no risk' : ev.verdict === 'impossible' ? `Impossible (${ev.reason})` : ev.dc ? `${ev.skill} check: d${ev.die} rolled ${ev.roll}, ${sign(ev.mod)} skill${ev.bonus ? `, ${sign(ev.bonus)} ${ev.bonusWhy || 'situation'}` : ''}, total ${ev.total} against ${ev.dc}: ${OUT[ev.outcome]}` : `${ev.skill} check at difficulty ${ev.diff}: ${OUT[ev.outcome]}`;
const worldText = (w, st) => `World: ${w.title} (${w.genre})\nSetting${st?.turn > 0 ? ' as the story began (what changed since is in the character, the notes and the turns below, which are newer and win)' : ''}: ${w.background}\nStoryteller rules: ${w.instructions}\nAuthor style: ${w.style}\n${st?.noObj ? 'There is no set objective and no win condition: this is free play, so follow the player\'s lead and the story\'s own threads.' : st?.goals?.on ? 'This story keeps going: reaching the objective is a milestone, and a new goal follows.' : `Victory condition: ${w.victory}`}\nDefeat condition: ${w.defeat}`;
const sheetText = g => { const c = g.char, s = g.st; return `Player character${c.changed ? ' as they are now' : ''}: ${c.name}${c.pronouns ? ` (${c.pronouns})` : ''}. ${c.desc}${Object.keys(skillsOf(g)).length ? `\nSkills: ${Object.entries(skillsOf(g)).map(([k, v]) => `${k} ${v}/5 (${LABELS[v]}${rollsOn(g) ? `, ${sign(modOf(v))} to rolls` : ''})`).join(', ')}` : ''}${healthOn(g) ? `\nHealth: ${s.health}/10` : ''}\nInventory: ${s.inv.join(', ') || 'nothing'}${costsText(s)}\nCurrent location: ${s.location || 'unknown'}${s.noObj ? '' : `\n${s.hideObj && !s.ended ? 'Secret objective (the player does not know it yet: never state it outright; let them discover it through clues, people and events)' : 'Objective'}: ${s.objective}`}`; };

// A note as the AI reads it: what is always true about it, then where things stand now.
const noteText = (e, world, max) => { let f = factsOf(e, world); if (max && f.length > max) f = [...f.slice(0, 2), ...f.slice(2 - max)]; return f.length ? `ALWAYS TRUE: ${f.map(x => x.replace(/[.;\s]+$/, '')).join('; ')}.${e.note && !f.includes(e.note) ? ` NOW: ${e.note}` : ''}` : e.note; };

// Paging: the whole memory lives in the vault and in RAM, but each turn only
// the notes that matter right now go to the AI. Notes named in the action or
// the last few turns score highest, then recently seen ones, then their links.
export function memoryContext(g, turns, action, cfg) {
  const s = g.st, m = s.mem, cut = cfg.cut || {}, focusN = Math.min(cfg.notesInFocus || 12, cut.focus ?? Infinity);
  const recent = (turns.slice(-3).map(t => `${t.action || ''} ${t.text}`).join(' ') + ' ' + (action || '')).toLowerCase();
  const act = String(action || '').toLowerCase(), short = shortNames(m.ents, g.char.name);
  const scored = m.ents.map(e => {
    let sc = 0;
    sc += 5 * namedIn(act, e, short) + 2.5 * namedIn(recent, e, short);
    sc += Math.max(0, 4 - (s.turn - (e.last || 0)));
    return [e, sc];
  }).sort((a, b) => b[1] - a[1]);
  const focus = scored.slice(0, focusN).map(x => x[0]);
  const names = new Set(focus.map(e => e.name.toLowerCase()));
  for (const e of [...focus]) for (const l of e.links || []) {
    if (focus.length >= focusN + 4) break;
    const x = m.ents.find(z => z.name.toLowerCase() === l.toLowerCase());
    if (x && !names.has(x.name.toLowerCase())) { focus.push(x); names.add(x.name.toLowerCase()); }
  }
  // The names that matter most this turn come first, so a shorter list keeps those.
  const others = (cut.names == null ? m.ents : scored.map(x => x[0])).filter(e => !names.has(e.name.toLowerCase())).slice(0, cut.names).map(e => e.name);
  // Earlier events and chapters, chosen for this scene. The last turns are sent word for word, so their events aren't needed.
  const word = new Set(turns.filter(t => t.n > s.sumThrough).slice(-Math.min(cfg.recentTurnsWordForWord || 6, cut.recent ?? Infinity)).map(t => t.n));
  const now = { turn: s.turn, action, near: cfg.near, named: scored.filter(x => namedIn(act, x[0], short)).map(x => x[0].name), names: scored.filter(x => namedIn(recent, x[0], short)).map(x => x[0].name) };
  const keys = pickEvents(m.events.filter(e => !word.has(e.n)), now, Math.min(cfg.keyEventsInPrompt || 20, cut.keys ?? Infinity));
  const open = openChapter(s), told = pickChapters(s, now, cut.chapters ?? 2), size = cut.chapter;
  return `In-game time: ${s.time || 'unknown'}
${open && !s.summary ? '' : `Story so far: ${clip(s.summary, cut.summary) || '(nothing summarized yet)'}\n`}${told.map(c => `Earlier, turns ${c.from} to ${c.to}: ${clip(c.text, size)}\n`).join('')}${open ? `${s.summary ? `Since then, turns ${open.from} to ${open.to}` : 'Story so far'}: ${clip(open.text, cut.summary)}\n` : ''}Earlier events that matter now (permanent record):
${keys.map(e => `- Turn ${e.n}${e.time ? ' (' + e.time + ')' : ''}: ${e.text}`).join('\n') || '- none yet'}
${trackedText(g) ? trackedText(g) + '\n' : ''}${(() => { const l = loreFor(g, `${recent} ${s.location || ''} ${s.objective || ''}`); return l.length ? `World lore that applies right now:\n${l.map(x => `- ${x.name}: ${clip(x.text, cut.lore)}`).join('\n')}\n` : ''; })()}Notes in focus (people, places, items, factions):
${focus.map(e => `- ${e.name} [${e.type}]: ${noteText(e, g.world, cut.facts)}${cfg.goals === false ? '' : goalNote(s, e.name)}${e.extra ? ' ' + e.extra.replace(/\s+/g, ' ').slice(0, cut.extra ?? 500) : ''}`).join('\n') || '- none yet'}${others.length ? `\nAlso known, not in focus: ${others.join(', ')}` : ''}`;
}

// A picture description the player wrote for the story: true from that turn on. The latest turn's one steers the next passage.
const sceneSet = t => t?.picSteer && t.picOwn ? t.picOwn : '';
export const steerOf = turns => sceneSet(turns.at(-1));
const steerLine = d => d ? `The player described how the scene looks right now, at the start of this passage: "${d}". Every detail in it is true, even where the last passage said something else. Build this passage on it: show its people, place, light and objects in your own words, and let what is in it change what happens next and how people act. Don't list it or copy its sentences, and don't mention a picture.` : '';
const recentText = (g, turns, n, cut = {}) => withoutRepeats(turns.filter(t => t.n > g.st.sumThrough).slice(-n), askedText(g)).map(t => `${t.direct ? `PLAYER DIRECTION: ${clip(t.direct, cut.direct)}\n` : ''}${t.action ? `PLAYER ACTION: ${t.action}\nRESOLUTION: ${outLine(t.ev)}\n` : ''}STORY: ${clip(t.text, cut.turn, true)}${sceneSet(t) ? `\nHOW THE SCENE LOOKED THEN (true): ${sceneSet(t)}` : ''}`).join('\n\n');
// The turns that are too old to send word for word but aren't in the summary yet get a line each, so nothing falls between the two.
const skippedText = (g, turns, n) => {
  const gone = new Set(turns.filter(t => t.n > g.st.sumThrough).slice(0, -n).map(t => t.n));
  const lines = g.st.mem.events.filter(e => gone.has(e.n)).slice(-8).map(e => `- Turn ${e.n}: ${clip(e.text, 200)}`);
  return lines.length ? `Just before that, in short:\n${lines.join('\n')}\n\n` : '';
};
// Player directions: out-of-character steering. Standing ones last until removed.
export const notesText = g => String(g.st.notes?.ai || '').trim() ? `Storyteller notes from the player (follow these):\n${String(g.st.notes.ai).trim().slice(0, 4000)}` : '';
export const plotText = (g, cut = {}) => (g.st.plot || []).length ? `Standing directions from the player (out of character; keep honoring all of these until they are removed):\n${g.st.plot.map(p => '- ' + clip(p.text, cut.plot)).join('\n')}` : '';
// Whether a cut shortens a standing direction, so the player can be told.
export const cutsPlot = (g, cut) => cut?.plot != null && (g.st.plot || []).some(p => p.text.length > cut.plot);
const dirLine = d => d ? `Player's direction for this turn (out of character, not something the character does): "${d}". Make every part of it happen in this passage, as something the player sees or hears, without a roll, unless it breaks the world rules above. Once it has happened it stays true: nothing later in the passage may undo or contradict it.` : '';

export function judgePrompt(g, turns, action, cfg, direct) {
  const story = g; g = withHero(g);
  const names = Object.keys(skillsOf(g)), focus = [action, direct, steerOf(turns)].filter(Boolean).join(' '), cut = cfg.cut || {};
  direct = clip(direct, cut.direct);
  return newName(story, `You are the rules judge for an interactive story game. Decide how the player's next action is resolved. Do not write any story.

${worldText(g.world, g.st)}

${sheetText(g)}

${memoryContext(g, turns, focus, cfg)}

Most recent story:
${turns.slice(-Math.min(2, cut.recent ?? 2)).map(t => clip(t.text, cut.turn, true)).join('\n\n')}

${notesText(g)}
${plotText(g, cut)}
${direct ? `The player also directed that this happens, which is true in the story: "${direct}"` : ''}${steerOf(turns) ? `\nHow the scene looks right now, which is true in the story: "${steerOf(turns)}"` : ''}

Player's action: "${action}"

Choose one verdict:
- "impossible": cannot happen for this character right now (physically or logically impossible, needs an item or ability they don't have, or contradicts what is established).
- "trivial": ordinary actions with no real risk or opposition, such as moving somewhere safe, talking, looking around or simple tasks. Many actions are trivial.
- "check": the outcome is uncertain and failure would be interesting.
For "check", pick the one best-fitting skill from: ${names.join(', ')}; a difficulty from 1 (easy) to 5 (extreme); and a situational bonus from -3 to 3 for anything that clearly helps or hinders right now (a fitting item, an ally, high ground, injury, darkness, being rushed), usually 0.

Reply with JSON only: {"verdict":"trivial|impossible|check","skill":"<skill name or empty>","difficulty":<1-5, or 0>,"bonus":<-3 to 3>,"bonus_reason":"<under 6 words, or empty>","reason":"<under 12 words>"}`);
}

const failed = ev => ['failure', 'fumble', 'impossible'].includes(ev?.outcome);
// The die is rolled here, in code, so the AI can't fudge it: d24 (or d20) + skill modifier + situational bonus
// against a target number, as in D&D: meet it or beat it to succeed. The top number always succeeds brilliantly
// and a 1 always goes badly wrong.
export function resolve(g, v, rand = Math.random) {
  v = v || {}; const names = Object.keys(skillsOf(g)).length ? Object.keys(skillsOf(g)) : Object.keys(g.char.skills);
  let verdict = String(v.verdict || '').toLowerCase(); if (!['trivial', 'impossible', 'check'].includes(verdict)) verdict = 'check';
  const ev = { verdict, reason: String(v.reason || '').slice(0, 120) };
  if (verdict === 'check') {
    const want = String(v.skill || '').toLowerCase();
    const sk = names.find(n => n.toLowerCase() === want) || names.find(n => want.includes(n.toLowerCase())) || names[0];
    ev.skill = sk; ev.level = skillsOf(g)[sk] ?? 0; ev.diff = Math.max(1, Math.min(5, Math.round(+v.difficulty || 3)));
    ev.die = statsOf(g).die; ev.mod = modOf(ev.level); ev.dc = dcOf(ev.diff, ev.die);
    ev.bonus = Math.max(-3, Math.min(3, Math.round(+v.bonus || 0))); if (ev.bonus) ev.bonusWhy = String(v.bonus_reason || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    ev.roll = 1 + Math.floor(rand() * ev.die);
    ev.total = ev.roll + ev.mod + ev.bonus; ev.margin = ev.total - ev.dc;
    ev.outcome = ev.roll === ev.die ? 'critical' : ev.roll === 1 ? 'fumble' : ev.margin >= 0 ? 'success' : 'failure';
  } else ev.outcome = verdict;
  return ev;
}

// The narrator setting for this story: a voice preset, 2nd or 3rd person, and an optional note.
export function voiceText(g) {
  const n = normNarrator(g.st.narrator, g.world);
  const base = n.style === 'world' ? `Narrator voice: the author style above (${g.world.style})` : `Narrator voice (use this instead of the author style): ${NARRATORS[n.style].line}`;
  return n.custom ? `${base}\nPlayer's note on the narrator, follow it unless it breaks the rules above: ${n.custom}` : base;
}
const personText = g => { const p = normNarrator(g.st.narrator, g.world).person;
  return p === 'third' ? `in third person, calling the hero "${g.char.name}" (never "you")` : p === 'first' ? `in first person, as ${g.char.name} telling it (the hero is "I", never "you")` : 'in second person (the hero is "you")'; };
const tenseText = g => g.world.tense === 'past' ? 'past tense, matching the story so far' : 'present tense';

// The passage length the player chose (In-depth unless they picked another).
export const lengthOf = g => LENGTHS[normNarrator(g.st.narrator, g.world).length];
export const storyTokens = (g, cfg) => Math.max(lengthOf(g).tokens, cfg?.storyMaxTokens || 0);
// The largest number of words the player asked for. What the player directs has to happen, so such a passage isn't stopped early.
const longest = g => +lengthOf(g).words.split(' to ')[1];
// Room kept free for the passage when the prompt is measured: two tokens for each word of the longest it's asked to be.
export const storyRoom = (g, cfg) => Math.min(storyTokens(g, cfg), 2 * longest(g));

// For taking repeats out of a new passage (lib/repeat.js): the summary and last turns to compare it with, everything the player
// and the world asked for (a motto written there may come back every turn), and how many words have to be left when
// a looping passage is stopped. Asked to read the letter again, the storyteller may repeat what it wrote before.
const askedText = g => [g.world.instructions, g.world.style, normNarrator(g.st.narrator, g.world).custom, notesText(g), plotText(g), g.st.guide].filter(Boolean).join('\n');
export function repeatRules(g, turns, action, direct) {
  const now = [action, direct].filter(Boolean).join('\n');
  return { earlier: /\b(again|repeat|re-?read|recite)\b/i.test(now) ? [] : [toldBefore(g.st), ...turns.slice(-6).map(t => t.text)], asked: `${askedText(g)}\n${now}`, least: Math.round(parseInt(lengthOf(g).words) * 0.6), most: direct ? 0 : longest(g) };
}

export function narratePrompt(g, turns, action, ev, cfg, direct) {
  const story = g; g = withHero(g);
  const scene = steerOf(turns), focus = [action, direct, scene].filter(Boolean).join(' '), cut = cfg.cut || {};
  const recentN = Math.min(cfg.recentTurnsWordForWord || 6, lengthOf(g).recent, cut.recent ?? Infinity);
  return newName(story, `You are the storyteller of an interactive story game. Write the next passage.

${worldText(g.world, g.st)}

${sheetText(g)}

${memoryContext(g, turns, focus, cfg)}

Your private plan from last turn: ${g.st.secret || '(none yet)'}

${notesText(g)}
${plotText(g, cut)}

${skippedText(g, turns, recentN)}Recent turns, word for word:
${recentText(g, turns, recentN, cut) || '(none, this is the opening)'}

${action ? `Player's action: "${action}"\nResolution, decided by the game (you must follow it): ${outLine(ev)}. ${GUIDE[ev.outcome]}${direct ? '\n' + dirLine(direct) : ''}` : direct ? `${dirLine(direct)}\nThe player character takes no new action this turn beyond reacting naturally.` : `Opening scene: ${g.world.firstAction}`}

${scene ? steerLine(scene) + '\n\n' : ''}${moveLine(cfg.move)}${action ? stakesLine(g, ev) : ''}${g.st.guide ? `Guidance from the world's rules for this passage (work it in naturally): ${g.st.guide}\n\n` : ''}${g.char.changed ? `The hero now, which wins over anything different above: ${g.char.name}${g.char.pronouns ? `, ${g.char.pronouns}` : ''}. ${g.char.desc}\n\n` : ''}${voiceText(g)}

Write ${lengthOf(g).words} words of narration ${personText(g)}, ${tenseText(g)}, in the narrator voice above.${normNarrator(g.st.narrator, g.world).length === 'short' ? '' : ' Go into depth: what the scene looks, sounds and feels like; what the other characters do, say and want, with dialogue where it fits; and the immediate consequences of the action. Let the moment breathe rather than rushing ahead.'} Follow the resolution exactly.${failed(ev) && action ? ` The player's attempt fails: by the end of this passage it has not worked, neither by luck nor on a second try, and nobody treats it as done.` : ''} Never mention dice, numbers, skills or game mechanics. Never decide what the player does or says beyond the action given. Keep continuity with the notes above: what they call ALWAYS TRUE stays exactly so (names, looks, family, jobs, promises, who owns or did what), and nobody knows, has or remembers anything the story hasn't given them. If a detail isn't in the notes or the turns above, leave it open rather than state one that may be wrong. Every paragraph brings something new: an event, a detail, a line of dialogue, a choice. Never reuse a sentence, thought or ending from this passage or the recent turns, and never sum up what the hero feels, knows or is determined to do (no "the real battle was just beginning"). When there is nothing new to add, stop, even if the passage is short. End on something concrete that has just happened and invites the player's next move.${moveEnd(cfg.move)}${stakesEnd(g, action, ev)}${direct ? ` Most important: the player's direction ("${direct.length > 600 ? direct.slice(0, 600) + '...' : direct}") must fully happen in this passage and still be true at the end of it.${action ? ` Show the player's action too${['failure', 'fumble', 'impossible'].includes(ev?.outcome) ? ', and it must still fail: the direction does not change that' : ''}.` : ''}` : ''} Reply with plain paragraphs only: no headings, no markdown, no notes to me.`);
}

// What the people in this passage look like, so the scene picture can show them as the story describes them.
// The hero's look is the one set in Describe the picture, or else the character's description.
function picLooks(g, text) {
  const low = String(text || '').toLowerCase(), hero = g.st.look || g.char.desc || '';
  const others = (g.st.mem.ents || []).filter(e => (e.type || 'character') === 'character' && e.note && e.name.toLowerCase() !== String(g.char.name).toLowerCase() && low.includes(e.name.toLowerCase().split(' ')[0])).slice(0, 4);
  return `How people look, for the "picture" field:\n- ${g.char.name} (the hero${g.char.pronouns ? `, ${g.char.pronouns}` : ''}): ${hero.slice(0, 300)}${others.map(e => `\n- ${e.name}: ${[...factsOf(e, g.world), e.note].join('; ').slice(0, 240)}`).join('')}\n`;
}
// The notes on who and what is in a passage, named ones first.
export function notedIn(g, text) {
  const ents = g.st.mem.ents, short = shortNames(ents, withHero(g).char.name);
  return ents.map(e => [e, namedIn(text, e, short)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || (b[0].last || 0) - (a[0].last || 0)).slice(0, 8).map(x => x[0]);
}
// How many facts statePrompt gives a number.
export const factCount = (g, text) => heroLines(g).length + notedIn(g, text).reduce((a, e) => a + factsOf(e, g.world).length, 0);
export function statePrompt(g, action, ev, text, direct, scene = '', cut = {}) {
  const story = g; g = withHero(g);
  // A shorter list keeps the names in this passage, then the ones seen last.
  const low = text.toLowerCase(), here = e => low.includes(e.name.toLowerCase()) ? 1 : 0, ents = g.st.mem.ents;
  const known = (cut.names == null ? ents : [...ents].sort((a, b) => here(b) - here(a) || (b.last || 0) - (a.last || 0)).slice(0, Math.max(cut.names, 20))).map(e => e.name).join(', ') || 'none';
  const here0 = notedIn(g, text);
  // Every fact gets a number, the hero's first, so the record keeper can say which ones the passage changed.
  let num = 0; const numbered = list => list.map(f => `[${++num}] ${f.replace(/[.;\s]+$/, '')}`).join('; '), heroText = numbered(heroLines(g));
  direct = clip(direct, cut.direct);
  return newName(story, `You keep the records for an interactive story game. Read the new passage and report what changed.

World rules to follow when recording: ${g.world.instructions}
Player character: ${g.char.name}${g.char.pronouns ? ` (${g.char.pronouns})` : ''}. True so far: ${heroText || 'nothing noted'}
${picLooks(g, text)}Inventory before: ${g.st.inv.join(', ') || 'nothing'}
${healthOn(g) ? `Health before: ${g.st.health}/10\n` : ''}${costsText(g.st) ? costsText(g.st).trim() + '\n' : ''}Location before: ${g.st.location || 'unknown'}
In-game time before: ${g.st.time || 'unknown'}
${g.st.noObj ? 'Objective: none (free play). Leave "objective" as null.' : `${g.st.hideObj ? 'Secret objective (hidden from the player)' : 'Objective'}: ${g.st.objective}`}
${g.st.noObj ? 'There is no win condition.' : g.st.goals?.on ? `This story keeps going: reaching the objective is a milestone, not the end.${g.st.goals.done.length ? `\nGoals already reached: ${g.st.goals.done.slice(-6).map(d => d.objective).join(' | ')}` : ''}${g.st.secret ? `\nYour private plan so far: ${g.st.secret}` : ''}` : `Victory condition: ${g.world.victory}`}
Defeat condition: ${g.world.defeat}
Notes that already exist: ${known}${here0.length ? `\nWhat the notes say so far about who and what is in this passage:\n${here0.map(e => `- ${e.name} [${e.type}]: ${numbered(factsOf(e, g.world))}${e.note ? `. NOW: ${e.note}` : ''}`).join('\n')}` : ''}${trackedText(g, true) ? '\n' + trackedText(g, true) : ''}${situations(g).length ? `\nSituations to check (report which are clearly true by the end of the new passage):\n${situations(g).map((x, i) => `${i + 1}. ${x.text}`).join('\n')}` : ''}
${direct ? `Player's direction (out of character, it happened): "${direct}"\n` : ''}${scene ? `How the scene looked as this passage began, set by the player and true (use it for people's and places' notes): "${scene}"\n` : ''}${action ? `Player's action: "${action}" (${outLine(ev)})` : direct ? 'The player only directed the story this turn.' : 'This is the opening scene.'}

New passage:
${text}

Reply with JSON only, in this shape:
{"inventory_add":[items the character gained],"inventory_remove":[exact names from the inventory that were used up, lost or given away],${healthOn(g) ? '"health_change":<integer from -3 to 3, 0 if unchanged>,' : ''}"log":"one sentence for the event log recording what happened, using the names of people and places","hero_facts":["what this passage newly makes true of ${g.char.name} for longer than this scene: a changed body, looks, name, health, pregnancy, family, job, oath or lasting injury. Usually an empty list"],"hero_name":null,"not_true_now":[numbers of the facts above that this passage ended or changed for good, usually empty],"importance":<1 to 5: how much this will matter later. 1 nothing much happens, 2 a small step, 3 something is learned, gained or lost, 4 a promise, betrayal, death, secret or turning point, 5 it changes the whole story>,"time":"in-game time now, such as Night 1, near midnight","entities":[{"name":"...","type":"character, place, item or faction","facts":["what this passage newly shows about them that stays true: who they are, looks, age, family, job, oaths, lasting injuries, what they own. Short, one fact each, or an empty list"],"note":"where things stand with them now, under 25 words","links":["names of related people, places, items or factions"]}],"location":"short current place name","objective":null,"secret":"your private plan for upcoming twists and hidden truths, under 60 words","suggestions":["exactly 3 short next actions, each under 8 words"],"picture":"what an illustration of this moment would show, under 60 words: the place, the light, each person in view described by their looks from the list above (no names), the action, key objects","backdrop":"one word for the live background behind this moment: rain, storm, snow, stars, city, embers, fog or plain","mood":"one word: calm, warm, tense, danger, mystery, sad or joyful",${g.st.goals?.on ? '"goal_done":false,' : ''}"ended":null${trackedOn(g).some(t => !t.locked) ? ',"tracked":{"<name>":"new value, only for tracked values that changed"}' : ''}${situations(g).length ? ',"situations":[numbers of the situations above that are clearly true]' : ''}${costAsk(g, ev)}}
Rules: "entities" lists up to 4 things newly introduced or changed in this passage, never the player character. Use the exact name from the notes for anyone who has one. "facts" holds only what the passage states, never a guess, a mood or something that happens in the moment, and never repeats a fact already in the notes. When something changes for good, put the number of the old fact in "not_true_now" and the new fact in "facts" (or "hero_facts" for ${g.char.name}). If the passage only describes a fact wrongly, without a change happening, the fact stays. Set "hero_name" only when ${g.char.name} takes a new name for good in this passage. Never make up a name. ${g.st.goals?.on ? `Set "goal_done" to true only when the current objective is clearly achieved in this passage; then set "objective" to the next goal: one sentence that grows out of the story's open threads (an unresolved conflict, a promise, a threat, someone's want), so the story keeps going. Otherwise set "objective" to a new string only if the goal changed. Set "ended" to "defeat" only when the defeat condition is clearly met; never set it to "victory".` : 'Set "objective" to a new string only if the goal changed. Set "ended" to "victory" or "defeat" only when that condition is clearly met.'}`);
}

export function summaryPrompt(g, fold) {
  const story = g; g = withHero(g);
  return newName(story, `Update the running summary of one chapter of an interactive story so a storyteller can continue it consistently.

${worldText(g.world, g.st)}
Player character as they are now: ${g.char.name}${g.char.pronouns ? ` (${g.char.pronouns})` : ''}. ${g.char.desc}

${chaptersOf(g.st).length && g.st.summary ? `What happened before this chapter (already written down, so leave it out): ${clip(g.st.summary, 1500)}\n` : ''}Current summary of this chapter: ${openChapter(g.st)?.text || '(none yet)'}
Storyteller's private notes: ${g.st.secret || '(none)'}

Turns to fold in:
${withoutRepeats(fold, askedText(g)).map(t => `${t.direct ? 'PLAYER DIRECTION (it happened): ' + t.direct.slice(0, 1000) + '\n' : ''}${t.action ? 'PLAYER: ' + t.action + '\n' : ''}STORY: ${clip(t.text, fold.length === 1 ? 8000 : null, true)}${sceneSet(t) ? '\nHOW THE SCENE LOOKED (true): ' + sceneSet(t) : ''}`).join('\n\n')}

Write the new summary of this chapter in under 180 words, past tense, third person, naming ${g.char.name}. Keep names, places, promises, debts, important items, open questions and threats. Drop moment-to-moment detail. Only state facts from the text above: what happened, who did it, and what is true now. Leave out feelings, mood, resolve and hints of what is to come. Keep changes that last, and say what is true now rather than what was. Reply with the summary only.`);
}

// A finished chapter folded into the summary of the whole story.
export function wholePrompt(g, chapter) {
  const story = g; g = withHero(g);
  return newName(story, `Two summaries of the same interactive story follow, the older part first. Join them into one summary of the whole story, so a storyteller can continue it consistently.

The story before: ${g.st.summary}

What happened next (turns ${chapter.from} to ${chapter.to}): ${chapter.text}

Write one summary of the whole story in under 220 words, past tense, third person, naming ${g.char.name}. Keep how it began, the turning points, who the important people are to ${g.char.name}, promises, debts, open questions and threats. When the two disagree, the later one is true now. Leave out small steps. Only state facts from the text above. Reply with the summary only.`);
}
export function worldPrompt(idea) {
  return `Design an original world for an interactive text adventure game from this idea: "${idea}".
Make it playable: a clear objective, a vivid situation that starts with pressure, and three distinct player characters.
Reply with JSON only:
{"title":"2-4 words","genre":"short genre","tagline":"one hooky sentence","background":"80-120 words setting the scene in second person","firstAction":"instruction to the storyteller for the opening scene","objective":"one sentence","victory":"one sentence","defeat":"one sentence","instructions":"2-3 sentences of rules for the storyteller","style":"one sentence describing the prose style","skills":["4 skill names, one or two words each"],"chars":[{"name":"","desc":"one or two sentences","skills":{"<each skill>":0-5},"items":["3 starting items"]}],"look":{"sky":["#hex top","#hex horizon"],"land":["#hex far","#hex middle","#hex near"],"glow":"#hex for the sun, moon or main light","acc":"#hex accent colour","kind":"one of sea, city, forest, space, mountains, desert"}}
Each character's skill points must add up to 9, with no skill above 5. Exactly 3 characters.`;
}

// Apply the record keeper's report. Code owns the numbers: health is clamped,
// items must exist to be removed, and health 0 ends the game.
export function applyState(g, j, n, text, ev, said = '') {
  const st = g.st, m = st.mem;
  const ch = { add: [], rem: [], hp: 0, ents: [], key: null, objective: null };
  if (!j || typeof j !== 'object') j = {};
  j = dropMadeUpName(g, j, text, said);
  const prevObj = st.objective;
  st.guide = '';   // guidance from a trigger is used for one passage
  const strs = a => Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 90)) : [];
  for (const r of strs(j.inventory_remove)) { const k = carried(st.inv, r); if (k >= 0 && spokenOf(st.inv[k], `${text}\n${said}`) && !onlyUsed(st.inv[k], `${text}\n${said}`) && !(failed(ev) && givenAway([st.inv[k]], said, text).length)) { ch.rem.push(st.inv[k]); st.inv.splice(k, 1); } }
  // What the player gives away is gone, also when the report forgets it.
  const gave = failed(ev) ? [] : givenAway(st.inv, said, text).map(x => ({ item: x.item, to: m.ents.find(e => (!e.type || e.type === 'character') && namedIn(x.rest, e, shortNames(m.ents, withHero(g).char.name))) }));
  for (const { item } of gave) { st.inv.splice(st.inv.indexOf(item), 1); ch.rem.push(item); }
  // Nothing is gained that neither the passage nor the player speaks of, that is carried already, or that was lost just now.
  const told = `${text}\n${said}`;
  for (const a of strs(j.inventory_add).slice(0, 5)) if (sameItem(st.inv, a) < 0 && sameItem(ch.rem, a) < 0 && mentions(told, a) && (failed(ev) || !givenAway([a], said, text).length)) { st.inv.push(a); ch.add.push(a); }
  // Back in the hero's hands: whoever had it no longer does.
  for (const a of ch.add) for (const e of m.ents) if (Array.isArray(e.facts)) e.facts = e.facts.filter(f => !(f.startsWith('has the ') && f.endsWith(' gave away') && f.slice(8).toLowerCase().startsWith(a.toLowerCase() + ' that ')));
  if (healthOn(g)) { const hp = Math.max(-3, Math.min(3, Math.round(+j.health_change || 0))), old = st.health; st.health = Math.max(0, Math.min(10, st.health + gentleHealth(st, hp))); ch.hp = st.health - old; }
  if (typeof j.location === 'string' && j.location.trim()) st.location = j.location.trim().slice(0, 60);
  if (typeof j.time === 'string' && j.time.trim()) st.time = j.time.trim().slice(0, 60);
  if (st.noObj) { j.objective = null; if (j.ended === 'victory') j.ended = null; }
  if (typeof j.objective === 'string' && j.objective.trim() && j.objective.trim() !== st.objective) { st.objective = j.objective.trim().slice(0, 200); ch.objective = st.objective; }
  if (typeof j.secret === 'string') st.secret = j.secret.trim().slice(0, 600);
  // The facts as they were numbered for the record keeper (see statePrompt), before anything is changed.
  const newOne = newHeroName(g, j, said), hero = { name: newOne || withHero(g).char.name, type: 'character' }, isMe = (name, type) => [hero.name, withHero(g).char.name, g.char.name].some(x => x.toLowerCase() === name.toLowerCase()) || (type === 'character' && !findNote(m.ents, name, type) && [hero, { name: g.char.name, type }].some(x => findNote([x], name, type)));
  const lines = heroLines(g), count = lines.length, seen = notedIn(g, text), old = new Map(); let at = count;
  const gone = (Array.isArray(j.not_true_now) ? j.not_true_now : []).map(Number).filter(x => Number.isInteger(x) && x > 0).slice(0, 4);
  for (const e of seen) { const f = factsOf(e, g.world); old.set(e, f.filter((_, i) => gone.includes(at + i + 1))); at += f.length; }
  const heroFacts = cleanFacts(j.hero_facts).map(f => aboutHero(f, [hero.name, g.char.name])).filter(lasting), touched = [], crossed = [], learned = (name, l) => { if (l.length) (ch.facts = ch.facts || []).push(...l.map(text => ({ name, text }))); }, wasName = withHero(g).char.name;
  for (const e of Array.isArray(j.entities) ? j.entities.slice(0, 4) : []) {
    const name = cleanName(betterName(e?.name)); if (!name || isPlayer(name)) continue;
    const ty = String(e?.type || '').toLowerCase(), type = TYPES.includes(ty) ? ty : 'character';
    if (isMe(name, type)) { heroFacts.push(...cleanFacts(e?.facts).map(f => aboutHero(f, [hero.name, g.char.name])).filter(lasting)); continue; }
    const note = String(e?.note || '').trim().slice(0, 300), facts = cleanFacts(e?.facts).filter(ofThem);
    const links = strs(e?.links).map(cleanName).filter(x => x && x.toLowerCase() !== name.toLowerCase()).slice(0, 8);
    let x = findNote(m.ents, name, type);
    if (x) {
      // An old fact goes only when something new takes its place.
      const had = factsOf(x, g.world), cross = facts.length ? (old.get(x) || []).filter(f => facts.some(y => replaces(y, f, x.name))) : [];
      x.facts = addFacts(had.filter(f => !cross.includes(f)), facts); learned(x.name, x.facts.filter(f => !had.includes(f)));
      if (cross.length) crossed.push(...cross.map(f => ({ name: x.name, text: f }))); if (cross.length) (ch.gone = ch.gone || []).push(...cross.map(f => `${x.name}: ${f}`));
      if (note) x.note = note; x.links = [...new Set([...(x.links || []), ...links])].slice(0, 16); x.last = n; }
    else if (!mentions(told, name)) continue;
    else { x = { name, type, note, facts: facts.length ? addFacts([], facts) : cleanFacts([note]), links, extra: '', first: n, last: n }; m.ents.push(x); ch.ents.push(name); learned(name, x.facts); }
    touched.push(x.name);
  }
  for (const { item, to } of gave) if (to && m.ents.includes(to)) { const had = factsOf(to, g.world); to.facts = addFacts(had, [`has the ${item} that ${hero.name} gave away`]); learned(to.name, to.facts.filter(f => !had.includes(f))); }
  // What the player tells someone is kept with the hero, and with whoever heard it.
  for (const x of toldAbout(said)) {
    const to = m.ents.find(e => (!e.type || e.type === 'character') && namedIn(x.rest, e, shortNames(m.ents, hero.name)));
    heroFacts.push(`has told ${to?.name || 'someone'}: "${x.what}"`);
    if (to) { const had = factsOf(to, g.world); to.facts = addFacts(had, [`was told by ${hero.name}: "${x.what}"`]); learned(to.name, to.facts.filter(f => !had.includes(f))); }
  }
  heroFacts.push(...(failed(ev) ? [] : doneForGood(said)));
  const h = changeHero(g, { facts: heroFacts, gone: gone.filter(x => x <= count).map(x => x - 1), name: newOne }, said);
  if (h.add.length) ch.hero = h.add; if (h.gone.length) ch.gone = [...(ch.gone || []), ...h.gone]; if (h.name) ch.heroName = h.name;
  crossed.push(...h.gone.map(f => ({ name: '', text: f, at: lines.includes(f) ? lines.indexOf(f) : 99 }))); if (crossed.length) ch.crossed = crossed;
  // What it was before, so that a wrong change can be taken back.
  const was = { ...(h.was || {}), ...(h.name ? { name: wasName } : {}), ...(ch.objective ? { objective: prevObj } : {}) }; if (Object.keys(was).length) ch.was = was;
  if (m.ents.length > 300) m.ents = m.ents.slice(-300);
  // From v38 the record keeper weighs an event from 1 to 5. A 4 or 5 is a key event.
  const weight = Math.max(0, Math.min(5, Math.round(+j.importance || 0))); if (weight) j.key = weight >= 4;
  const log = typeof j.log === 'string' && j.log.trim() ? j.log.trim().slice(0, 300) : (String(text).match(/^[^.!?]*[.!?]/) || [String(text)])[0].trim().slice(0, 200);
  const mention = m.ents.filter(z => new RegExp('(^|[^\\w])' + escRe(z.name) + '(?![\\w])', 'i').test(log)).map(z => z.name);
  m.events.push({ n, at: Date.now(), time: st.time || '', text: log, links: [...new Set([...touched, ...mention])], key: j.key === true, ...(weight ? { weight } : {}) });
  if (j.key === true) ch.key = log;
  if (m.events.length > 2000) { const k = m.events.findIndex(e => !e.key); if (k >= 0) m.events.splice(k, 1); }
  applyCosts(g, j, n, ev, ch);
  if (stakesOf(st) === 'gentle' && j.ended === 'defeat') j.ended = null;
  const sg = strs(j.suggestions).map(x => x.slice(0, 60)).slice(0, 3); if (sg.length) st.sugg = sg;
  // Continuing goals: reaching the objective starts the next one instead of ending the story.
  if (st.goals?.on) {
    if (j.goal_done === true || j.ended === 'victory') {
      st.goals.done.push({ n, objective: prevObj });
      ch.goal = { done: prevObj, count: st.goals.done.length };
      if (st.objective !== prevObj) ch.goal.next = st.objective; else st.needGoal = true;
      ch.objective = null;
    }
    if (j.ended === 'victory') j.ended = null;
  }
  if (!st.endedKept && (j.ended === 'victory' || j.ended === 'defeat')) st.ended = j.ended;
  applyTracked(g, j.tracked, ch);
  const sits = situations(g), sl = Array.isArray(j.situations) ? j.situations : [];
  // Small models sometimes answer with a true or false for each situation instead of the numbers.
  const nums = sl.some(x => typeof x === 'boolean') ? sl.flatMap((x, i) => x === true ? [i + 1] : []) : sl.map(Number);
  runTriggers(g, n, ch, { trueSituations: sits.filter((_, i) => nums.includes(i + 1)).map(x => x.name), outcome: ev?.outcome });
  // A goal set by one of the world's triggers is the next goal, so the storyteller isn't asked to make one up.
  if (st.needGoal && st.objective !== prevObj) { delete st.needGoal; ch.goal.next = st.objective; ch.objective = null; }
  if (healthOn(g) && st.health <= 0 && !st.endedKept) st.ended = 'defeat';
  return ch;
}

export function newGameState(world, char) {
  const st = { narrator: normNarrator(null, world), plot: [], notes: { mine: '', ai: '' }, hideObj: world.hideObjective !== false, health: 10, inv: [...(char.items || [])], mem: { ents: (world.lore || []).filter(l => l.name.toLowerCase() !== String(char.name || '').toLowerCase()).map(l => ({ name: l.name, type: l.type, note: l.note, facts: cleanFacts([l.note]), links: [], extra: '', first: -1, last: -99 })), events: [] }, time: '', objective: world.objective, location: '', secret: '', summary: world.storySoFar || '', goals: { on: true, done: [] }, sumThrough: -1, sugg: [], ended: null, endedKept: false, turn: 0, tracked: initTracked(world), fired: {}, skillMod: {}, guide: '', ...(world.rollsOff || world.healthOff ? { stats: { ...(world.rollsOff ? { rolls: false } : {}), ...(world.healthOff ? { health: false } : {}) } } : {}) };
  runTriggers({ st, world, char }, 0, {}, { start: true });
  return st;
}
export const snapshot = st => clone(st);

// The next goal, when the record keeper marked one reached but didn't give the next.
export function nextGoalPrompt(g, recent) {
  const story = g; g = withHero(g);
  const s = g.st;
  return newName(story, `An interactive story keeps going after the player reaches a goal. Write the next goal for ${g.char.name}.

World: ${g.world.title}. ${g.world.instructions}
Story so far: ${toldBefore(s) || '(see below)'}
Goals already reached: ${(s.goals?.done || []).slice(-6).map(d => d.objective).join(' | ')}
Private plan for upcoming twists: ${s.secret || 'none'}
People, places and groups: ${s.mem.ents.slice(-20).map(e => e.name).join(', ') || 'none yet'}
What just happened:
${recent}

The new goal grows out of the story's open threads: an unresolved conflict, a promise, a threat, or something a character wants. It is not one of the goals already reached. Reply with JSON only: {"objective":"one sentence"}`);
}

export { rollsOn };
