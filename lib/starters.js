// Stories added in v16. Each picks up mid-story: the opening turn is the passage where the story stops.
// The three Hexware stories are Charles's own. All bundled stories are non-explicit and every character is an adult.
export const STARTERS_V16 = [
 {
  "id": "hexware-patch-notes",
  "title": "Hexware: Patch Notes",
  "genre": "Modern witchcraft thriller",
  "tagline": "You sold a coven's spell repository. They pushed an update to you.",
  "background": "Portland, now. Elliot Marsh is a security researcher who found a coven's private Git server, cloned their spell repository GRIMOIRE, signed the copy with his own key and sold it to a broker called Kestrel for forty thousand dollars in Monero. The coven's spells are written in a language called Sigil and compile to light, sound and pulse patterns for smart bulbs, speakers and wearables. Because Elliot countersigned the repo, every copy now runs on his authority. To revoke him, the coven rewrote him: overnight his body became a woman's, so no biometric system on earth knows him. The rewrite holds as long as any copy carrying his signature is out there.",
  "firstAction": "Resume the story from where it stops.",
  "objective": "Track down every copy of GRIMOIRE carrying your signature, burn your countersignature off, and stop whoever is running calm.sg on Portland.",
  "victory": "Every signed copy is recovered or destroyed, the Burnside spell is shut down, and Wren can reissue Elliot.",
  "defeat": "Elliot is caught or killed, or the stolen spells are used on a crowd under his name and the coven loses control of GRIMOIRE for good.",
  "instructions": "Magic in this world is code, pattern and intent. Witches write spells that run on ordinary tech: smart bulbs, speakers, glasses, phones, chips. A spell cares what its author meant, not what the paperwork says. Every working has a cost and a way back, and the people who wrote it want to be paid and respected. Keep the tone grounded and humane: the transformation is a plot problem and a lens on how people get treated, never a joke at the hero's expense and never sexual. Everyone in the story is an adult. Real places are fine; keep real companies out of it. Elliot's skills are his own; his accounts are not. Banks, buildings and his old logins don't recognize him. Wren, the coven's infrastructure witch, is wary but fair and will help if he earns it.",
  "style": "Tight first-person past tense, wry and technical, with short paragraphs and a hacker's eye for detail.",
  "art": "Rain-wet Portland at night, neon and LED glow, cinematic digital painting, cool blues with violet magic light.",
  "narration": "first",
  "tense": "past",
  "hideObjective": false,
  "skills": [
   "Hacking",
   "Sigil",
   "Talk",
   "Nerve"
  ],
  "chars": [
   {
    "name": "Elliot Marsh",
    "desc": "A Portland security researcher with twelve years of breaking into things, now in a body no machine recognizes, carrying a prepaid phone and a debt to the coven.",
    "skills": {
     "Hacking": 4,
     "Sigil": 1,
     "Talk": 2,
     "Nerve": 3
    },
    "items": [
     "Prepaid phone from Wren",
     "Prepaid card for E. Marsh",
     "Laptop (password only)",
     "Oversized raincoat"
    ]
   }
  ],
  "lore": [
   {
    "name": "Wren",
    "type": "character",
    "note": "The coven's infrastructure witch; runs Brew & Bone. Pushed the update that rewrote Elliot, and will reissue him if he pulls every copy back."
   },
   {
    "name": "Kestrel",
    "type": "character",
    "note": "A data broker who bought GRIMOIRE from Elliot and split it into pieces for several buyers."
   },
   {
    "name": "Brew & Bone",
    "type": "place",
    "note": "A tea shop on Belmont with a back stair that goes down. The coven's server lives under it."
   },
   {
    "name": "GRIMOIRE",
    "type": "item",
    "note": "The coven's private spell repository: four years of Sigil code. Licensed as wards to clinics and shelters."
   },
   {
    "name": "calm.sg",
    "type": "item",
    "note": "A third-year Sigil spell that removes the urge to act. The commit says: use only with consent, never on a crowd."
   },
   {
    "name": "Burnside Bridge",
    "type": "place",
    "note": "Its smart streetlights are pulsing calm.sg tonight, run from the rooftop antennas of new towers on the east side."
   }
  ],
  "tracked": [
   {
    "name": "Copies recovered",
    "type": "number",
    "start": 0,
    "shown": true,
    "min": 0,
    "max": 30,
    "desc": "Signed copies of GRIMOIRE that Elliot has pulled back and burned. Kestrel split it at least four ways.",
    "update": ""
   },
   {
    "name": "Wren's trust",
    "type": "number",
    "start": 2,
    "shown": true,
    "min": 0,
    "max": 10,
    "desc": "How far the coven trusts Elliot, from 0 to 10.",
    "update": ""
   }
  ],
  "storySoFar": "Elliot Marsh found the coven's spell repository GRIMOIRE on an exposed server, proved a spell was real when warmth.sg melted frost on his window, then cloned the repo, signed it with his own key and sold it to the broker Kestrel. Three weeks later his smart glasses installed an update he never approved, and he woke as a woman. Face ID, fingerprints, his voiceprint vault and his building's camera all stopped knowing him. At Brew & Bone on Belmont, Wren, the coven's infrastructure witch, explained: his countersignature made every copy a claim on the coven's work, so they re-keyed him by changing enough of him that no system recognizes the old root. Pull back every signed copy and they can reissue him. She gave him a clean phone and a prepaid card in the name E. Marsh, and let him keep his name. In the library he learned Kestrel sold the repo in at least four pieces: luck functions to a group in Lisbon, wards to a Seattle security firm, and the top buyer planned a field test in Portland tonight. Now Elliot stands on the Burnside Bridge as the streetlights pulse calm.sg.",
  "resumeText": "I was on the Burnside Bridge at 9:40 p.m. when the streetlights started to breathe.\n\nThat’s the only word for it. The city had installed smart LED fixtures along the whole corridor two years back, networked and remotely dimmable, a pilot program the mayor called “adaptive illumination.” Now every fixture from Second Avenue to the east bank was pulsing in the same slow rhythm, bright and dim, bright and dim, and I knew that pattern. I’d seen it in a commit log.\n\ncalm.sg. Third-year. The comment on the commit said: Use only with consent. Never on a crowd.\n\nAll along the bridge, people slowed. A cyclist coasted to a stop, set her foot down, and simply stood there, smiling slightly at nothing. Two guys who’d been shouting at each other outside a bar went quiet in mid-word. A car idled at a green light while the drivers behind it, instead of honking, sat with their hands in their laps.\n\nI felt it too. A soft weight settling behind my eyes, a voice that wasn’t a voice telling me it was fine, it was all fine, I could stop now.\n\nI didn’t stop. Maybe because the rewrite had already scraped me down to the studs. Maybe because I’d read the source and knew what the function did. Calm didn’t remove fear. It removed the urge to act on it. Somebody, somewhere, was testing whether they could make an entire city street stop wanting anything.\n\nMy new phone buzzed. A text from a number I didn’t know.\n\nHe’s running it under your signature. I can see it in the ward logs. — W\n\nA second text, a beat later.\n\nEvery minute that spell runs, it cites you as the author. If this goes the way I think it goes, you won’t be the only one getting rewritten.\n\nI gripped the bridge rail with a hand I still didn’t recognize and looked east, where the pattern was strongest, toward a row of new apartment towers whose rooftop antennas blinked red in perfect time with the lights.\n\nSomebody up there had bought my mistake. I was going to find out who.\n\nAnd then I was going to take it back.",
  "look": {
   "sky": [
    "#0f1424",
    "#3a2f5c"
   ],
   "land": [
    "#20243a",
    "#151829",
    "#0a0c16"
   ],
   "glow": "#c9b8ff",
   "kind": "city",
   "acc": "#8f6bff"
  }
 },
 {
  "id": "hexware-free-trial",
  "title": "Hexware: Thirty-Day Free Trial",
  "genre": "Small-town witchcraft comedy",
  "tagline": "You tapped I AGREE to kill a leaf blower. Section 14C had other plans.",
  "background": "Harlan Falls, Ohio. Dale Kowalczyk, fifty-eight, has owned Kowalczyk Auto & Tire on Main Street for twenty-six years. One Saturday at 6:58 a.m. he downloaded Hexly, a wish app from Crone & Co., three witches who work out of the basement of the old Methodist church, and wished his neighbor Gary's leaf blower dead. The terms of service had a Reciprocal Balance Provision: a Perspective Adjustment for the thirty-day free trial. Dale woke up as a woman of about forty-five and has spent a month living it, at the shop, at home with Barb and at the bowling alley as his own 'cousin Donna'.",
  "firstAction": "Resume the story from where it stops.",
  "objective": "Pick a Hexly plan before 6:58 tomorrow morning, and find out what Barb and Gary wished for before the provisions collide.",
  "victory": "Dale makes a choice he can live with, the household wishes are sorted out without anyone getting hurt, and Crone & Co. honors the deal.",
  "defeat": "The trial runs out with nothing chosen and the stacked wishes land badly on Dale, Barb or Gary.",
  "instructions": "Magic in this world is code, pattern and intent. Witches write spells that run on ordinary tech: smart bulbs, speakers, glasses, phones, chips. A spell cares what its author meant, not what the paperwork says. Every working has a cost and a way back, and the people who wrote it want to be paid and respected. Keep the tone grounded and humane: the transformation is a plot problem and a lens on how people get treated, never a joke at the hero's expense and never sexual. Everyone in the story is an adult. Real places are fine; keep real companies out of it. This one is a warm comedy. Crone & Co. is Marisol Ortega (CEO, pointed hat worn like a ball cap), Agnes Pruitt (81, CFO and lawyer, Gary's aunt) and Tamsin (developer, green hair, headphones), plus Pyewacket, a gray cat who runs support chat. The app's tone is chipper startup; the witches mean well but read the fine print literally.",
  "style": "Dry, affectionate small-town comedy in past tense, third person, with sharp dialogue and Midwestern understatement.",
  "art": "Warm Midwest small-town morning, cozy illustrated style, autumn colors, a purple glow from a phone screen.",
  "narration": "third",
  "tense": "past",
  "hideObjective": false,
  "skills": [
   "Wrenching",
   "Fine Print",
   "Stubborn",
   "Neighborly"
  ],
  "chars": [
   {
    "name": "Dale Kowalczyk",
    "desc": "A stubborn, capable mechanic and Lug Nuts bowler, twenty-nine days into a body that isn't his, who has started noticing how other people get talked to.",
    "skills": {
     "Wrenching": 4,
     "Fine Print": 1,
     "Stubborn": 4,
     "Neighborly": 2
    },
    "items": [
     "Phone with Hexly",
     "Printed terms of service",
     "Coveralls with a TYLER patch",
     "Twelve-pound bowling ball"
    ]
   }
  ],
  "lore": [
   {
    "name": "Barb",
    "type": "character",
    "note": "Dale's wife of thirty-one years. Reads every contract. Has an active Hexly account and won't say what she wished for."
   },
   {
    "name": "Gary Pruitt",
    "type": "character",
    "note": "The neighbor with the leaf blower, which Dale fixed out of spite so it runs at half the noise. Just did something stupid with an app."
   },
   {
    "name": "Crone & Co.",
    "type": "faction",
    "note": "Three witches running a wish-app startup in the basement of the old First Methodist Church on Elm. Office hours 10 to 4."
   },
   {
    "name": "Pyewacket",
    "type": "character",
    "note": "A large gray cat who answers Hexly support chat, with sarcasm."
   },
   {
    "name": "Kowalczyk Auto & Tire",
    "type": "place",
    "note": "Dale's shop on Main Street, where customers keep asking for the mechanic."
   },
   {
    "name": "Section 14C",
    "type": "item",
    "note": "The Reciprocal Balance Provision. Every wish has a cost, set by the Service, not subject to appeal."
   }
  ],
  "tracked": [
   {
    "name": "Hours until the trial ends",
    "type": "number",
    "start": 24,
    "shown": true,
    "min": 0,
    "max": 48,
    "desc": "Hours left before 6:58 a.m., when Dale must pick Revert, Extend or the Family Plan.",
    "update": ""
   },
   {
    "name": "Plan chosen",
    "type": "text",
    "start": "Not yet",
    "shown": true,
    "min": null,
    "max": null,
    "desc": "Which Hexly plan Dale picked, if any.",
    "update": ""
   }
  ],
  "storySoFar": "At 6:58 one Saturday, Dale Kowalczyk downloaded Hexly, wished Gary Pruitt's leaf blower dead and tapped I AGREE without reading. The blower died, and Dale woke up as a woman. Barb read the terms: Section 14C, a Perspective Adjustment for the thirty-day free trial. Pyewacket the support cat sent him to Crone & Co. in the church basement, where Marisol, Agnes Pruitt (Gary's aunt) and Tamsin said the spell can't be broken early without the balance landing on someone else. For a month Dale kept the shop running while customers asked for 'the mechanic', bowled as cousin Donna and won the league a 236, fixed Gary's leaf blower so it runs quieter, and started seeing how Barb and other women had been treated all along. On day twenty-nine the app offered three plans. Then it noted that another member of the household has an active Hexly account.",
  "resumeText": "On day twenty-nine, at 6:58 a.m., Dale’s phone buzzed on the nightstand.\n\nYour Hexly Free Trial ends tomorrow! Choose your plan to continue your magical journey:\n\n[ Revert: Return to your original form. Your wish will also be reversed. ]\n\n[ Extend: Keep your current form for another 30 days. Your wish stays granted. ]\n\n[ Upgrade to Family Plan: Share the magic with up to 5 household members! ]\n\nDale sat up in bed and read it twice.\n\n“Your wish will also be reversed,” he said out loud. Barb stirred next to him. “If I go back, the leaf blower goes back.”\n\n“You fixed it, though,” Barb mumbled into her pillow.\n\n“The fix might not count. Magic doesn’t care about carburetors.”\n\nHe scrolled down. Below the buttons, in smaller gray text, was a line he almost missed.\n\nNote: Another member of your household has an active Hexly account. Reciprocal Balance Provisions may interact.\n\nDale turned slowly and looked at his wife.\n\nBarb had opened one eye. She was very, very carefully not looking at him.\n\n“Barb,” Dale said. “What did you wish for?”\n\nBarb pulled the comforter up to her chin. “Section fourteen, subsection C,” she said. “It’s not subject to appeal.”\n\nDownstairs, someone started pounding on the front door. Dale went to the window. Gary Pruitt stood on the porch in his bathrobe, holding his phone out in front of him like it had bitten him.\n\n“Dale!” he yelled up at the window. “Is your cousin around? I think I did something stupid with an app!”\n\nBehind Dale, under the comforter, Barb started to laugh.\n\nDale looked at the three buttons glowing on his screen. He had until 6:58 tomorrow morning to pick one.",
  "look": {
   "sky": [
    "#f2c38b",
    "#8fb3d9"
   ],
   "land": [
    "#9c6b3c",
    "#6f4a2a",
    "#3e2a18"
   ],
   "glow": "#fff1d6",
   "kind": "forest",
   "acc": "#8e5bd6"
  }
 },
 {
  "id": "hexware-cold-boot",
  "title": "Hexware: Cold Boot",
  "genre": "Techno-witch espionage",
  "tagline": "You came to steal a witch's chip. Her ward erased you from your own employer.",
  "background": "Hillsboro and the Silicon Forest, now. Nik Varga, an Army veteran, has spent eleven years as a fixer for Aurex Dynamics, recovering 'misappropriated property'. His target was Dr. Imani Castellanos, a witch and former Aurex principal engineer who lays down spells as chip patterns: ritual circuits. When Varga plugged her quartz-bound ward die into a forensic imager, it cold-booted him: a full biometric rewrite, the furthest a body can travel and stay alive. He woke as a woman. Aurex's face, voice and gait systems no longer know him, and his handler Sorensen has written him off. Aurex still holds five more dies built for identity remapping, in the vault in Fab 3.",
  "firstAction": "Resume the story from where it stops.",
  "objective": "Keep Imani out of Aurex's hands, get into the Fab 3 vault, and take back the five remapping dies and the reversal wafer.",
  "victory": "The remapping dies are out of Aurex's reach, Imani is safe, and the reversal structure is in Varga's hands to use or not.",
  "defeat": "Imani is captured, Varga is caught or killed, or Aurex packages the remapping dies.",
  "instructions": "Magic in this world is code, pattern and intent. Witches write spells that run on ordinary tech: smart bulbs, speakers, glasses, phones, chips. A spell cares what its author meant, not what the paperwork says. Every working has a cost and a way back, and the people who wrote it want to be paid and respected. Keep the tone grounded and humane: the transformation is a plot problem and a lens on how people get treated, never a joke at the hero's expense and never sexual. Everyone in the story is an adult. Real places are fine; keep real companies out of it. Varga knows Aurex's playbook, staff and security because he helped build it, but his body no longer moves the way his training expects. Imani is honest, exhausted and brilliant. Aurex is a fictional company; keep action tense and grounded.",
  "style": "Lean espionage thriller in past tense, third person, precise and physical, with dry humor under pressure.",
  "art": "Pacific Northwest tech corridor at dawn, light rail and glowing fabs, moody cinematic realism, teal and amber.",
  "narration": "third",
  "tense": "past",
  "hideObjective": false,
  "skills": [
   "Tradecraft",
   "Fieldwork",
   "Ritual Circuits",
   "Read People"
  ],
  "chars": [
   {
    "name": "Nik Varga",
    "desc": "An ex-Army corporate fixer with eleven years at Aurex, now in a woman's body none of Aurex's systems have ever enrolled, still relearning how to move.",
    "skills": {
     "Tradecraft": 4,
     "Fieldwork": 3,
     "Ritual Circuits": 0,
     "Read People": 3
    },
    "items": [
     "Knife",
     "Work phone (locked to old face)",
     "Cinched tactical belt",
     "Guard schedule, from memory"
    ]
   }
  ],
  "lore": [
   {
    "name": "Imani Castellanos",
    "type": "character",
    "note": "Witch and former Aurex engineer who builds wards as chips. Built the cold boot for herself and never used it."
   },
   {
    "name": "Sorensen",
    "type": "character",
    "note": "Varga's handler at Aurex. Never uses his first name. Thinks Varga is dead or turned."
   },
   {
    "name": "Delgado",
    "type": "character",
    "note": "An Aurex recovery agent who worked a job with Varga in Phoenix."
   },
   {
    "name": "Aurex Dynamics",
    "type": "faction",
    "note": "A chip company that wants identity remapping: making people unrecognizable on command."
   },
   {
    "name": "Fab 3 vault",
    "type": "place",
    "note": "Holds five remapping dies and the only working reversal wafer, behind three badge readers, a mantrap, face checks and a guard station."
   },
   {
    "name": "Ward pendant",
    "type": "item",
    "note": "A quartz wedge bound in copper wire with a USB-C base, holding the protective die that cold-booted Varga."
   }
  ],
  "tracked": [
   {
    "name": "Aurex alert",
    "type": "number",
    "start": 4,
    "shown": true,
    "min": 0,
    "max": 10,
    "desc": "How hard Aurex is hunting Imani, from 0 to 10.",
    "update": ""
   },
   {
    "name": "Remapping dies taken back",
    "type": "number",
    "start": 0,
    "shown": true,
    "min": 0,
    "max": 5,
    "desc": "Of the five dies in the Fab 3 vault.",
    "update": ""
   }
  ],
  "storySoFar": "Nik Varga broke into Dr. Imani Castellanos's house on Orenco Station Loop at 2:14 a.m. to recover a ritual circuit for Aurex. He plugged the quartz ward pendant into his imager and it cold-booted him: he woke on the floor as a woman, with Imani watching. When Sorensen called, Aurex's voice match failed and the line went dead. Imani warned a recovery team was coming, and they slipped out the back as two SUVs arrived. Delgado's gait scanner swept right past Varga. On the 5:47 a.m. Blue Line, Imani explained that she is a witch who lays spells into silicon, that Aurex wanted identity remapping, and that she refused but they built the test dies anyway. Five sit in the Fab 3 vault, along with the only working reversal wafer. Varga wrote that vault's guard schedule.",
  "resumeText": "Varga thought about Sorensen’s voice on the phone. Who is this? He thought about how easy it had been. One drive. One flash of light. He’d gone from a man with a name, a bank account, a pension and eleven years of reputation to a stranger in loose boots on a commuter train. If Aurex had five more of those things and a reason, they could do it to anyone they wanted. A senator. A journalist. A union organizer. A whole room of people.\n\n“Can it be reversed?” he asked. “Honestly.”\n\n“Honestly? Yes. The rewrite stores your original pattern, in case the bearer wants to come home. Every ward I build has a way back.” She paused. “But the reversal key isn’t in this die. I didn’t have time to fab it. The only working reversal structure I know of is on a test wafer in the same vault.”\n\n“In Fab 3.”\n\n“Behind three badge readers, a mantrap, face verification, and a guard station you probably have the schedule for.”\n\nHe did. He’d written it.\n\nThe train slowed coming into Beaverton Transit Center. Outside the window, a black SUV idled at the curb, and two people stood by the station doors with tablets in their hands, sweeping the platform.\n\nCastellanos went very still. “They’re not looking for you,” she murmured. “They’re looking for me.”\n\nVarga looked at the agents, at their tablets, at the doors that would open in about forty seconds. He looked at the woman beside him, who had built the thing that erased him and had been too honest to use it on herself.\n\nThen he looked down at his hands, smaller now, steady, the knuckle scar still pale across them.\n\n“Then we get off one stop early,” he said, standing, already moving toward the rear car, already adjusting his stride without thinking about it. “And you’re going to tell me everything you know about that vault.”",
  "look": {
   "sky": [
    "#1d3b4a",
    "#d99a5b"
   ],
   "land": [
    "#2a3b40",
    "#1c282c",
    "#0f1719"
   ],
   "glow": "#ffd9a3",
   "kind": "city",
   "acc": "#3fb7a6"
  }
 },
 {
  "id": "ghost-signal",
  "title": "Ghost Signal",
  "genre": "Deep-sea sci-fi thriller",
  "tagline": "Module C was flooded and sealed six years ago. Tonight someone inside it is asking for you by name.",
  "background": "Thalassa Station sits on the floor of the Kermadec Trench, four kilometers down, a ring of pressure modules mining vent minerals for the Meridian Consortium. Twenty-two people live there. Six years ago Module C breached during a quake; the four researchers inside were declared lost and the module was sealed and left. You are the station's systems engineer. Three nights ago the dead module started drawing power, and an hour ago it sent a text-only message to your terminal.",
  "firstAction": "Resume the story from where it stops.",
  "objective": "Find out what is alive in Module C and why it knows you, before the Consortium's relief sub arrives in three days and sterilizes the station.",
  "victory": "The truth about Module C is known and the crew gets out alive, with the evidence.",
  "defeat": "The hero dies, the station is lost, or the Consortium buries the truth along with the crew.",
  "instructions": "Hard-ish science fiction: pressure, cold, air and power are always real constraints. The deep is beautiful and indifferent. Keep the mystery grounded and reveal it slowly; what is in Module C is strange but has its own logic. Everyone aboard is an adult professional with their own reasons. No gore for its own sake.",
  "style": "Tense, claustrophobic present-tense prose with clean technical detail and quiet dread.",
  "art": "Deep-sea research station interior, blue-green emergency light, bioluminescence outside thick viewports, cinematic sci-fi painting.",
  "narration": "second",
  "hideObjective": true,
  "skills": [
   "Systems",
   "Dive",
   "Nerve",
   "Persuade"
  ],
  "chars": [
   {
    "name": "Rhea Okonkwo-Lind",
    "desc": "Thalassa's systems engineer, three years on station. You signed off on the seals on Module C, and you never stopped wondering about the last log from inside.",
    "skills": {
     "Systems": 4,
     "Dive": 2,
     "Nerve": 3,
     "Persuade": 1
    },
    "items": [
     "Diagnostic tablet",
     "Master service key",
     "Thermal flask of coffee",
     "Hand torch"
    ]
   },
   {
    "name": "Tomas Reyes",
    "desc": "Station saturation diver. You knew two of the Module C crew and you volunteered to cut the seals years ago; they said no.",
    "skills": {
     "Systems": 1,
     "Dive": 4,
     "Nerve": 3,
     "Persuade": 2
    },
    "items": [
     "Dive knife",
     "Rebreather",
     "Photo of the old crew"
    ]
   },
   {
    "name": "Dr. Ines Halloway",
    "desc": "Station doctor and the Consortium's quiet eyes aboard. You have orders about Module C you were told never to open.",
    "skills": {
     "Systems": 2,
     "Dive": 1,
     "Nerve": 2,
     "Persuade": 4
    },
    "items": [
     "Med kit",
     "Sealed Consortium orders",
     "Sedative injector"
    ]
   }
  ],
  "lore": [
   {
    "name": "Thalassa Station",
    "type": "place",
    "note": "A ring of pressure modules four kilometers down in the Kermadec Trench. Twenty-two crew."
   },
   {
    "name": "Module C",
    "type": "place",
    "note": "The research module that breached six years ago and was sealed with four people inside. Now drawing power."
   },
   {
    "name": "Commander Abebe",
    "type": "character",
    "note": "Station commander. Careful, tired, a month from rotation, and not eager to make waves with the Consortium."
   },
   {
    "name": "Meridian Consortium",
    "type": "faction",
    "note": "Owns the station. Its relief sub arrives in three days with a \"decontamination\" team."
   }
  ],
  "tracked": [
   {
    "name": "Hours until the relief sub",
    "type": "number",
    "start": 72,
    "shown": true,
    "min": 0,
    "max": 72,
    "desc": "Time before the Consortium team docks.",
    "update": ""
   },
   {
    "name": "Module C power draw",
    "type": "number",
    "start": 3,
    "shown": true,
    "min": 0,
    "max": 100,
    "desc": "Kilowatts the sealed module is pulling, and rising.",
    "update": ""
   }
  ],
  "storySoFar": "Three nights ago, Module C, sealed and flooded for six years, began drawing power from Thalassa's main bus. Commander Abebe logged it as a sensor fault. You traced the draw to the module's old research core, which should be scrap. Dr. Halloway asked you, too casually, to leave it alone. Then the Consortium moved up its relief sub by a week and added a decontamination team to the manifest. Tonight, alone in the systems bay during the night shift, your terminal chimed with a message routed from Module C.",
  "resumeText": "The systems bay hums the way it always does at 0300, a low chord of pumps and fans that you stopped hearing in your first month. Outside the viewport, the trench is black except for a slow drift of marine snow caught in the floodlight.\n\nYour terminal chimes again.\n\nYou read the line for the third time, because the first two times your brain refused it.\n\n> RHEA. THE SEALS ARE HOLDING. THANK YOU FOR DOING THEM PROPERLY.\n\nNobody aboard calls you Rhea on a terminal. Station protocol is surname and role. The routing header says MOD-C/CORE-02, a node you personally isolated and tagged as dead six years ago, the week after the quake.\n\nYou check the bus. Module C is pulling 3.4 kilowatts, up from 2.9 an hour ago. You check the camera feeds. The old Module C cameras show black water and a hatch rimmed with rust-red growth that was not there last inspection.\n\nYour hand hovers over the keyboard. Every procedure you know says to log this and wake the commander. Every instinct you have says that if you wake the commander, he will call the Consortium, and the Consortium is already coming with a team that has the word decontamination in its name.\n\nYou type: Who is this?\n\nThe cursor blinks for a long time. Somewhere in the ring, a pressure door cycles with a heavy thud.\n\n> YOU KNOW WHO WAS IN HERE. FOUR OF US. ONE OF US IS STILL TALKING. COME TO THE C-RING AIRLOCK AT 0400. COME ALONE. DO NOT TELL HALLOWAY. SHE HAS ALREADY TOLD THEM WE ARE AWAKE.\n\nBehind you, the bay door slides open, and Dr. Halloway steps in holding two cups of coffee, smiling like she just happened to be passing.\n\n\"Couldn't sleep either?\" she says, and her eyes go straight to your screen.",
  "look": {
   "sky": [
    "#021622",
    "#0b3a4d"
   ],
   "land": [
    "#08303d",
    "#05202a",
    "#021016"
   ],
   "glow": "#7ff3e0",
   "kind": "sea",
   "acc": "#e05a3f"
  }
 },
 {
  "id": "cartographers-debt",
  "title": "The Cartographer's Debt",
  "genre": "Age-of-sail adventure",
  "tagline": "Your father drew a map of an island that isn't there. Now three ships want it, and his creditors want you.",
  "background": "1891, in the fictional Sundering Archipelago, a long chain of reefs and volcanic islands that the great trading companies have fought over for a century. Your father, Aldous Vane, was the finest chartmaker in the port city of Calloway, until he drowned last spring and left behind a mountain of debt and one unfinished chart: an island called Ashmere, drawn where every other map shows open sea. Since the funeral, a company clerk, a privateer captain and a quiet scholar have all tried to buy it. Tonight someone stopped asking.",
  "firstAction": "Resume the story from where it stops.",
  "objective": "Reach Ashmere, learn what your father found there, and pay off the debt before the Saltmark Company takes everything.",
  "victory": "Ashmere is found, its secret is understood and kept out of the wrong hands, and the Vane debt is settled.",
  "defeat": "The hero dies, the chart is lost to a rival, or the debt lands the hero in Calloway's debtors' prison.",
  "instructions": "Swashbuckling but grounded: weather, tides, provisions and money matter. The world is fictional, so invent freely, but keep the period feel (sail, steam just arriving, oil lamps, pistols that misfire). Rivals are clever and have reasons. Romance can exist between adults but stays off the page. Combat is fast and dangerous.",
  "style": "Brisk, colorful adventure prose with salt and humor, in the tradition of classic sea stories, present tense.",
  "art": "Age-of-sail harbor and tropical islands, golden-hour oil painting, tall ships, old maps.",
  "narration": "second",
  "hideObjective": true,
  "skills": [
   "Seamanship",
   "Charts",
   "Swordplay",
   "Silver Tongue"
  ],
  "chars": [
   {
    "name": "Mira Vane",
    "desc": "Aldous Vane's daughter and apprentice. You can read a coastline from a ship's rail and you can tell when a chart is lying. You have eleven silver crowns to your name.",
    "skills": {
     "Seamanship": 2,
     "Charts": 4,
     "Swordplay": 2,
     "Silver Tongue": 2
    },
    "items": [
     "The Ashmere chart",
     "Brass dividers",
     "Father's pocket compass"
    ]
   },
   {
    "name": "Jonah Vane",
    "desc": "Aldous's son, who ran away to sea at fifteen and came home for the funeral a bosun with scarred hands. You never learned the trade, but you know ships.",
    "skills": {
     "Seamanship": 4,
     "Charts": 1,
     "Swordplay": 3,
     "Silver Tongue": 1
    },
    "items": [
     "Cutlass",
     "Bosun's whistle",
     "The Ashmere chart"
    ]
   }
  ],
  "lore": [
   {
    "name": "Calloway",
    "type": "place",
    "note": "A busy free port of tile roofs, chandleries and gambling dens."
   },
   {
    "name": "Saltmark Company",
    "type": "faction",
    "note": "The trading company that holds Aldous Vane's debts. Its clerk, Mr. Pell, is polite and relentless."
   },
   {
    "name": "Captain Isadora Flint",
    "type": "character",
    "note": "A privateer with a fast brig, the Corvina, and an offer that sounds generous."
   },
   {
    "name": "Dr. Osei Marrow",
    "type": "character",
    "note": "A soft-spoken naturalist who knew Aldous and seems to know more about Ashmere than he admits."
   },
   {
    "name": "Ashmere",
    "type": "place",
    "note": "An island on Aldous's last chart, where every other map shows open water."
   }
  ],
  "tracked": [
   {
    "name": "Debt owed",
    "type": "number",
    "start": 400,
    "shown": true,
    "min": 0,
    "max": 10000,
    "desc": "Silver crowns the Vane family owes the Saltmark Company.",
    "update": ""
   },
   {
    "name": "Days until the debt is due",
    "type": "number",
    "start": 30,
    "shown": true,
    "min": 0,
    "max": 60,
    "desc": "After that, debtors' prison.",
    "update": ""
   }
  ],
  "storySoFar": "Aldous Vane drowned in the spring and left his child a shop full of instruments, 400 crowns of debt to the Saltmark Company and one strange chart showing an island called Ashmere. Mr. Pell of Saltmark offered to forgive the debt for the chart. Captain Isadora Flint offered passage and a share. Dr. Osei Marrow offered only a warning: your father was not careless, and he did not drown by accident. You said no to all three. Tonight you came home to find the shop's door forced.",
  "resumeText": "The door of Vane & Child, Chartmakers, hangs open on one hinge, and the bell above it gives a cracked little ring when the night wind moves it.\n\nInside, the shop looks as if a storm came through on purpose. Drawers are pulled and upended. Your father's rolled charts lie unspooled across the floor like shed skins. The big brass orrery he loved has been knocked off its stand, and one of its little planets rolls in a slow circle by your boot.\n\nWhoever did this was looking for one thing, and they did not find it, because it is sewn into the lining of your coat.\n\nYou hear the creak a moment too late. A man steps out of the back room with a lantern shuttered to a sliver and a short, ugly pistol in his other hand. He wears a sailor's jacket and a company man's boots.\n\n\"Evening,\" he says. \"You'll be the heir. Let's not make a mess of it. The chart, and I go.\"\n\nOver his shoulder, through the back window, you can see the harbor: the lamps of the Corvina riding at anchor, and beyond her, a Saltmark cutter that was not there this afternoon, running without lights.\n\nDown the street, the watch bell starts to ring, three short and one long. Fire.\n\nYou smell the smoke a heartbeat later, coming from the direction of the harbor, where Dr. Marrow keeps his rooms above the ropewalk.\n\nThe man with the pistol hears it too. His eyes flick to the window, just for a second.",
  "look": {
   "sky": [
    "#f4b860",
    "#3f6e9c"
   ],
   "land": [
    "#2f5a4a",
    "#1f3f35",
    "#13261f"
   ],
   "glow": "#ffe6b0",
   "kind": "sea",
   "acc": "#c2412d"
  }
 },
 {
  "id": "saltgrass-station",
  "title": "Saltgrass Station",
  "genre": "Weird western",
  "tagline": "The railroad stops at Saltgrass because nobody will lay track past the white flats. Something out there just bought a ticket.",
  "background": "1878, the end of the line in a dry basin territory. Saltgrass is a water stop, a telegraph office, a saloon and a dozen families at the edge of the White Flats, a salt pan where compasses spin, sound carries wrong and survey teams don't come back. The railroad wants to cross it. The Shoshoni and the old prospectors say don't. Trinity Hale keeps the station, the telegraph and the peace, more or less, because nobody else would.",
  "firstAction": "Resume the story from where it stops.",
  "objective": "Find out what the stranger from the flats wants with Saltgrass, and decide whether the railroad crosses the White Flats.",
  "victory": "The town survives, the truth of the flats is understood, and the railroad question is settled in a way the hero can live with.",
  "defeat": "The hero dies, Saltgrass is abandoned or destroyed, or the flats swallow the town.",
  "instructions": "A western with one foot in the uncanny: the strange stays at the edge of the frame and is never fully explained. Respect the region's Native peoples: write them as people with their own knowledge and politics, not mystic props. Gunfights are rare, fast and costly. Weather and water matter.",
  "style": "Spare, sun-bleached past tense prose, third person, with long silences, laconic dialogue and sudden violence.",
  "art": "Weird western, white salt flats under a huge sky, a lonely railroad water tower, painterly and eerie, dusk light.",
  "narration": "third",
  "tense": "past",
  "hideObjective": true,
  "skills": [
   "Gun",
   "Ride",
   "Read Sign",
   "Talk Down"
  ],
  "chars": [
   {
    "name": "Trinity Hale",
    "desc": "Stationmaster, telegrapher and acting marshal of Saltgrass. A war widow who keeps a ledger of every debt in town and a rifle under the counter.",
    "skills": {
     "Gun": 3,
     "Ride": 2,
     "Read Sign": 2,
     "Talk Down": 4
    },
    "items": [
     "Winchester rifle",
     "Telegraph key",
     "The station ledger",
     "Brass spyglass"
    ]
   },
   {
    "name": "Eli Two-Rivers",
    "desc": "A Shoshoni tracker who guided the last survey team onto the flats and walked back alone. Nobody has asked you what you saw, and you haven't offered.",
    "skills": {
     "Gun": 2,
     "Ride": 4,
     "Read Sign": 4,
     "Talk Down": 1
    },
    "items": [
     "Spencer carbine",
     "Good horse named Juniper",
     "Survey team's compass"
    ]
   }
  ],
  "lore": [
   {
    "name": "Saltgrass",
    "type": "place",
    "note": "End-of-line water stop: station, telegraph, the Ladder saloon, a chapel and a dozen families."
   },
   {
    "name": "White Flats",
    "type": "place",
    "note": "A vast salt pan where compasses spin and sound carries wrong. Survey teams don't come back."
   },
   {
    "name": "Mr. Calder",
    "type": "character",
    "note": "The railroad's agent, impatient and well armed, waiting for a survey report that never came."
   },
   {
    "name": "The stranger",
    "type": "character",
    "note": "A man in a clean gray suit who walked in off the flats at noon with no horse, no water and no sunburn."
   }
  ],
  "tracked": [
   {
    "name": "Town nerve",
    "type": "number",
    "start": 6,
    "shown": true,
    "min": 0,
    "max": 10,
    "desc": "How steady Saltgrass is, from 0 (everyone leaves) to 10.",
    "update": ""
   }
  ],
  "storySoFar": "Three weeks ago the railroad sent a survey team across the White Flats with Eli Two-Rivers guiding. Only Eli came back, and he won't say what happened. Mr. Calder, the railroad's agent, has been wiring the company daily and drinking at the Ladder nightly. Today at noon a man in a clean gray suit walked into town from the flats on foot, paid in old gold coin for a room and a ticket on Thursday's train, and asked Trinity Hale for the survey team's names.",
  "resumeText": "The telegraph started chattering a little after sundown, and Trinity Hale knew before she reached the key that it was wrong.\n\nIt came in clean, a steady hand, faster than the operator at Carson had ever sent. But the line east had been down since the dust storm on Sunday. She'd walked out and seen the pole lying on its side herself.\n\nShe copied it anyway, pencil scratching in the lamplight.\n\nSURVEY TEAM ALIVE STOP CAMP AT THE BONE SPRING STOP DO NOT SEND THE TRAIN STOP DO NOT LET HIM BOARD STOP\n\nIt was signed with the name of the survey's chief engineer, a careful little man named Whitlock who had been gone twenty-two days.\n\nTrinity sat back. Through the station window she could see the Ladder's yellow windows and, on its porch, the stranger in the gray suit, sitting very still with his hat on his knee, looking out at the flats as the last light went off them like a tide.\n\nHe turned his head and looked straight at the station. At her.\n\nBehind her, the door opened. Eli Two-Rivers came in out of the dark with dust on his boots and his carbine in his hand, and for the first time in three weeks, he spoke first.\n\n\"Bone Spring is a day's ride in,\" he said quietly. \"There is no water there anymore. I saw it go dry.\"\n\nOut on the porch of the Ladder, the stranger stood, put on his hat and started walking toward the station.",
  "look": {
   "sky": [
    "#f0d9b5",
    "#7a5c8a"
   ],
   "land": [
    "#e8e2d4",
    "#b9ad95",
    "#6b5d48"
   ],
   "glow": "#fff7e6",
   "kind": "desert",
   "acc": "#a33b2b"
  }
 },
 {
  "id": "lantern-bakery",
  "title": "The Lantern Bakery",
  "genre": "Cozy fantasy",
  "tagline": "You inherited a bakery where the bread rises with moonlight. The guild inspector arrives at dawn.",
  "background": "Pellbrook is a canal town of bridges, cats and small magic, where hedge-witches sell weather charms and the river spirit gets a loaf every solstice. Your great-aunt Odile ran the Lantern Bakery for fifty years. Her bread rose by the light of a bound star-lantern in the oven, and her customers came for more than breakfast: a roll for courage, a bun for remembering. She left you the bakery, the lantern and a recipe book written half in code. The lantern has gone dim, and the Bakers' Guild wants the shop for a chain of perfectly ordinary bakeries.",
  "firstAction": "Resume the story from where it stops.",
  "objective": "Rekindle the star-lantern and pass the Guild inspection, so the Lantern Bakery stays yours and stays magic.",
  "victory": "The lantern burns bright, the bakery passes inspection, and Pellbrook keeps its favorite shop.",
  "defeat": "The lantern goes out for good, or the Guild takes the bakery.",
  "instructions": "Low stakes, high warmth. Magic is homey and specific: recipes, favors, the moods of ovens and rivers. Conflicts are solved with cleverness, kindness and good baking more than force. Neighbors have small, real problems. Nothing grim; danger is mostly social and the occasional grumpy spirit.",
  "style": "Warm, gently funny present-tense prose full of smells, textures and small kindnesses.",
  "art": "Cozy fantasy canal town bakery at night, warm lantern light, storybook watercolor, cats on windowsills.",
  "narration": "second",
  "hideObjective": true,
  "rollsOff": true,
  "skills": [
   "Baking",
   "Hedge Magic",
   "Kindness",
   "Wits"
  ],
  "chars": [
   {
    "name": "Juniper Ashby",
    "desc": "Odile's grand-niece, a city pastry cook who moved to Pellbrook with one suitcase. You can laminate dough in your sleep and you are still learning what the oven means when it sighs.",
    "skills": {
     "Baking": 4,
     "Hedge Magic": 1,
     "Kindness": 3,
     "Wits": 2
    },
    "items": [
     "Aunt Odile's recipe book",
     "Brass oven key",
     "Flour-dusted apron"
    ]
   },
   {
    "name": "Bram Hollis",
    "desc": "Odile's longtime apprentice, gruff and big-handed, who expected to inherit and is trying very hard not to resent that you did.",
    "skills": {
     "Baking": 3,
     "Hedge Magic": 3,
     "Kindness": 1,
     "Wits": 2
    },
    "items": [
     "Proving basket",
     "Odile's old cat, Biscuit (who allows it)"
    ]
   }
  ],
  "lore": [
   {
    "name": "Pellbrook",
    "type": "place",
    "note": "A canal town of bridges, cats and small magic."
   },
   {
    "name": "Biscuit",
    "type": "character",
    "note": "Odile's enormous orange cat, who seems to understand the recipe book better than anyone."
   },
   {
    "name": "Inspector Greaves",
    "type": "character",
    "note": "The Bakers' Guild inspector: exacting, humorless, and secretly fond of cardamom."
   },
   {
    "name": "The star-lantern",
    "type": "item",
    "note": "A bound fallen star in a brass lantern in the oven. It has been dimming since Odile died."
   },
   {
    "name": "Old Merrow",
    "type": "character",
    "note": "The river spirit, owed a loaf every solstice. The solstice was last week, and nobody brought one."
   }
  ],
  "tracked": [
   {
    "name": "Lantern glow",
    "type": "number",
    "start": 2,
    "shown": true,
    "min": 0,
    "max": 10,
    "desc": "How bright the star-lantern burns, from 0 (out) to 10.",
    "update": ""
   },
   {
    "name": "Neighbors won over",
    "type": "number",
    "start": 1,
    "shown": true,
    "min": 0,
    "max": 12,
    "desc": "Pellbrook folk who will vouch for the bakery at inspection.",
    "update": ""
   }
  ],
  "storySoFar": "You arrived in Pellbrook a week ago to take over the Lantern Bakery. Bram, Odile's apprentice, showed you the ovens with the air of a man handing over his own kitchen. Your first loaves came out flat and gray, and the star-lantern behind the oven door has been fading a little each night. Today a letter came from the Bakers' Guild: Inspector Greaves will visit at dawn, and any bakery that fails will be sold to the Guild. Tonight you finally cracked the first page of Odile's coded recipe book.",
  "resumeText": "It is nearly midnight, and the Lantern Bakery smells of cold ovens and old cinnamon.\n\nYou sit at the long flour-scarred table with Aunt Odile's recipe book open under a candle, and for the first time the cramped little symbols in the margins make sense. They aren't measurements. They're moon phases, and next to each one, in Odile's spiky hand, a name.\n\nRye for the Tanner girl, waning gibbous, when she's brave enough to ask.\nHoney cake for Old Merrow, solstice, never miss it.\nStar-bread: only when the lantern is hungry. Feed it with something given freely.\n\nBehind the oven door, the star-lantern gives a faint, tired flicker, the color of a candle seen through fog.\n\nBiscuit, Odile's enormous orange cat, jumps onto the table, sits squarely on the page about Old Merrow and stares at you.\n\n\"The solstice was last week,\" you say slowly. \"Nobody brought the river its cake.\"\n\nFrom the stairs, Bram clears his throat. You didn't hear him come down. He's holding a lamp and looking at the book in your hands like he has seen it a hundred times and never been allowed to read it.\n\n\"The canal's been rising since the funeral,\" he says. \"Water's at the second step of the bridge. Merrow's sulking.\" He hesitates. \"Odile always said the lantern and the river were cousins. If one's hungry, so's the other.\"\n\nOutside, something knocks on the canal door, the one that opens straight onto the water. Three slow, wet knocks.\n\nThe inspector arrives in six hours, and the oven is still cold.",
  "look": {
   "sky": [
    "#2c2450",
    "#d98d4a"
   ],
   "land": [
    "#5a3b2e",
    "#3d281f",
    "#231712"
   ],
   "glow": "#ffd27a",
   "kind": "forest",
   "acc": "#e8a33d"
  }
 }
];

// Added in v24, written as a world file because it uses tracked values, triggers and keyword lore.
export const STARTERS_V24 = [
 {
  id: 'everything-must-go-down',
  title: 'Everything Must Go Down',
  md: `---
type: "storyloom-world"
title: "Everything Must Go Down"
genre: "Game-show dungeon comedy"
tagline: "The department store is closing forever. You are locked inside, on live television, and the exit is six floors down."
skills: ["Mayhem", "Hustle", "Showboat", "Bodge"]
scene: "city"
colors: ["#1b1030", "#6b1f4a", "#3a1d3f", "#24132b", "#0f0814", "#ffd36b", "#ff3d5a"]
art: "Lurid retro department store turned dungeon, 1970s signage, flickering neon sale banners, theatrical spotlights, dark comic-book illustration, crimson, brass and teal"
hide_objective: false
narrator: "world"
narration: "second"
tags: ["storyloom", "world"]
---
# Everything Must Go Down

## Setting
Halloran's was the grandest department store in the city until it went bankrupt in 1974. Tonight at midnight its lights came on, its doors opened, and a banner read CLOSING DOWN SALE: EVERYTHING MUST GO. Two hundred and twelve people wandered in. Then the doors sealed, the street outside turned to painted scenery, and the floor numbers began to count downward. The store has grown roots. Below the ground floor lie six impossible departments, each as big as a town, full of stock that bites. The Receivers, patient things that repossess whatever a world fails to pay for, own the building now, and they are recovering the debt by broadcasting it. The show is called Everything Must Go Down. The audience, known as the Gallery, watches from the dark above the ceiling tiles and adores a good death almost as much as a good comeback. The rules are simple. Beat a department's Floor Manager, take the brass key, ride the lift down. Anyone still on a floor at closing time is counted, priced and shelved. The only exit is at the very bottom.

## Opening
It is two minutes after midnight in the Perfumery, Floor 1. Show the player among frightened shoppers as the doors vanish, the spotlights slam on, and Lucian Spruce, the host, welcomes the Gallery from a hundred television screens. Dolores the lift reads the rules in her polite voice. A shopping trolley with one bad wheel, Wobble, rolls up and will not leave the player alone. Then the first display of tester bottles unfolds its legs. End with the player needing to act.

## Objective
Beat Madame Sillage, Floor Manager of the Perfumery, and take her brass key to the lift.

## Victory
On Floor 6 the player destroys Halloran's Ledger, which cancels the debt, and walks out of the front doors with everyone still alive in the store.

## Defeat
The player dies, is shelved as stock at closing time, or signs the Receivers' contract to become the show's new host.

## Rules
Every scene needs danger, a joke, and something to use. The threats are real and people die; the comedy comes from cheerful shop language wrapped around horror. Never mock the victims.
Floors, in order: 1 Perfumery, 2 Homewares, 3 Toys and Games, 4 Menswear, 5 Returns, 6 Layaway. The player goes down one floor at a time, only by the lift, only with that floor's brass key. Each Floor Manager has a weakness that clever play can find; brute force alone is the hard way.
Voices: Dolores the lift speaks over the tannoy, courteous and quietly on the player's side. Lucian Spruce hosts, all teeth and charm, and stirs up trouble when the show gets dull. Wobble the trolley never speaks: it squeaks, sulks, rams ankles and carries the bags.
The game itself keeps the floor, level, XP, applause and clock, and announces level-ups and badges, so never write those announcements or numbers yourself.
Loot always has a price tag with a short comic name, a use and a catch, for example "Umbrella of Modest Shelter. Stops one blow. Only opens indoors." Give loot for wins and clever ideas, one item at a time.
Monsters are stock or staff. Stock is hungry. Staff are overworked and can be bribed, reasoned with or unionised.
Mrs. Oakes keeps a tearoom on each floor. No fighting there. Tea and a true story from the player's life restore 2 or 3 health.
Other shoppers are people with names and lives, not scenery.
Hidden truth, revealed in pieces from Floor 3 on: every winner so far was tricked into signing on as staff. Lucian won forty years ago. The debt is written in a Ledger on Floor 6, and it was paid off long ago.
This is its own story with its own cast. Do not bring in characters or places from books, films or games.

## Style
Fast, vivid and darkly funny, with deadpan understatement, sharp dialogue, absurd shop signage, and sudden moments of real feeling.

## Characters
### Midge Osei
A retired school dinner lady of sixty-one, five foot nothing, banned from three supermarkets. You came in for a kettle, and you have never once backed down from a queue-jumper.
- Skills: Mayhem 4, Hustle 1, Showboat 2, Bodge 2
- Items: Steel soup ladle, Handbag with a brick in it, Tin of travel sweets

### Teo Lindqvist
A delivery rider and failing stand-up comic of twenty-seven. You ducked in to get out of the rain, and this is the biggest audience you have ever had.
- Skills: Mayhem 1, Hustle 3, Showboat 4, Bodge 1
- Items: Bicycle helmet, Insulated delivery bag, Notebook of bad jokes

### Priya Raman
A lift repair engineer of thirty-four, called out at midnight to a building that should not have power. You think Dolores is the finest machine you have ever met.
- Skills: Mayhem 2, Hustle 2, Showboat 1, Bodge 4
- Items: Heavy toolbox, Head torch, Roll of gaffer tape

## Cast
- Wobble: (companion) a battered shopping trolley with one bad wheel, loyal as a dog and just as easily offended. Never speaks.
- Dolores: (ally) the voice of the lift and the tannoy. Impeccably polite, lonely, and bound to read out whatever the Receivers write.
- Lucian Spruce: (host) the show's dazzling presenter, in a suit with the price tag still on. A winner from forty years ago who signed the wrong paper.
- Denny Okafor: (shopper) a Saturday sales assistant of twenty-two, still in uniform, so half the monsters assume he works there.
- Mrs. Oakes: (neutral) keeper of the tearoom on every floor. Pours tea, takes true stories as payment, tolerates no fighting.
- Piers Vandermeer: (rival) captain of the Platinum Members, handsome, sponsored, and happy to let others go first.
- Big Maureen: (staff) a nine-foot stockroom ogre with a clipboard, steward of the Stockroom Union.

## Factions
- The Receivers: grey, courteous repossessors who own the store and the show. They never lie, but they print the truth very small.
- The Gallery: the unseen audience above the ceiling tiles. Its applause brings gifts, and its boredom brings trouble.
- Stockroom Union: the monsters who do the lifting. No breaks since 1974, and one good offer away from a strike.
- Platinum Members: a rival team of contestants with sponsors, matching jackets and no manners.

## Tracked
- Floor (number, 1, shown, locked, 1 to 6): the department the player is on
- Level (number, 1, shown, locked, 1 to 6): the player's level
- XP (number, 0, shown, locked, 0 to 999): earned by risks that pay off, badges and Floor Managers
- Applause (number, 10, shown, locked, 0 to 100): how much the Gallery loves the player
- Minutes to closing (number, 240, shown, locked, 0 to 240): time left before the shutters fall on this floor
- Store credit (number, 20, shown, 0 to 9999): money for vending machines, bribes and staff. Update: add what is found or won, subtract what is spent.

## Triggers
### The clock
- When: every turn
- Repeat: yes
- Set: Minutes to closing - 10

### Risk pays off
- When: roll succeeds
- Repeat: yes
- Set: XP + 10
- Set: Applause + 2

### Showstopper
- When: roll critical
- Repeat: yes
- Set: XP + 5
- Set: Applause + 5

### Awkward silence
- When: roll fails
- Repeat: yes
- Set: XP + 3
- Set: Applause - 2

### Story mode progress
- When: roll free
- Repeat: yes
- Set: XP + 6
- Set: Applause + 1

### Badge for a first win
- When: situation: the player has beaten or destroyed their first monster
- Show: STAFF BADGE: Hostile Checkout. "For ending your first transaction with violence. The badge has a pin. In a pinch, so does your enemy."
- Set: Store credit + 10
- Set: XP + 10

### Badge for talking it out
- When: situation: the player has ended a dangerous confrontation by talking, bribing or joking instead of fighting
- Show: STAFF BADGE: Customer Service Voice. "For resolving a complaint without anyone being eaten. Management is baffled."
- Set: Applause + 5
- Set: XP + 10

### Badge for kindness
- When: situation: the player has risked their own safety to save another shopper
- Show: STAFF BADGE: Two for One. "For going back for somebody. Dolores asked that this one be made of real brass."
- Set: Applause + 8
- Set: XP + 10

### Badge for a terrible idea
- When: situation: the player has done something spectacularly reckless or ridiculous and survived it
- Show: STAFF BADGE: Not Covered by Warranty. "For what you just did. We have watched it nine times."
- Set: Applause + 6
- Set: XP + 5

### The union listens
- When: situation: the player has won the trust of Big Maureen or the Stockroom Union
- Show: Somewhere behind the walls, nine hundred clipboards are lowered at once. The Union has noticed you.
- Guide: The Stockroom Union will do the player one large favour, once, when it is needed most.
- Set: Applause + 5
- Set: XP + 10

### Key 1
- When: situation: the player is now holding the brass key that belonged to Madame Sillage
- Show: The Perfumery key is yours. Somewhere behind the walls, very politely, a lift begins to hum.
- Guide: The way to the lift is open, but it should not be a quiet walk. Dolores is waiting with her doors held.
- Objective: Get to the lift with the brass key and ride it down to Floor 2, Homewares.
- Set: XP + 30
- Set: Applause + 5

### Floor 2 opens
- When: situation: the player has ridden the lift down and arrived at Floor 2, Homewares
- After: Key 1
- Show: Ding. "Floor 2: Homewares. Cutlery, soft furnishings, and a family you are advised not to have dinner with. Mind the step. It minds you."
- Guide: Open on Homewares: a town of show homes under a ceiling of hanging lamps, with flocks of cutlery overhead. Show another shopper in trouble.
- Objective: Get through Homewares and take the brass key from its Floor Manager, Chef Mandoline.
- Set: Floor = 2
- Set: Minutes to closing = 240

### Key 2
- When: situation: the player is now holding the brass key that belonged to Chef Mandoline
- After: Floor 2 opens
- Show: The Homewares key is yours. Somewhere behind the walls, very politely, a lift begins to hum.
- Guide: The way to the lift is open, but it should not be a quiet walk. Dolores is waiting with her doors held.
- Objective: Get to the lift with the brass key and ride it down to Floor 3, Toys and Games.
- Set: XP + 30
- Set: Applause + 5

### Floor 3 opens
- When: situation: the player has ridden the lift down and arrived at Floor 3, Toys and Games
- After: Key 2
- Show: Ding. "Floor 3: Toys and Games. Ages three and up. We regret that nobody has checked how far up."
- Guide: Open on Toys and Games: a giant playroom where every game is real and its rules bind everyone. Let Lucian slip and hint that he was once a contestant.
- Objective: Win through Toys and Games and take the brass key from its Floor Manager, Uncle Wallop.
- Set: Floor = 3
- Set: Minutes to closing = 240

### Key 3
- When: situation: the player is now holding the brass key that belonged to Uncle Wallop
- After: Floor 3 opens
- Show: The Toys and Games key is yours. Somewhere behind the walls, very politely, a lift begins to hum.
- Guide: The way to the lift is open, but it should not be a quiet walk. Dolores is waiting with her doors held.
- Objective: Get to the lift with the brass key and ride it down to Floor 4, Menswear.
- Set: XP + 30
- Set: Applause + 5

### Floor 4 opens
- When: situation: the player has ridden the lift down and arrived at Floor 4, Menswear
- After: Key 3
- Show: Ding. "Floor 4: Menswear. Jackets are required. If you do not have a jacket, one will be made out of you."
- Guide: Open on Menswear: silent avenues of mannequins and fitting-room mirrors that show lives the player might have had. Let one mirror show past winners in staff uniform.
- Objective: Cross Menswear and take the brass key from its Floor Manager, Mr. Inseam.
- Set: Floor = 4
- Set: Minutes to closing = 240

### Key 4
- When: situation: the player is now holding the brass key that belonged to Mr. Inseam
- After: Floor 4 opens
- Show: The Menswear key is yours. Somewhere behind the walls, very politely, a lift begins to hum.
- Guide: The way to the lift is open, but it should not be a quiet walk. Dolores is waiting with her doors held.
- Objective: Get to the lift with the brass key and ride it down to Floor 5, Returns.
- Set: XP + 30
- Set: Applause + 5

### Floor 5 opens
- When: situation: the player has ridden the lift down and arrived at Floor 5, Returns
- After: Key 4
- Show: Ding. "Floor 5: Returns. Please take a ticket. Now serving number four. You are number nine million and six."
- Guide: Open on Returns: endless queues, brass grilles and people who were sent back. Someone thought lost earlier may be here. Hint that the store's debt was already paid.
- Objective: Beat the bureaucracy of the Returns department and take the brass key from its Floor Manager, Registrar Quill.
- Set: Floor = 5
- Set: Minutes to closing = 240

### Key 5
- When: situation: the player is now holding the brass key that belonged to Registrar Quill
- After: Floor 5 opens
- Show: The Returns key is yours. Somewhere behind the walls, very politely, a lift begins to hum.
- Guide: The way to the lift is open, but it should not be a quiet walk. Dolores is waiting with her doors held.
- Objective: Get to the lift with the brass key and ride it down to Floor 6, Layaway.
- Set: XP + 30
- Set: Applause + 5

### Floor 6 opens
- When: situation: the player has ridden the lift down and arrived at Floor 6, Layaway
- After: Key 5
- Show: Ding. Dolores does not speak at once. "Floor 6: Layaway. This is as far as I go. It has been a privilege to carry you."
- Guide: Open on Layaway: a dark vault of parcels waiting for owners who never came. Cornelia Halloran sits at the last till beside the Ledger. Lucian arrives with a contract and a gold pen.
- Objective: Reach Cornelia Halloran in Layaway, destroy the Ledger, and get everyone out.
- Set: Floor = 6
- Set: Minutes to closing = 240

### Level 2
- When: XP at least 40
- Show: LEVEL 2. Dolores: "Congratulations, valued customer. You have been upgraded from Browsing to Serious Enquiry." Hustle goes up.
- Set: Level = 2
- Skill: Hustle + 1

### Level 3
- When: XP at least 130
- Show: LEVEL 3. Dolores: "You now qualify for our loyalty scheme. The scheme is that we would like you to live." Mayhem goes up.
- Set: Level = 3
- Skill: Mayhem + 1

### Level 4
- When: XP at least 270
- Show: LEVEL 4. Dolores: "Your photograph is now in the staff room. Some of the staff have drawn hearts on it. Some have drawn targets." Showboat goes up.
- Set: Level = 4
- Skill: Showboat + 1

### Level 5
- When: XP at least 450
- Show: LEVEL 5. Dolores: "Management would like a word. I have told Management you are out." Bodge goes up.
- Set: Level = 5
- Skill: Bodge + 1

### Level 6
- When: XP at least 700
- Show: LEVEL 6. Dolores: "There is no level above this one. I have checked. Please go and win." Every skill goes up.
- Set: Level = 6
- Skill: Mayhem + 1
- Skill: Hustle + 1
- Skill: Showboat + 1
- Skill: Bodge + 1

### Closing bell
- When: Minutes to closing at most 60
- Show: A bell tolls through the ceiling. "Attention, shoppers. This department will be closing shortly. Please bring yourselves to the lift, or be brought to the shelves."
- Guide: The lights start going out aisle by aisle. Raise the pressure to find the key and the lift.

### Stocktake
- When: Minutes to closing at most 0
- Repeat: yes
- Guide: The shutters are down and the Stocktakers are here: tall grey figures with clicking counters who tag and shelve anyone they touch. The player must escape to the lift or be shelved.

### The Platinum Members
- When: turn 5
- Show: The screens flare gold. "And here come your Platinum Members!" The Gallery stamps its invisible feet.
- Guide: Bring in Piers Vandermeer and his matching-jacketed rivals, charming, well equipped and after the same key. They would rather use the player than fight them.

### Flash sale
- When: turn 7
- When: chance 10
- Repeat: yes
- Show: FLASH SALE! Red lights spin. "For the next few minutes only, everything on this aisle is reduced. Including, I am sorry to say, the gravity."
- Guide: A sudden flash sale changes the scene: one absurd rule of the room changes for a few minutes, bringing both a danger and an opportunity.

### Sponsor interest
- When: Applause at least 30
- Show: A silver envelope drops from the ceiling tiles. Somebody up there likes you, and would like you to wear their hat.
- Guide: A sponsor from the Gallery offers the player a useful gift in return for something embarrassing or slightly wrong. Let the player accept, haggle or refuse.

### Fan favourite
- When: Applause at least 60
- Show: The Gallery is chanting your name. They are getting it slightly wrong, but with real warmth.
- Guide: The Gallery sends down one splendid piece of loot with a comic tag and a catch. Lucian looks jealous, and a little frightened for the player.

### Dead air
- When: turn 6
- When: Applause at most 4
- Show: Somewhere above the tiles, a single slow handclap. Then a cough.
- Guide: The Gallery is bored, so Lucian livens things up by releasing something dangerous and ridiculous near the player.

### The Ledger burns
- When: situation: the player has destroyed Halloran's Ledger
- After: Floor 6 opens
- Show: PAID IN FULL. Every price tag in the building falls off at once. Far above, for the first time since 1974, the front doors open onto a real and rainy street.
- End: victory

## Lore
### Perfumery
Keywords: perfumery, madame sillage, perfume
Floor 1. Marble counters, mirrored pillars and pink fog. Tester bottles walk on wire legs and spray: rose makes you tell the truth, musk makes you brave and stupid, lavender puts you to sleep. Madame Sillage, the Floor Manager, is an empty evening gown full of living scent. Blows pass through her. Moving air, water and strong plain smells undo her. Her key hangs inside the largest bottle on the central counter.

### Homewares
Keywords: homewares, chef mandoline, show home
Floor 2. Streets of show homes with no fourth wall. Cutlery flies in flocks, rugs swallow feet, and the Perfect Family invites guests to a dinner that never ends. Chef Mandoline, the Floor Manager, is all blades, steam and wounded pride. The Chef cannot resist a challenge to cook, and cannot bear an honest bad review. The key is baked inside the centrepiece pie.

### Toys and Games
Keywords: toys and games, uncle wallop, toy department
Floor 3. A playroom the size of a stadium. Any game started must be finished, and its rules bind both sides, monsters too. Tin soldiers patrol, and soft toys want hugs that do not end. Uncle Wallop, the Floor Manager, is a jack-in-the-box as tall as a house who cheats, but must obey any rule he has agreed to aloud. The key is the crank in his box.

### Menswear
Keywords: menswear, mr. inseam, fitting room
Floor 4. Hushed avenues of mannequins that move only when nobody is watching. Fitting-room mirrors show lives you might have led, and try to swap you for them. Mr. Inseam, the Floor Manager, is a tailor with tape-measure limbs who can alter anything he has measured. Wrong measurements ruin his work. The key is the last button on his waistcoat.

### Returns
Keywords: returns department, returns desk, registrar quill, take a ticket
Floor 5. Queues that cross the horizon, forms that ask for your childhood, and shoppers who were sent back from life for minor faults. Violence only gets you a new ticket. Registrar Quill, the Floor Manager, is a towering clerk of ink and brass who must honour any form filled in correctly, including one that dismisses the Registrar. The key is stapled to Form 9.

### Layaway
Keywords: layaway, cornelia halloran, ledger
Floor 6. A cold vault of wrapped parcels, each one something a person meant to come back for. Cornelia Halloran, the founder's last daughter, has sat at the final till since 1974, believing she still owes the debt. The Ledger proves it was paid long ago, in very small print. She is tired rather than cruel, and will give up the Ledger to someone who shows her the truth. The Receivers will offer the player anything to sign instead.

### Stocktakers
Keywords: stocktaker, stocktakers, shelved, closing time
Tall grey figures with clicking counters who come when a floor closes. Anyone they touch gets a price tag and slowly turns into merchandise. A tag can be peeled off within a few minutes by somebody who knows the person's real name and says it.

### Price tags
Keywords: price tag, tag, loot
Everything in the store has a tag with its name, its use and its catch. Tags are always true. People have tags too if you look closely, and the number on yours changes with the Gallery's opinion.
`
 }
];
