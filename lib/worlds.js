// Built-in worlds and helpers that check worlds and their colours.
import { cleanName, uid } from './util.js';

export const KINDS = ['sea', 'city', 'forest', 'space', 'mountains', 'desert'];
export const WORLDS=[
{id:'drowned-names',title:'The Drowned Names of Vael',genre:'Old-magic fantasy',
tagline:'The lake gave back a drowned girl with no name, and when she opened her eyes she spoke yours.',
background:'Vael is a kingdom of fens, standing stones and black rivers. A thousand years ago everything spoke the Old Speech, the first language: rivers, stones and storms. Then the Founding King drowned it in Lake Merrow to end the Wars of Naming, and the world went quiet. Now it is waking. Last night, in the fen village of Low Merrow, the lake gave back a body: a girl with no name. When she opened her eyes she spoke your true name, a name you never knew you had. Your grandmother\'s old iron ring has burned on your finger ever since.',
firstAction:'Dawn in Low Merrow, the morning after the lake gave back the body. The nameless girl lies awake in the player\'s hut and has just spoken the player\'s true name again. Describe the moment, the burn of the grandmother\'s iron ring, and a neighbor bringing word of riders in Crown colors on the causeway.',
objective:'Learn who the nameless girl is and why she knows your true name, before the Iron Crown takes her back to the lake.',
victory:'The girl\'s true identity and the reason she knows the player\'s name are uncovered, and she is kept out of the lake.',
defeat:'The character dies, is hollowed out by spending too many names, or the Crown drowns the girl again.',
instructions:'Name magic is the heart of this world. Everything has a true name. Knowing a river\'s or stone\'s name lets you ask it to act; speaking a person\'s true name commands them once, but they feel it and know who did it. Every name spoken aloud costs the speaker a piece of themselves: a specific memory, a face or a word they can no longer say. When the player uses a true name, show that loss plainly in the passage and record it as a key event, and let the losses add up. Old pacts with the barrow-folk, fen spirits and the Grey Hunt still bind, and a broken oath is collected in blood or years. Iron and salt block old magic; cities are ringed in iron. Factions: the Iron Crown keeps the Speech drowned because its throne was won by stealing a dragon\'s name; the Hollow Choir, sorcerers who have spent nearly all of themselves, want the lake drained; the Fenwardens, hedge-witches who keep the old pacts, trust no one with a name; the Grey Hunt, riders who were never human, are owed a debt by the Crown that comes due this winter. True names are never given away cheaply: they are earned, traded or stolen. Open threads: who the girl is and why she knows the player\'s name, why the Crown wants her back in the lake, and why the grandmother\'s iron ring burns near her.',
style:'Quiet, folkloric prose with the weight of old ballads: mist, peat smoke and cold water, with dread that builds slowly.',
art:'Moody watercolor and ink illustration, misty greens and grays, folk-tale feel.',
skills:['Old Speech','Fenlore','Grit','Guile'],
chars:[
{name:'Ash Merrin',desc:'A peat-cutter from Low Merrow who has never left the fens. Your grandmother raised you and left you her iron ring, and until last night you had no idea you had a true name.',skills:{'Old Speech':1,Fenlore:3,Grit:3,Guile:2},items:['Peat spade','Grandmother\'s iron ring','Tallow lantern']},
{name:'Sister Hesk',desc:'A Fenwarden novice sent to Low Merrow to watch the lake. You know a handful of small names and the price each one cost you.',skills:{'Old Speech':3,Fenlore:3,Grit:1,Guile:2},items:['Pouch of salt','Bone whistle','Bundle of bog myrtle']},
{name:'Corran Vey',desc:'A deserter from the Iron Crown\'s lake watch who saw what the King\'s men drowned last spring, and ran.',skills:{'Old Speech':0,Fenlore:1,Grit:4,Guile:4},items:['Iron-shod spear','Scratched Crown signet','Stolen dispatch']}],
look:{sky:['#2e3440','#8a8f7a'],land:['#3b4a3f','#26332b','#141c17'],glow:'#e6ecd6',kind:'mountains',acc:'#b98f3e'}},
{id:'salt-lantern',title:'The Salt Lantern',genre:'Coastal fantasy mystery',
tagline:'The lighthouse went dark three nights ago. Since then, ships keep vanishing off Gullrock.',
background:'Gullrock is a fishing town clinging to black cliffs. Its lighthouse, the Salt Lantern, has burned for two hundred years, fed by a keeper\'s oath and a flame no one remembers lighting. Three nights ago it went out. The old keeper is missing, two boats have not come home, and the town council is whispering about selling the tower to a merchant from the mainland. Tonight a storm is rolling in.',
firstAction:'The player stands at the foot of the lighthouse stairs as the storm arrives. Describe the scene and give a first hint that the keeper left something behind.',
objective:'Relight the Salt Lantern and find out what happened to the keeper.',
victory:'The lantern burns again and the truth about the keeper is known.',
defeat:'The character dies, or the lighthouse is lost to the storm or sold before it is relit.',
instructions:'Folklore is real but subtle: the sea has old powers that bargain. Townsfolk are wary but decent. Keep danger grounded: cold, rocks, tide, and people with secrets.',
style:'Atmospheric, salt-sprayed prose with short sentences in tense moments, like a gothic sea tale.',
art:'Gothic oil painting, stormy sea light, deep blues and lantern gold.',
skills:['Seacraft','Lore','Nerve','Charm'],
chars:[
{name:'Ilse Marrow',desc:'The keeper\'s apprentice, nineteen and stubborn. Knows every step of the tower and none of its secrets.',skills:{Seacraft:3,Lore:2,Nerve:3,Charm:1},items:['Brass tinderbox','Keeper\'s ring of keys','Oilskin coat']},
{name:'Brannoc Hale',desc:'A retired smuggler who knows the hidden coves and owes the keeper a debt he never repaid.',skills:{Seacraft:4,Lore:1,Nerve:2,Charm:2},items:['Hooked knife','Flask of rum','Coil of rope']},
{name:'Wren Calloway',desc:'A visiting scholar who came to study the tower\'s carvings and stayed for the mystery.',skills:{Seacraft:1,Lore:4,Nerve:1,Charm:3},items:['Notebook of rubbings','Hand lantern','Letter of introduction']}],
look:{sky:['#2b3a55','#8193b8'],land:['#2a3447','#182031','#0b0f17'],glow:'#ffd98a',kind:'sea',acc:'#e5893a'}},
{id:'neon-ledger',title:'Neon Ledger',genre:'Cyberpunk heist',
tagline:'One night, one vault, and a crew that doesn\'t fully trust you.',
background:'Rain never stops in Kowloon Spire, a city stacked a mile high. The Halcyon Bank keeps its secrets in a vault on the 212th floor, guarded by drones, a bored security chief, and an AI called WARDEN. Tonight your crew has six hours to steal a single data shard that could free a thousand indentured workers, or make someone very rich. The fixer who hired you hasn\'t said which.',
firstAction:'The crew meets in a noodle bar across from the bank an hour before the job. Introduce the crew briefly and the first obstacle.',
objective:'Steal the data shard from the Halcyon vault and decide who gets it.',
victory:'The shard is out of the building and in the hands the player chooses.',
defeat:'The character is captured or killed, or the shard is destroyed.',
instructions:'Neon noir. Every crew member has an angle. Tech is powerful but noisy, and WARDEN learns from mistakes. Reward clever plans.',
style:'Punchy, sensory cyberpunk prose: neon, rain, chrome, with slang used lightly.',
art:'Neon cyberpunk concept art, rain-slick streets, magenta and teal glow.',
skills:['Hacking','Stealth','Talk','Grit'],
chars:[
{name:'Juno Vasquez',desc:'A netrunner who jacks into systems with a cheap deck and an expensive grudge against Halcyon.',skills:{Hacking:4,Stealth:2,Talk:1,Grit:2},items:['Cyberdeck','Spoofed keycard','Energy drink']},
{name:'Kade Oduya',desc:'An infiltrator the crew calls Wire, who climbs, picks locks, and disappears in crowds.',skills:{Hacking:1,Stealth:4,Talk:2,Grit:2},items:['Grapple line','Lockpick set','Smoke pellet']},
{name:'Mira Sol',desc:'The crew\'s face. Talks past anyone and keeps her nerve when talking fails.',skills:{Hacking:1,Stealth:1,Talk:4,Grit:3},items:['Forged bank ID','Burner phone','Stun baton']}],
look:{sky:['#1a0f2e','#7a2470'],land:['#1d1433','#120c22','#07040e'],glow:'#ff4fa3',kind:'city',acc:'#1fb5c0'}},
{id:'hollow-pines',title:'Hollow Pines',genre:'Small-town mystery',
tagline:'Every autumn, someone in this mountain town forgets their own name.',
background:'Hollow Pines is a logging town of four hundred people, one diner and one road out. Each October, as the first frost hits, one resident wakes with no memory of who they are. Folks call it the Quiet and don\'t talk about it. This year it was your aunt. You\'ve come back to town to look after her, and the sheriff would rather you didn\'t ask questions.',
firstAction:'The player arrives at their aunt\'s house at dusk. Describe the house, the aunt\'s odd state, and one clue that doesn\'t fit.',
objective:'Learn what the Quiet is and bring your aunt\'s memory back before the first snow.',
victory:'The cause of the Quiet is uncovered and the aunt remembers who she is.',
defeat:'The character falls to the Quiet themselves, or the first snow comes with the mystery unsolved.',
instructions:'Quiet, eerie, grounded. Reveal the supernatural slowly. Each townsperson holds one piece of the truth. No gore.',
style:'Understated small-town prose with dry humor, like a cozy mystery that slowly turns uncanny.',
art:'Cozy storybook illustration with an eerie edge, autumn pine forest, soft dusk light.',
skills:['Observe','Persuade','Courage','Woodcraft'],
chars:[
{name:'Sam Reyes',desc:'A city paramedic home for the season, practical and hard to scare.',skills:{Observe:3,Persuade:2,Courage:3,Woodcraft:1},items:['First aid kit','Car keys','Aunt\'s photo album']},
{name:'Dot Pruitt',desc:'A retired librarian who knows every record the town ever filed, and a few it burned.',skills:{Observe:4,Persuade:3,Courage:1,Woodcraft:1},items:['Reading glasses','Library master key','Thermos of coffee']},
{name:'Eli Strand',desc:'A forest ranger who grew up here and has seen lights in the woods every October.',skills:{Observe:2,Persuade:1,Courage:3,Woodcraft:3},items:['Flashlight','Trail map','Hunting knife']}],
look:{sky:['#3d2f4f','#d78c5a'],land:['#3a3a30','#24261f','#121410'],glow:'#ffcf8a',kind:'forest',acc:'#d8692f'}},
{id:'starwake',title:'Starwake',genre:'Sci-fi salvage',
tagline:'A lost colony ship drifts out of the dark, still sending a distress call from ninety years ago.',
background:'Your two-person salvage tug, the Magpie, is low on fuel and deep in debt. Then the long-lost colony ship Starwake drifts into sensor range, intact and silent except for a looping distress call. Salvage law says whoever docks first owns her. A rival crew is eight hours behind you. Something aboard has kept the reactor running for ninety years.',
firstAction:'The Magpie docks with the Starwake\'s cargo airlock. Describe the approach and what greets the player inside.',
objective:'Claim the Starwake and learn why her crew went silent.',
victory:'The player holds a legal salvage claim and knows the truth about the crew.',
defeat:'The character dies or is stranded, or the rival crew takes the ship.',
instructions:'Grounded sci-fi with a slow mystery. Air, power and time matter. The ship\'s sleeping AI, Lark, is not hostile but is grieving.',
style:'Tense, technical sci-fi prose with moments of quiet wonder.',
art:'Cinematic sci-fi concept art, vast starfield, cold blue and amber light.',
skills:['Engineering','Piloting','Combat','Medicine'],
chars:[
{name:'Tamsin Okoro',desc:'Captain of the Magpie. A brilliant pilot with more debts than friends.',skills:{Engineering:2,Piloting:4,Combat:2,Medicine:1},items:['Plasma cutter','Salvage beacon','Ration bar']},
{name:'Rook Halvorsen',desc:'A mechanic who talks to machines and swears they answer.',skills:{Engineering:4,Piloting:2,Combat:1,Medicine:2},items:['Multitool','Spare oxygen canister','Diagnostic tablet']},
{name:'Dr. Ines Varga',desc:'An ex-military medic, steady under fire and quiet about why she left.',skills:{Engineering:1,Piloting:1,Combat:3,Medicine:4},items:['Med kit','Sidearm','Stim injector']}],
look:{sky:['#05060f','#1f2a63'],land:['#4a5070','#2a2f48','#141726'],glow:'#9fd3ff',kind:'space',acc:'#3f8ee0'}}
];

export const IDEAS=['A floating city of sky-whalers where the last whale has gone missing','A cursed carnival that appears for one night each year','A post-flood London where canal gangs rule','A wizard school exam that goes very wrong','A desert caravan carrying a sleeping god'];

const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : d;
export function normLook(l) {
  l = l || {}; const d = WORLDS[0].look, sky = Array.isArray(l.sky) ? l.sky : [], land = Array.isArray(l.land) ? l.land : [];
  return { sky: [hex(sky[0], d.sky[0]), hex(sky[1], d.sky[1])], land: [hex(land[0], d.land[0]), hex(land[1], d.land[1]), hex(land[2], d.land[2])], glow: hex(l.glow, d.glow), kind: KINDS.includes(l.kind) ? l.kind : 'mountains', acc: hex(l.acc, d.acc) };
}

// Make any world object (from the AI or a file) safe and complete.
// Narrator voices. 'world' means use the world's own Style section.
export const NARRATORS = {
  world: { label: "The world's own style", line: '' },
  fantasy: { label: 'Classic fantasy', line: 'Classic fantasy storytelling: rich, warm description, a sense of wonder and old legend.' },
  grim: { label: 'Grim and terse', line: 'Grim and terse: short, hard sentences, few adjectives, danger always close.' },
  cozy: { label: 'Cozy', line: 'Cozy and gentle: warm, comforting detail, small kindnesses, low menace.' },
  humorous: { label: 'Humorous', line: 'Light and funny: wry asides and comic timing, while keeping the stakes real.' },
  noir: { label: 'Noir', line: 'Hard-boiled noir: moody, world-weary, sharp similes.' },
  epic: { label: 'Epic', line: 'Grand and epic: sweeping, mythic language and high stakes.' },
  horror: { label: 'Horror', line: 'Slow-burn horror: unease and what is unseen, dread over gore.' }
};
const NAR_ALIAS = { classic: 'fantasy', 'classic fantasy': 'fantasy', 'grim and terse': 'grim', terse: 'grim', funny: 'humorous', humor: 'humorous', humour: 'humorous', 'hard-boiled': 'noir', default: 'world', own: 'world' };
export function narKey(v) { const k = String(v || '').trim().toLowerCase(); return NARRATORS[k] ? k : NAR_ALIAS[k] || 'world'; }
export const personKey = v => /^(3|third|3rd|third person|he|she|they)$/i.test(String(v || '').trim()) ? 'third' : /^(1|first|1st|first person|i)$/i.test(String(v || '').trim()) ? 'first' : 'second';
// How long and how deep each passage is. "In-depth" is the default.
export const LENGTHS = {
  short: { label: 'Short', words: '90 to 170', tokens: 600, recent: 6 },
  medium: { label: 'In-depth', words: '220 to 340', tokens: 1000, recent: 6 },
  long: { label: 'Long', words: '380 to 520', tokens: 1400, recent: 4 },
  epic: { label: 'Very long', words: '600 to 850', tokens: 2200, recent: 3 }
};
export const lengthKey = v => (Object.hasOwn(LENGTHS, v) ? v : 'medium');
export function normNarrator(v, world) {
  v = v && typeof v === 'object' ? v : {};
  return { style: narKey(v.style ?? world?.narrator), person: personKey(v.person ?? world?.narration), custom: String(v.custom ?? '').replace(/\s+/g, ' ').trim().slice(0, 300), length: lengthKey(v.length) };
}

const LORE_TYPES = ['character', 'place', 'item', 'faction'];
function normLore(l) {
  const seen = new Set(), out = [];
  for (const x of l) { const name = cleanName(x?.name); if (!name || seen.has(name.toLowerCase())) continue; seen.add(name.toLowerCase()); out.push({ name, type: LORE_TYPES.includes(x?.type) ? x.type : 'character', note: String(x?.note ?? '').replace(/\s+/g, ' ').trim().slice(0, 300) }); }
  return out.slice(0, 150);
}
export function normWorld(v, keepId) {
  v = v || {}; const s = x => String(x ?? '').trim();
  let skills = (Array.isArray(v.skills) ? v.skills : []).map(x => s(x).slice(0, 24)).filter(Boolean).slice(0, 5);
  if (skills.length < 3) skills = ['Might', 'Wits', 'Charm', 'Stealth'];
  const chars = (Array.isArray(v.chars) ? v.chars : []).slice(0, 4).map((c, i) => {
    const sk = {};
    for (const k of skills) {
      const raw = c?.skills?.[k] ?? Object.entries(c?.skills || {}).find(([kk]) => kk.toLowerCase() === k.toLowerCase())?.[1];
      const num = raw === '' || raw == null ? NaN : +raw;
      sk[k] = Math.max(0, Math.min(5, Math.round(Number.isFinite(num) ? num : 2)));
    }
    return { name: cleanName(c?.name) || 'Wanderer ' + (i + 1), desc: s(c?.desc).slice(0, 300) || 'A traveler with something to prove.', skills: sk, items: (Array.isArray(c?.items) ? c.items : []).map(x => s(x).slice(0, 40)).filter(Boolean).slice(0, 4) };
  });
  if (!chars.length) chars.push({ name: 'Wanderer', desc: 'A traveler with something to prove.', skills: Object.fromEntries(skills.map(k => [k, 2])), items: [] });
  return {
    id: keepId && /^[a-z0-9_-]{3,40}$/i.test(String(v.id)) ? String(v.id) : 'w_' + uid(),
    title: s(v.title).slice(0, 48) || 'Untitled world', genre: s(v.genre).slice(0, 40) || 'Adventure', tagline: s(v.tagline).slice(0, 200),
    background: s(v.background).slice(0, 3000), firstAction: s(v.firstAction).slice(0, 1000) || 'Open the story with a scene full of pressure.',
    objective: s(v.objective).slice(0, 400) || 'Find your way through.', victory: s(v.victory).slice(0, 400) || 'The objective is achieved.',
    defeat: s(v.defeat).slice(0, 400) || 'The character dies or all is lost.', instructions: s(v.instructions).slice(0, 6000),
    style: s(v.style).slice(0, 400) || 'Vivid, readable adventure prose.', skills, chars, look: normLook(v.look), art: s(v.art).slice(0, 300), hideObjective: !(v.hideObjective === false || /^(false|no|off|0)$/i.test(String(v.hide_objective ?? v.hideObjective ?? ''))), narrator: narKey(v.narrator), narration: personKey(v.narration), custom: true,
    ...(v.rollsOff === true || /^(false|no|off|0)$/i.test(String(v.rolls ?? '')) ? { rollsOff: true } : {}),
    ...(/^past/i.test(String(v.tense ?? '').trim()) ? { tense: 'past' } : {}),
    ...([20, 24].includes(+String(v.die ?? '').replace(/^d/i, '')) ? { die: +String(v.die).replace(/^d/i, '') } : {}),
    ...(v.healthOff === true || /^(false|no|off|0)$/i.test(String(v.health ?? '')) ? { healthOff: true } : {}),
    ...(s(v.storySoFar) ? { storySoFar: s(v.storySoFar).slice(0, 3000) } : {}),
    ...(String(v.resumeText ?? '').trim() ? { resumeText: String(v.resumeText).replace(/\r/g, '').trim().slice(0, 6000) } : {}),
    ...(Array.isArray(v.lore) && v.lore.length ? { lore: normLore(v.lore) } : {}),
    ...(Array.isArray(v.tracked) && v.tracked.length ? { tracked: v.tracked.slice(0, 12) } : {}),
    ...(Array.isArray(v.triggers) && v.triggers.length ? { triggers: v.triggers.slice(0, 40) } : {}),
    ...(Array.isArray(v.lorebook) && v.lorebook.length ? { lorebook: v.lorebook.slice(0, 60) } : {})
  };
}
