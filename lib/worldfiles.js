// Story worlds as markdown files in <vault>/Storyloom/Worlds, so you can add,
// edit or share a world without touching the app. One file per world.
import { parseNote } from './notes.js';
import { normWorld, KINDS } from './worlds.js';
import { parseTracked, trackedMd, parseTriggers, triggersMd, parseLorebook, lorebookMd } from './rules.js';

const q = v => JSON.stringify(v ?? '');
const slug = s => String(s || 'world').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'world';
export const worldId = file => 'f_' + slug(String(file).replace(/\.md$/i, ''));
export const fileNameFor = title => String(title || 'New world').replace(/[\[\]|#^\\/:*?"<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) + '.md';

// The story's people, places and groups, written as lists the storyteller's memory starts with.
const LORE = [['character', 'Cast', 'People from the story. They start in the story\'s memory, and the storyteller brings them in as they fit.'], ['place', 'Places', ''], ['faction', 'Factions', ''], ['item', 'Things', 'Important objects in the story.']];
function loreMd(lore) {
  if (!Array.isArray(lore) || !lore.length) return '';
  return LORE.map(([t, head, intro]) => { const l = lore.filter(x => x.type === t); return l.length ? `\n## ${head}\n${intro ? intro + '\n' : ''}${l.map(x => `- ${x.name}: ${x.note}`).join('\n')}\n` : ''; }).join('');
}
function parseLore(txt, type) {
  const out = [];
  for (const L of txt.split('\n')) {
    const m = L.match(/^\s*[-*]\s*(?:\*\*)?([^:*(]+?)(?:\*\*)?\s*(\([^)]*\))?\s*(?::\s*(.*))?$/); if (!m) continue;
    const name = m[1].trim(); if (!name || name.length > 60) continue;
    out.push({ name, type, note: `${m[2] ? m[2] + ' ' : ''}${(m[3] || '').trim()}`.trim() || 'Appears in the story.' });
  }
  return out;
}

export function worldToMd(w) {
  const l = w.look || {};
  const colors = [...(l.sky || []), ...(l.land || []), l.glow, l.acc].filter(Boolean);
  const chars = (w.chars || []).map(c => `### ${c.name}\n${c.desc}\n- Skills: ${Object.entries(c.skills || {}).map(([k, v]) => `${k} ${v}`).join(', ')}\n- Items: ${(c.items || []).join(', ')}`).join('\n\n');
  return `---
type: "storyloom-world"
title: ${q(w.title)}
genre: ${q(w.genre)}
tagline: ${q(w.tagline)}
skills: ${JSON.stringify(w.skills || [])}
scene: ${q(l.kind || 'mountains')}
colors: ${JSON.stringify(colors)}
art: ${q(w.art || '')}
hide_objective: ${w.hideObjective === false ? 'false' : 'true'}
narrator: ${q(w.narrator || 'world')}
narration: ${q(w.narration || 'second')}
${w.tense === 'past' ? 'tense: "past"\n' : ''}${w.die ? `die: ${w.die}\n` : ''}${w.rollsOff ? 'rolls: false\n' : ''}${w.healthOff ? 'health: false\n' : ''}tags: ["storyloom", "world"]
---
# ${w.title}

## Setting
${w.background}

## Opening
${w.firstAction}

## Objective
${w.objective}

## Victory
${w.victory}

## Defeat
${w.defeat}

## Rules
${w.instructions}

## Style
${w.style}
${w.storySoFar ? `\n## Story so far\n${w.storySoFar}\n` : ''}${w.resumeText ? `\n## Where the story stops\n${w.resumeText}\n` : ''}${loreMd(w.lore)}${w.tracked?.length ? `\n## Tracked\n${trackedMd(w.tracked)}\n` : ''}${w.triggers?.length ? `\n## Triggers\n${triggersMd(w.triggers)}\n` : ''}${w.lorebook?.length ? `\n## Lore\n${lorebookMd(w.lorebook)}\n` : ''}
## Characters
${chars}
`;
}

const KEYS = { setting: 'background', background: 'background', opening: 'firstAction', 'opening scene': 'firstAction', objective: 'objective', goal: 'objective', victory: 'victory', winning: 'victory', 'how you win': 'victory', defeat: 'defeat', losing: 'defeat', 'how you lose': 'defeat', rules: 'instructions', 'storyteller rules': 'instructions', style: 'style', 'writing style': 'style', characters: 'chars', 'story so far': 'storySoFar', 'where the story stops': 'resumeText', 'resume from': 'resumeText', 'the story so far': 'storySoFar', cast: 'lore:character', people: 'lore:character', places: 'lore:place', factions: 'lore:faction', groups: 'lore:faction', things: 'lore:item', objects: 'lore:item', 'important items': 'lore:item', tracked: 'tracked', 'tracked values': 'tracked', variables: 'tracked', triggers: 'triggers', events: 'triggers', lore: 'lorebook', 'lore book': 'lorebook', 'keyword lore': 'lorebook' };

// Read a world file. Throws a plain-language error when something essential is missing.
export function parseWorldMd(text, file) {
  const { fm, body } = parseNote(text);
  const title = String(fm.title || (body.match(/^#\s+(.+)$/m) || [])[1] || '').trim();
  const v = { title, genre: fm.genre, tagline: fm.tagline, art: fm.art, hide_objective: fm.hide_objective, rolls: fm.rolls, health: fm.health, narrator: fm.narrator, narration: fm.narration, tense: fm.tense, die: fm.die, skills: Array.isArray(fm.skills) ? fm.skills : String(fm.skills || '').split(',').map(s => s.trim()).filter(Boolean) };
  const extra = [];
  for (const sec of body.split(/\n(?=##\s)/)) {
    const m = sec.match(/^##\s+([^\n]+)\n?([\s\S]*)$/); if (!m) continue;
    const head = m[1].trim(), key = KEYS[head.toLowerCase()], txt = m[2].trim();
    if (key === 'chars') v.chars = parseChars(txt, v.skills);
    else if (key && key.startsWith('lore:')) v.lore = [...(v.lore || []), ...parseLore(txt, key.slice(5))];
    else if (key === 'tracked') v.tracked = parseTracked(txt);
    else if (key === 'triggers') v._trig = txt;
    else if (key === 'lorebook') v.lorebook = parseLorebook(txt);
    else if (key === 'instructions') v.instructions = [v.instructions, txt].filter(Boolean).join('\n\n');
    else if (key) v[key] = txt;
    else if (txt) extra.push(`${head}: ${txt}`);
  }
  if (v._trig) { v.triggers = parseTriggers(v._trig, v.tracked || []); delete v._trig; }
  if (extra.length) v.instructions = [v.instructions, ...extra].filter(Boolean).join('\n\n');
  if (!v.title) throw new Error('This story file needs a title: add "title:" to its properties or start it with a "# Title" line.');
  if (!v.background) throw new Error(`"${v.title}" needs a "## Setting" section that describes the world.`);
  if (!v.chars?.length) throw new Error(`"${v.title}" needs at least one character under "## Characters", each starting with "### Name".`);
  if (!v.skills.length) v.skills = Object.keys(v.chars[0].skills || {});
  const c = Array.isArray(fm.colors) ? fm.colors : [];
  v.look = { sky: [c[0], c[1]], land: [c[2], c[3], c[4]], glow: c[5], acc: c[6], kind: KINDS.includes(fm.scene) ? fm.scene : 'mountains' };
  const w = normWorld(v);
  w.id = worldId(file || fileNameFor(title)); w.file = file || fileNameFor(title); w.custom = true;
  return w;
}

function parseChars(txt, skills) {
  return txt.split(/\n(?=###\s)/).map(block => {
    const m = block.match(/^###\s+([^\n]+)\n?([\s\S]*)$/); if (!m) return null;
    const lines = m[2].split('\n'), desc = [], sk = {}; let items = [];
    for (const L of lines) {
      const s = L.match(/^\s*[-*]\s*skills?\s*:\s*(.+)$/i), it = L.match(/^\s*[-*]\s*items?\s*:\s*(.+)$/i);
      if (s) for (const p of s[1].split(',')) { const mm = p.trim().match(/^(.+?)\s*[:=]?\s*(\d)$/); if (mm) sk[mm[1].trim()] = +mm[2]; }
      else if (it) items = it[1].split(',').map(x => x.trim()).filter(Boolean);
      else if (L.trim()) desc.push(L.trim());
    }
    return { name: m[1].trim(), desc: desc.join(' '), skills: sk, items };
  }).filter(Boolean);
}

export const TEMPLATE = `---
type: "storyloom-world"
title: "My New World"
genre: "Fantasy adventure"
tagline: "One sentence that makes someone want to play."
skills: ["Might", "Wits", "Charm", "Stealth"]
scene: "forest"
colors: ["#2b3a55", "#8193b8", "#2a3447", "#182031", "#0b0f17", "#ffd98a", "#e5893a"]
art: "Painterly fantasy illustration, warm light, rich color"
hide_objective: true
narrator: "world"
narration: "second"
tags: ["storyloom", "world"]
---
# My New World

How to use this file: copy it into the Worlds folder (Storyloom/Worlds in your vault), rename it, and fill in each section. Storyloom lists it the next time you open the home screen. Lines above the first "##" heading, like this one, are ignored.
- scene: the picture style: sea, city, forest, space, mountains or desert.
- colors: sky top, sky horizon, far land, middle land, near land, light (sun or moon), accent.
- art: the look of scene pictures, if you turn pictures on (for example "moody watercolor" or "neon cyberpunk concept art").
- hide_objective: true keeps the objective secret from the player, who finds it through play. false shows it from the start. Players can change this when they start a story.
- narrator: the default narrator voice: world (use the Style section), fantasy, grim, cozy, humorous, noir, epic or horror. Players can change it per story.
- narration: second ("you open the door"), third ("Mara opens the door") or first ("I open the door").
- die: 24 (the default) or 20, for the die rolled in skill checks.
- tense: leave it out for present tense, or write past ("you opened the door") to match a story told in the past tense.
- rolls: false starts stories in this world with no dice rolls (the storyteller decides what happens), and health: false with no health. Players can turn either back on when they start a story or during play.
- Add any other "##" sections you like (for example "## Magic" or "## Factions"): the storyteller reads them as extra rules.
- Optional sections, all shown at the end of this file: "## Story so far" (where the story stands when play starts), "## Where the story stops" (a passage the story opens with, word for word, so play picks up right there), "## Cast", "## Places" and "## Factions" (people, places and groups that start in the story's memory), "## Tracked" (values the game keeps, like gold or a quest stage), "## Triggers" (things that happen when conditions are met) and "## Lore" (facts the storyteller reads only when their keywords come up). Delete any you don't want.

## Setting
Describe the world and the situation the player starts in, in a paragraph or two.

## Opening
Tell the storyteller what the first scene should show.

## Objective
What the player is trying to do.

## Victory
What counts as winning.

## Defeat
What counts as losing.

## Rules
Rules the storyteller should always follow: how magic or technology works, what things cost, who the factions are and what they want.

## Style
How the story should read, in a sentence.

## Characters
### First Character
One or two sentences about who they are.
- Skills: Might 3, Wits 2, Charm 2, Stealth 2
- Items: Sword, Rope, Lantern

### Second Character
Each character's skills should add up to the same total, with no skill above 5.
- Skills: Might 1, Wits 4, Charm 3, Stealth 1
- Items: Map, Notebook, Lockpicks

## Cast
- Old Tamsin: (ally) the ferry keeper, who knows every secret on the river.

## Places
- The Drowned Mill: a ruin half under water, said to be haunted.

## Tracked
Each line: name (number or text, starting value, shown or hidden, and for numbers an optional range), then what it is and, after "Update:", when it changes. The storyteller updates these each turn.
- Gold (number, 10, shown, 0 to 9999): coins you carry. Update: add coins found or earned, subtract coins spent.
- Suspicion (number, 0, hidden, 0 to 10): how much the guards suspect you. Update: rises when you're seen breaking the law.
- Quest stage (text, "Not started", shown): where the main quest stands.
Add "locked" to a value, like (number, 1, shown, locked, 1 to 6), and only your triggers can change it, never the storyteller. That suits levels and countdowns.

## Triggers
Each trigger starts with "###" and its name. Every "When" line must be true for it to fire. It fires once, unless it has "Repeat: yes".
When lines: "turn 10", "start" (when the story begins), "situation: words the storyteller judges, like the player enters the mill", "Gold at least 50" (also "at most", "is", "has", "lacks"), "chance 20" (percent), "every turn", "roll succeeds" (also "fails", "critical", "fumble", or "free" for a turn in Story mode), "carrying: silver key" (something in the inventory), "place: mill | river" (the current place's name has one of these words), "playing as First Character". Also "After: another trigger" and "Not after: another trigger".
What it does: "Show" (a message to the player), "Guide" (what the storyteller makes happen next), "Secret" (a hidden truth for the storyteller), "Objective" (a new goal), "Set" (like "Gold + 10", "Gold - 1d6" or "Quest stage = Found the map"), "Skill" (like "Wits + 1"), "Take" (removes a matching item from the inventory, like "silver key"), "Choices" (like "Run | Hide | Fight") and "End" (victory or defeat).
### The bell tolls
- When: turn 8
- Show: Across the water, the mill bell rings, though no one has rung it in years.
- Guide: Have someone on the river swear they saw a light in the Drowned Mill.

### Watched
- When: Suspicion at least 7
- Show: You notice the same guard behind you for the third time today.
- Set: Quest stage = Being followed

## Lore
Each entry starts with "###" and its name, then a "Keywords:" line. The storyteller only reads an entry when one of its keywords comes up in play, so you can write as much lore as you like.
### The Drowned Mill
Keywords: mill, drowned mill, waterwheel
Built by a family who vanished in the flood of '09. Its wheel still turns at night, though the river no longer reaches it.
`;
