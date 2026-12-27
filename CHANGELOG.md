# What's new in Storyloom

Update Storyloom shows the entries newer than the version you had.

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
