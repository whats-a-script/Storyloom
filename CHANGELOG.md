# What's new in Storyloom

Update Storyloom shows the entries newer than the version you had.

## v43
- **A natural reading voice:** in a story, press the speaker button, then **Get the natural voice**. It's a free download of about 155 MB that runs on the computer that runs Storyloom, so nothing you read is sent anywhere. Pick from ten American and British voices. Phones can use it too. The voices of your device are still there, and **Remove them** takes the download away again.

## v42
- **Share a world:** a **Share** button on each world saves it as one file. Another player adds it with **Add story**, **Load a file**. The file holds only the world, never your playthroughs, notes or settings. For a world made from a story you loaded, the word-for-word passage is left out unless you ask for it.

## v41
- **Talk to someone:** when a person is in the scene, a **Talk to** button beside the suggestions opens a talk with short answers and no dice. They answer from what they know, what they want and what is between you. When you leave, the whole talk is saved as one turn, so undo, the records and the memory treat it like any other. Closing the window doesn't lose a talk you haven't finished.

## v40
- **Choose the stakes:** when you start a story, or any time in the character panel. **Fair** plays as before and is the default. **Gentle** means you can't die and setbacks are short. **Harsh** means a failure can leave an injury, a debt, a grudge or a loss.
- **What still weighs on you:** Storyloom keeps the list of lasting costs, so they aren't forgotten and nothing heals without a reason. The character panel shows each one with what would end it. You can remove one there, or correct it with **That's not right**.
- Fixed: the character panel described an old six-sided die that is no longer used.
- Fixed: undoing the first turn you played after starting Storyloom left some of it behind, such as new people and changes to your character.

## v39
- **People with goals of their own:** up to six characters you have met more than once each get something they want, a next step and something they refuse to do. Every few turns one of them takes that step, so the world moves without waiting for you. You see what they do, not why.
- **See and change the goals** in Storyteller mode: they are in the Memory panel under **What people want**, and in each character's note. The same place has a switch to turn this off for a story. The goals are kept out of your Obsidian notes so they don't spoil anything.

## v38
- **Longer memory:** every 25 turns or so is now a chapter with its own summary, and finished chapters are folded into one summary of the whole story. Before, one summary of about 220 words had to hold everything, so early events faded in long stories. Your stories keep the summary they have as their first chapter.
- **The events that matter to the scene:** each event is now weighed from 1 to 5. The storyteller gets the ones that weigh most, are recent, or are about the people and things in the scene, instead of the last 20. Events you star always come first.
- **Read and edit the chapters** in the Memory panel under **Story so far**, or in `Summary.md` in Obsidian.
- **Find memories by meaning (optional, off):** turn it on in Settings, under **Memory**, and "the man who betrayed me" can find the right event even when no word matches. It downloads a small extra model of about 0.3 GB.
- Fixed: undoing far back could leave things in the summary that no longer happened.

## v37
- **That's not right:** a new button under each turn shows everything that turn put in the records: things gained and lost, health, facts about you and others, new notes, the objective and the event log. Take back what is wrong or change the words, and add something you have that was missed. Undo and starting from an earlier turn keep your correction.
- **Merge two notes about the same person:** open a note in the Memory panel and choose **Merge with another note**. Their facts are joined, and the storyteller knows both names from then on.
- **Stricter records:** the record keeper now has to fill in an exact form instead of answering in its own shape, so fewer turns go unrecorded. Models that can't do that work as before.
- **Checks before anything is saved:** you can't gain a thing the passage never mentions, or the same thing twice, and "the brass key" now counts as your Brass key when you lose it. "The Salt House" and "Salt House" are one place, and a person nobody mentioned doesn't get a note.
- **Cleaner passages:** when the storyteller copies a line of its own instructions into the story, or steps out of it with "Remember, ..." or "The choice is yours", that part is taken out.
- **Slow computers get their time:** a turn could stop with "Can't reach Ollama" when the model needed more than five minutes to read the story so far, which happens without a graphics card. Storyloom now waits for it.
- **A failed roll stays a failure:** the storyteller is told once more, right before it writes, that the attempt doesn't work.
- **Passages keep to the length you chose:** some models, Hermes 3 among them, wrote two to four times more than "Short" asks for. Storyloom now stops them at the end of a paragraph, which also makes turns quicker. A turn you direct yourself is never stopped early.
- **Who your character is stays put:** some models crossed out the wrong line, so a hero who cut her braid was no longer thirty-four and left-handed. A fact now only makes way for a new one about the same thing, and of a line with several facts only that part goes.
- **What you do to yourself for good** ("I cut off my braid", "I swear to come back", "I forget my mother's face") is always written down.
- **What you only use stays:** a key that opened a lock is no longer reported as lost.
- **What you give away is gone:** "I give my brass key to Bram" takes the key out of your things and into the note about Bram, also when the record keeper forgets it.
- **What you tell people about yourself** ("my middle name is Wren") is kept with the facts about your character, and with the person you told.
- Moods, plans and things of the moment are no longer saved as lasting facts about your character.
- New facts about other people and places are listed under the turn, as facts about you already were.
- Fixed: what you changed between two turns, such as your character's name with **Edit character**, was lost when you undid or regenerated the next turn.
- Fixed: the story showed through the bar with the title when you scrolled.
- Models that think before they answer are now told to answer straight away.

## v36.1
- The disclaimer and waiver now also says that by playing this game, you waive any and all legal rights and claims. It no longer has blanks for a name and a place. Because its words changed, Storyloom asks you to agree once more.

## v36
- **A disclaimer to agree to before you play:** the first time Storyloom opens, it shows a short notice and the full disclaimer and liability waiver, with **I agree, and I am 18 or older**. It asks once on each computer, and again only if the text changes. You agree on the computer that runs Storyloom, and your phone follows. Read it again any time in Settings, under **Program**.
- **Obsidian is now optional in setup:** setup offers a plain folder inside Storyloom first, so you can play without Obsidian. If you already keep your notes in a vault, that stays the first choice.
- **Works offline:** the fonts now come with Storyloom instead of being loaded from Google.
- **Better with screen readers:** each passage is read once, when it is finished, instead of piece by piece while it is written.

## v35
- **Changes in the story now stick:** when your character changes for good (a new body, name, pregnancy, scar or job), Storyloom writes it down and the storyteller follows it from then on. Before, every turn was told the character as the world file first described them, so the storyteller kept going back to that.
- **Edit character:** a new button in the character panel sets your character's name, pronouns and what is true about them now. It wins over the world's own text and works for stories you have already started.
- **Facts about people, places and items last:** each note now keeps a list of facts that stays until the story really changes them. Before, the note was rewritten every turn and earlier facts were lost. You can see and edit the list in the Memory panel and in Obsidian.
- **You can see what changed:** new facts about your character, and facts that are no longer true, are listed under the turn.
- Fixed: a character called by first name or nickname was not recognized, so the storyteller did not get their note and could start a second one.

## v34
- **Long turns no longer make the storyteller forget:** when a turn was longer than the model can read at once, Ollama left out the beginning without saying so: the world's rules, your character and the story's memory. Storyloom now measures every turn first and leaves out the least important memory until it fits. Rules, character, storyteller notes and this turn's direction are always sent in full.
- **A direction that is too long is caught before the turn starts:** Storyloom says about how many words fit, and **Edit it first** puts your text back in the boxes so nothing is lost.
- Fixed: with Very long passages, the story's long-term summary could be written from only part of the turns.

## v33
- **Storyloom stays connected to Locally Uncensored:** you type LU's code once. Storyloom remembers the connection when it restarts and keeps it open while it runs. LU still asks for a new code after a day, when LU or its Remote restarts, and when Storyloom has been closed for a while (20 minutes to an hour).
- **Clear the code:** a new button in Settings, under Scene pictures, forgets the connection so you can enter a new code. When a picture is skipped because the connection ended, a button under the story takes you there.

## v32
- **A new logo:** a lotus that is half petals and half flame, with loom threads below it. It is on the start menu, next to the Storyloom name and on the browser tab.

## v31
- **Start menu:** Storyloom now opens on a start menu: Continue your last story, New story, Load game, Make a world and Settings.
- **Load game** lists every story, newest first. Continue one where you left it, open its saves and backups to go back to an earlier point, or delete it, without opening the story first.
- **Settings before you play:** models, scene pictures, the live background, Storyteller mode and updates can be changed from the start menu, not only from inside a story.
- Fixed: opening another story while a turn was still being written could leave Storyloom unable to write turns until the page was reloaded.

## v30
- **Pictures now come from Locally Uncensored, not ComfyUI:** Storyloom draws with the free Locally Uncensored (LU) app. Pair the two with the code LU shows, in the menu under Scene pictures, and pick any image model you have in LU. Storyloom no longer uses ComfyUI itself or its Prompt Builder pack. Pictures you already have stay.
- **More detail:** pictures are drawn at the size the model is made for, about twice as many pixels as before.

## v29
- **Realistic photo pictures:** a new Picture look choice in the menu, under Scene pictures: the world's own art style, or a realistic photo of the scene. If ComfyUI has the free Photoreal Prompt Builder pack, Storyloom writes its picture prompts with it and starts out on Realistic photo. Without the pack nothing changes until you pick it, and it needs nothing extra installed.

## v28
- **No more repeating:** the storyteller could get stuck and write the same sentences and paragraphs over and over. Storyloom now turns on Ollama's guard against repeats, takes out the ones that still get through while the text is written, and stops the storyteller when it goes round in circles. Short lines, what people say and lines you asked for can still come back.
- Stories that already have repeats in them recover: the storyteller no longer reads those repeats back when it writes the next turn. The long-term summary, which it reads every turn, now sticks to facts, so stock lines don't live on there either. Your saved turns are not changed.

## v27
- **Change the picture:** a clear button under every picture, and another right under its description. Edit the text, press it, and ComfyUI draws a new picture.
- **Bigger pictures:** click a picture to see it full size, and click again to zoom in.
- Storyloom now looks for ComfyUI when you ask for a picture, even if pictures weren't set up before.

## v26
- **Steer the story with the picture:** what you write in Describe the picture now goes to the storyteller too. It becomes true, and the next turn is built on it. Untick "Use my changes in the story" to change only the drawing. With pictures off, use Describe the scene under a turn.
- **Direct the story is followed more closely:** the storyteller is told to make every part of your direction happen and keep it true, brings up its notes on anyone you name in it, and keeps past directions in its long-term summary.
- Fixed: a direction you had typed was ignored when you picked a suggested action or hid the direction box.
- Fixed: a picture description you wrote was lost when you regenerated the turn and then went back to the earlier version.

## v25
- **Save to Notion:** optional, in the menu next to Export story. Connect your own Notion account (the free plan is enough) and Storyloom puts a copy of the story there; saving again updates the same page. Without it, nothing changes and nothing is sent.

## v24
- **New world, Everything Must Go Down:** a dark comedy dungeon crawl on live television. You're locked in a department store that goes six floors down, with levels, loot with a catch, staff badges, sponsors, an audience to win over and a loyal shopping trolley. It's added to your worlds the next time Storyloom starts.
- **World files:** a tracked value can be `locked` so only triggers change it, and triggers can react to `every turn` and to a roll (`roll succeeds`, `fails`, `critical`, `fumble`, or `free` in Story mode), to what you carry (`carrying: silver key`) and to where you are (`place: mill`). `Take:` removes an item.
- Fixed: small models could set off the wrong trigger by answering true or false for each situation.
- Fixed: when a world sets the next goal itself, the storyteller no longer replaces it with one it made up.

## v23
- **Hermes 3 is the storyteller:** new installs use `hermes3` in Ollama, and setup suggests it. Your current model stays until you switch: run `ollama pull hermes3`, then pick it under Models in the menu, or run setup again.

## v22
- **Live background:** rain, a storm, snow, stars, a city at night, firelight, fog or shifting colors behind the story, picked from what's happening, with colors that follow the mood. Moving, Still or Off in the menu.
- Fixed: a turn's picture and text could overlap since v17.

## v21
- **Storyloom for Mac:** its own version, on the repository's mac branch, with setup.command, start.command and update.command. Setup picks a storyteller model that fits the Mac's chip and memory. Update Storyloom gets new versions from the mac branch. The Windows version stays on the main branch.

## v20
- **Update Storyloom:** in the menu, under Program, or with update.command. It downloads the newest version from GitHub and keeps your settings, worlds and saves. Storyloom checks for a newer version when it starts.

## v19
- **Story mode and RPG mode:** pick how to play when you start a story. Story mode has no dice; RPG mode rolls risky actions. Switch in Edit stats.

## v18
- **d24 skill checks:** a d24 plus the skill's modifier and a situation bonus, against a target number. A natural 24 is a critical success and a natural 1 a critical failure. A d20 is an option in Edit stats.

## v17
- **Pictures beside the text,** and **Describe the picture:** write what to draw, set how your character looks, or get a written description of a drawn picture.

## v16
- **Edit stats:** rename, add, remove or switch off skills, and turn health and tracked values on or off.
- **Seven new stories,** including the three Hexware stories.

## v15
- Pictures with the Z-Image Turbo model in ComfyUI.

## v14
- In-depth turns by default, and a Test pictures button.

## v13
- Stories resume from where they stop, objectives are optional, and directions have no word limit.
