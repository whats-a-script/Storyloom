# Storyloom

An AI story adventure game that runs on your own Mac. You type any action, the game rolls a d24 plus your character's skill against a target number, and the storyteller writes what happens. The game's memory (characters, places, items, factions, a dated event log and the story so far) is a set of linked notes kept live in a folder on your Mac. Open that folder in Obsidian, a free notes app, to browse them. Edit a note, save it, and the next turn uses your change.

The storyteller runs on **Ollama**, on your Mac's own chip and memory, so play costs nothing. Claude can be used instead if you'd rather (see below).

## What you need

- A Mac with macOS 14 (Sonoma) or newer. An Apple chip is much faster than Intel.
- **Ollama**, the free app that runs the storyteller. Setup sends you to its download page if it's missing.

Optional: **Obsidian**, a free notes app from https://obsidian.md, to read and edit your story's notes. Without it they are plain text files in a folder.

This is the Mac version, from the `mac` branch. The Windows version is on the `main` branch.

## Setting it up

1. Download **[Storyloom-Mac.pkg](https://github.com/whats-a-script/Storyloom/releases/latest/download/Storyloom-Mac.pkg)** and double-click it.
2. macOS says it can't check the installer, because it isn't signed with a paid Apple developer account yet. Press **Done**, not Move to Trash.
3. Open **System Settings**, **Privacy & Security**, scroll down to Security, and press **Open Anyway** next to Storyloom's name. The button stays there for about an hour.
4. Click through the installer. It needs no administrator password for itself.
5. A Terminal window opens with Storyloom's setup. Answer its questions. Pressing Return takes the suggested answer each time.

The installer brings its own Node.js. Setup sends you to the download page for **Ollama** if it's missing and waits while you install it. Then it picks a model that fits your Mac and downloads it, asks where to keep your stories (a plain folder, or your Obsidian vault if you use one), offers scene pictures, and puts a **Storyloom** icon on your desktop.

The program goes in the `Storyloom` folder in your home folder, and **Storyloom** in the Applications folder in your home folder opens it. **If you already have Storyloom there,** the installer updates it: settings, worlds and saves stay as they are, and the old program files are copied to `.storyloom-update-backup`.

**Without the installer:** install Node.js 22 or newer, get this folder, open Terminal, type `bash` and a space, drag **`setup.command`** into the window, and press Return.

**To remove Storyloom:** drag those two to the Trash. Move your `vault` folder out first if your stories are inside the Storyloom folder.

**Play:** double-click **Storyloom** on your desktop. It opens Ollama if needed and shows the game in your browser. Keep its window open while you play, and close it to stop. If macOS asks whether Terminal may use a folder, or whether "node" may accept incoming connections (for playing on your phone), choose Allow.

**Update:** press **Update Storyloom** in the app menu, or run `update.command` in Terminal: type `bash` and a space, drag the file in, and press Return. No sign-in and no Git needed.

**Which model setup suggests:**

| Mac | Storyteller |
|---|---|
| Apple chip, 8 GB | `hermes3:3b` (about 2 GB) |
| Apple chip, 16 GB or more | `hermes3` (8B, about 5 GB) |
| Apple chip, 96 GB or more | `hermes3:70b` (about 40 GB) |
| Intel chip, any size | `hermes3:3b`, on the processor |

**What's different on a Mac:**

- **Intel Macs** run the storyteller on the processor only, because Ollama can't use their graphics. Turns are slow, and pictures stay off because Locally Uncensored's Mac app needs an Apple chip.
- **Scene pictures** need an Apple chip and at least 16 GB of memory. They take longer to draw than on an NVIDIA card, so Storyloom waits up to 10 minutes for one. On Macs under 48 GB it frees the storyteller's memory before each picture.
- **Closing the lid** pauses everything, long scans included. They carry on when the Mac wakes up.

**If macOS won't open a file you double-click:** it does that with files from the internet. Open **System Settings**, **Privacy & Security**, scroll down, and press **Open Anyway** next to the file's name.

## Updating Storyloom

You don't need to run setup again for a new version. In **Settings** on the start menu (or the menu in a story), under **Program**, press **Update Storyloom**, or run `update.command` in Terminal. Storyloom checks for a newer version when it starts and shows a note on the start menu when one is out, with what changed.

- **What changes:** only the program's own files. `config.json`, your vault (stories, worlds, saves, scans), and anything else that isn't part of the program stay as they are. If you edited a program file yourself, the old copy is saved in `.storyloom-update-backup` first.
- **Restarting:** Storyloom restarts itself with the new version and the page reloads. If it doesn't come back, close the Storyloom window and start it again.
- **Where updates come from:** the `mac` branch of the GitHub repository. A copy never goes back to an older version.
- **Signing in:** not needed. If you point `update.repo` at a private repository, `update.command` helps you add a read-only GitHub token, which is kept in the Mac's Keychain.
- Settings in `config.json` under `update`: `repo` (whats-a-script/Storyloom), `branch` (mac), `method` (git or zip), `token`, and `check` (false stops the check at startup).

## Picking a model

Setup suggests one from the table above. An Apple chip shares its memory between the model, macOS and everything else that's open, so a model should take well under half of it. Hermes 3 has no size between 8B and 70B. On a Mac with 24 GB or more you can also try a bigger model from another family, such as `mistral-nemo` (24 GB), `qwen2.5:14b` (32 GB) or `gemma2:27b` (48 GB): run for example `ollama pull mistral-nemo` in Terminal, then pick it in the app menu. `ollama ps` shows whether a model runs on the graphics (GPU, fast) or the processor (CPU, slow).

On an Intel Mac, setup also offers two extra small models (`qwen2.5:1.5b` for scanning and `llama3.2:1b` for quick jobs) and uses all of the processor's cores. On Intel and 8 GB Macs it lowers the context to 6144 and sends a little less memory each turn, which keeps turns quicker.

**A model for each job.** The app menu has a Models section: the **Storyteller** writes the story and keeps the records, **Story scanning** reads stories you scan, and **Quick jobs** does the short rules check for each action (a tiny model is fine there). Changes apply from the next turn and are saved in `config.json` as `model`, `scanModel` and `helperModel`.

Any model from https://ollama.com/library works. Bigger models write better stories but take longer per turn.

Other settings under `"ai"`:
- `numCtx`: how much text the model can read at once (8192 is a good start; raise it for long stories if your Mac has memory to spare). Storyloom measures each turn and leaves out the least important memory until it fits; the Storyloom window says when it does.
- `numGpu`: leave it `null` so Ollama decides. Set a number to force how many layers go on the graphics.
- `numThread`: how many processor cores the model uses (`null` lets Ollama decide; setup sets it on Intel Macs).
- `keepAlive`: how long the model stays loaded between turns (`"30m"`), so turns stay fast.
- `scanNumCtx` (4096) and `scanStepSeconds` (150): the context and the time limit for each step of a story scan (at least 300 when the model runs on the processor).
- `repeatPenalty` (1.1) and `repeatWindow` (1024): how strongly Ollama avoids words it has just used, and how many tokens back it looks. Ollama itself leaves this off, so Storyloom turns it on. If the story still repeats itself, try 1.15. Much higher makes the writing odd. Not in config.json until you add them.
- `jsonMaxTokens` and `storyMaxTokens`: caps on how much the model writes per step, so a step can never run on forever.
- `scanBackend`: set to `"claude"` to scan stories with Claude instead (much faster on an Intel Mac; it needs the Claude option below and sends the story to Anthropic).

## The start menu

Storyloom opens on a start menu. The arrow keys work there too.

- **Continue** opens the story you played last, where you left it.
- **New story** lists the worlds. Pick one, then your character.
- **Load game** lists every story, newest first. **Continue** picks one up where you left it, **Saves** shows its named saves and rolling backups so you can go back to an earlier point, and **Delete** moves it to the trash folder.
- **Make a world** goes to the box where you describe a world. To build one from a file or a story you have, press **Add story** on the same page.
- **Settings** has the models, scene pictures, live background, Storyteller mode and updates. The menu inside a story has the same settings, plus what belongs to that story.

The arrow at the top left of a story goes back to the start menu. Your story is already saved.

## Playing

- **Take a turn** by tapping one of the three suggestions or typing your own action. While the storyteller writes, the send button turns into **Cancel**: it stops the turn and nothing is saved.
- **Look back** with **Previous turn**, **Next turn** and **Skip to turn** under the action box. Looking back shows one turn at a time; **Return to present** takes you back. The present view shows the last 30 turns, with a button to show them all.
- **Load game from this turn:** while looking back, this starts a second playthrough that continues from that turn. The story you came from isn't changed, and both show under **Load game**.
- **Regenerate** rewrites the latest turn. You can keep the same action or change the action and the direction first. Earlier versions are kept: use the arrows on the turn ("Version 2 of 3") to read them, and **Use this version** to put one back.
- **Undo last turn** takes the latest turn back completely.
- **Storyteller mode** (in the menu) adds **Edit text** and **Secret info** to every turn. Edit text rewrites what happened (the old text is kept with the turn). Secret info shows the storyteller's hidden plan at that turn.
- **Notes** (the pencil button) has two tabs. **Your notes** are just for you and are never sent to the AI. **For the storyteller AI** is sent with every turn. Both are also in `Notes.md` in your vault.

## Story mode and RPG mode

When you start a story, **How to play** picks one of two modes. You can switch any time in **Edit stats** (or by tapping the mode at the top of the character panel), and the choice is saved with the story.

- **Story mode:** no dice. The storyteller decides what happens from your action, your character and the situation, and still lets some attempts go wrong. Skills still shape what it writes.
- **RPG mode:** risky actions get a skill check with a d24 (or d20), as described below.

A world file can start its stories in Story mode with `rolls: false` at the top (The Lantern Bakery does).

## Skill checks: d24 plus modifiers

Risky actions get a skill check that works like D&D. The game rolls a **d24**, adds the skill's modifier and any bonus or penalty for the situation, and compares the total with a target number. The roll happens in code, so the AI can't fudge it.

- **Modifier:** from the skill level: 0 gives -2, 1 gives +0, 2 gives +2, 3 gives +4, 4 gives +6 and 5 gives +8. The character panel shows each one.
- **Situation:** the rules check can add -3 to +3 for something that clearly helps or hurts right now, like a fitting item, an ally, darkness or being rushed, and says why.
- **Target number:** set by how hard the action is. On a d24 it's 10 (easy), 13, 17, 20 or 24 (extreme). On a d20 it's 8, 11, 14, 17 or 20.
- **Result:** meet or beat the target and it works; anything lower fails. A natural 24 (the die's top number) is a critical success and a natural 1 is a critical failure, whatever the total.
- **d20 instead:** pick d20 in **Edit stats**, or put `die: 20` at the top of a world file.
- Each turn shows the roll, the modifier, any situation bonus, the total and the target.

## Stats: change them or turn them off

Each story keeps its own stats in its save, so changing them never touches the world file or your other stories.

- **When you start a story,** **How to play** picks Story mode (no dice) or RPG mode (dice rolls for risky actions).
- **During play,** press **Edit stats** in the character panel. You can switch between **Story mode and RPG mode**, pick the die, turn **health** on or off and set it, rename a skill, change its level (0 to 5), untick a skill to leave it out of play, add skills (up to 8) or remove them, and turn tracked values on or off and set them. Changes apply from the next turn.
- **In Story mode,** there is no rules check or roll: the storyteller decides what happens and still lets some attempts go wrong. **With health off,** nobody loses health and the story can't end by your health running out.
- A world file can start its stories with `rolls: false` or `health: false` at the top.

## Saving, loading and exporting

- **Save game** in the menu keeps a named save for good. **Load a save** lists your saves and the rolling backups.
- **Ongoing games** opens **Load game**, which lists every playthrough, newest first.
- **Export story** saves one Markdown file with a `## Turn N` heading for each turn, in order. You can pick a range of turns and include each turn's secret info.
- **Restart adventure** starts over with the same character (a backup is saved first; your notes and narrator settings stay).

## Save to Notion (optional)

**Save to Notion** in the menu puts a copy of a story in your own Notion account. It's free: a free Notion plan is enough. If you never connect it, Storyloom sends nothing to Notion and everything else works the same, without an account or internet.

1. In the menu, press **Save to Notion**, and follow the link to Notion's access tokens page.
2. Press **New token**, name it Storyloom, and give it the **Notion API** capability. On a free plan you need to be the workspace's owner, which you are in a workspace you made yourself.
3. Copy the token, paste it into Storyloom and press **Connect**. This step has to be done on the computer that runs Storyloom; after that you can save from your phone too.

- **What's saved:** the text of the whole story as a private page, without pictures. A very long story is split over several pages. Secret info is left out unless you tick it.
- **Saving again** updates the same page and replaces what's on it, including anything you typed there. **Save as a new page** leaves the old one alone.
- **The key** can read and change what you can in Notion, so treat it like a password. It's kept in `config.json`, in this computer's settings, so don't share that file. If your Storyloom folder syncs (OneDrive, for example), the key syncs with it.
- **Expiry:** Notion's keys run out after a year at most. Make a new one and connect again; Storyloom remembers which pages it made.
- **To stop:** press **Disconnect**, and delete the token in Notion. Pages already saved stay in Notion.

## Worlds and Add story (no rebuild needed)

Every story world is a plain Markdown file in your vault, in `Storyloom/Worlds`. The first time Storyloom starts it puts the starter worlds there (The Drowned Names of Vael and the others) plus `_Template.md`.

Version 16 adds seven stories that start in the middle of things: the opening turn is the passage where the story stops, and you play on from there. Each is added once, even to a vault you already have, so one you remove stays removed.

- **Hexware: Patch Notes** (modern witchcraft thriller, told as "I"): a Portland hacker sold a coven's spell repository and woke up rewritten.
- **Hexware: Thirty-Day Free Trial** (small-town comedy): a mechanic has one day left to pick a plan in a witch-run wish app.
- **Hexware: Cold Boot** (techno-witch espionage): a corporate fixer erased by a witch's ward has to run with the engineer he came to rob.
- **Ghost Signal** (deep-sea sci-fi): a module sealed for six years starts messaging you by name.
- **The Cartographer's Debt** (age-of-sail adventure): your father's last chart shows an island that isn't on any other map.
- **Saltgrass Station** (weird western): a stranger walked in off the salt flats, and a dead telegraph line has a warning.
- **The Lantern Bakery** (cozy fantasy, dice off): rekindle a star-lantern before the guild inspector arrives at dawn.

Version 24 adds one more, also added once:

- **Everything Must Go Down** (game-show dungeon comedy, RPG mode): the doors of a dead department store lock at midnight and the only exit is six floors down, on live television. Beat each Floor Manager, take the brass key and ride the lift. The game tracks your floor, level, XP, applause, store credit and the minutes to closing.

To add a new story, pick one of these:

- In the app, press **Add story**. Paste a world file, load one from your Mac (.md, .txt or .json), or press **Use the template** and fill it in. Then press **Add story** and it opens straight to character setup.
- Or copy `_Template.md` in Obsidian, rename it, fill it in, and press **Refresh list** in the app.

A world file has a few properties at the top (title, genre, tagline, skills, colors) and these sections: Setting, Opening, Objective, Victory, Defeat, Rules, Style, and Characters (one `### Name` per character, with a description, `- Skills: Stealth 3, Lore 2` and `- Items: rope, lantern`). Only the title, Setting and Characters are required. Any other `## Section` you add, like Magic or Factions, is passed to the storyteller as extra rules.

If a file has a problem, the app shows which file and what is missing, and the other worlds still load. Files whose names start with `_` are ignored. **Remove** on a world card moves its file to `Storyloom/.storyloom-trash`; stories already started from it keep working.

## Scanning a story

You can turn a story you've written or saved (a long playthrough log works too) into a world to play. In **Add story**, load or paste the story (a .md or .txt file, plain prose is fine) and press **Scan story**. Choose how much to read and where play starts:

- **The whole story** (the default) reads every part, in the background. It saves what it found after each part, so you can **Pause** and **Resume**, close Storyloom, or even restart the Mac, and it carries on where it stopped. Scanning the same story again also carries on instead of starting over.
- **Quick scan** reads 6 parts (the opening closely, then samples, always including the end) and shows the result straight away.
- **Where the story stops** (the default) starts play right where the text ends. The story opens with the last passage of what you loaded, word for word (kept in the world file under "## Where the story stops"), the world's setting is that moment, and a story-so-far summary goes into the story's memory. Your first move picks up from there. **At the beginning** starts at the start of the story.

While a whole-story scan runs, the **New story** page shows it under **Story scans**: the part it's on, the time so far and about how long is left. It reads the last parts first, so **Build the world now** can make a draft world (one that starts where the story stops) from what's been read so far; you can play that draft while the scan goes on, and the world is rebuilt when the scan finishes. The scan waits while the storyteller writes a turn, so playing and scanning don't slow each other down. **Rebuild** lets you switch a finished world between starting at the beginning and where the story stops, without reading the story again.

What it found is written to `Storyloom/Scans/<title> (scan).md` in your vault as it goes: everyone in the story, places, groups, themes, how the world works, the story in brief and what happens part by part.

The finished world has:

- 2 to 4 playable characters (the main character first; for "where it stops", the people in the closing scenes).
- Everyone else, plus the places and groups, as notes the story's memory starts with, so the storyteller can bring any of them back when they come up.
- A short story timeline and, for "where it stops", the story so far.
- Up to 3 tracked values suggested by the story, like money, a reputation or a quest stage (see "Tracked values, triggers and lore").

How long it takes: a whole-story scan uses bigger parts (8,000 characters each), and a 1.2-million-character story is about 150 to 175 of them. On a Mac with 24 GB or more it reads two parts at a time. How fast that goes depends on your chip; an Intel Mac needs several hours. The screen shows the real time left once a few parts are done. The scan pauses while the Mac sleeps.

Small models sometimes send back an answer that's cut off, wrapped in extra words, or not quite in the right shape. Storyloom repairs those answers, and if one still can't be read it asks a shorter, simpler question about the same part. A part that's too slow gets one more try with a shorter piece. Only then is a part skipped. If the model runs on the processor, each step gets at least 5 minutes, and the scan switches to a small model you have (such as qwen2.5:1.5b) if your scanning model isn't set.

Settings in config.json (in `ai`): `scanPartChars` (8000), `scanWholeCtx` (8192), `scanParallel` (2, used only when the model runs fully on the Mac's graphics).

## Playing with or without an objective

When you start a story, **Play with an objective** is on. Turn it off for free play: there's no goal and no win, and the story follows your lead (losing at 0 health still counts). You can switch in the side panel any time: **Play without an objective**, or **Add the world's objective** to bring one back. Storyloom remembers your last choice for new stories.

## Goals that keep the story going

With **Keep the story going** (on by default when you start a story), reaching your objective doesn't end the story. The storyteller marks the goal as reached, and a new goal grows out of the story's open threads: an unresolved conflict, a promise, a threat or something a character wants. The goals you've reached are listed in the side panel, and a secret goal stays secret until you find it. Losing (health at 0, or the world's defeat condition) still ends the story, and you can always choose Keep playing. You can turn it off when you start a story, or later in the side panel.

## Tracked values, triggers and lore

Worlds can have three extra sections, written in the world file (the template in Add story shows each one):

- **Tracked**: values the game keeps, like gold, reputation, supplies or a quest stage. Each has a starting value, can be shown or hidden, and numbers can have a range. The storyteller updates them each turn, following each value's update rule; changes show under the turn and the values show in the side panel (hidden ones only in Storyteller mode). Mark a value `locked` and only triggers can change it.
- **Triggers**: things that happen when conditions are met. A trigger can wait for a turn number, the start of the story, a situation the storyteller judges ("the player enters the mill"), a tracked value ("Gold at least 50"), a chance roll, the character you play, or other triggers having fired (or not). When it fires it can show a message, guide the next passage, add a hidden truth, change the objective, change tracked values (including dice, like "Gold - 1d6"), raise or lower a skill, offer choices, or end the story. Each fires once unless it says "Repeat: yes". They can also react to every turn (`every turn`) or to a roll (`roll succeeds`, `roll fails`, `roll critical`, `roll fumble`, or `roll free` in Story mode), to something you carry (`carrying: silver key`) or to where you are (`place: mill`).
- **Lore**: entries with keywords. The storyteller reads an entry only when one of its keywords comes up, so a world can hold a lot of background without slowing every turn.

## Playing on a Mac and a PC

Keep a separate Storyloom folder on each computer: this one on the Mac, and the Windows version (the `main` branch) on the PC. Don't sync the program folder between them, because each one updates from its own branch.

To have the same stories on both, share the **vault** instead (with OneDrive, iCloud Drive or Obsidian Sync) and pick it in setup on each computer. Play a story on one computer at a time, and let the vault finish syncing before you switch.

## Secret objectives

The objective starts secret: the storyteller knows it and leaves clues, and you find it as you play. The setup screen has a box to show it from the start instead, and the character panel has **Reveal objective** if you want to see it mid-story. It shows once the story ends either way. On your Obsidian Home note it reads "secret" until you reveal it. A world file can set `hide_objective: false` to show it by default. The objective is still written in the world file itself, so skip that section if you don't want spoilers.

## Directing the story

You can act, steer the story, or both in the same turn.

- **Do:** type what your character does in the action box, as usual. Risky actions get a skill roll.
- **Direct the story:** press **Direct the story** above the action box and write what should happen next, out of character, for example "a storm hits and the bridge collapses". The storyteller makes it happen with no roll. Leave the action box empty to only direct, fill in both, or write a direction and pick a suggested action. Hiding the box keeps what you wrote for your next turn.
- **Standing directions:** tick "Keep this as a standing direction" and the storyteller follows it every turn until you remove it, for example "the innkeeper is secretly a spy". They're listed in the Memory panel, where you can add or remove them, and on the story's Home note in Obsidian.
- Directions show in the story as dashed bubbles, are marked in the event log, and are written into the session log in your vault as "Player direction".

Directions have no fixed word limit, and line breaks are kept, so you can write out a whole scene or a list of what should happen. A very long direction leaves less room for the story's memory that turn. If it can't fit at all, Storyloom says about how many words do before anything is written, and **Edit it first** gives you your text back. With the usual settings (`numCtx` 8192) that is roughly 3,000 words or more; with a smaller `numCtx`, such as the 6144 setup uses on some Macs, it is less.

## Scene pictures (optional)

Storyloom can draw a picture of the scene and show it beside the passage, on the left (above it on a narrow screen). It uses [Locally Uncensored](https://locallyuncensored.com) (LU), a free app that runs image models on your own Mac, not the internet. **Automatic1111 / Forge** works too, if you already use one of those.

- **Setting up:** it needs an Apple chip, macOS 14 or newer and at least 16 GB of memory. Install LU and, in its model manager, an image model that fits your Mac. Some models have licenses that don't allow commercial use; LU's model list says which. `setup.command` can open the download page for you.
- **When pictures are made:** in the app menu, under Scene pictures, pick **Off**, **Big moments** (the opening, key events and the ending) or **Every turn**. Any turn without a picture has a **Draw this scene** button.
- **Pairing:** in LU's Settings, under Voice & Remote, Remote Access, Permissions, turn on **Create**. Then open **Remote** in LU's sidebar, press **Dispatch**, pick **LAN**, and type the code it shows in Storyloom's menu, under Scene pictures. You type the code once: Storyloom remembers the connection, in `.storyloom-lu.json` in your home folder, and keeps it open while it runs. LU still asks for a new code after a day, when LU or its Remote restarts, and when Storyloom has been closed for a while (20 minutes to an hour). Then press **Clear the code** and enter the new one. While Remote is on, other devices on your network can reach LU's code page, so press Stop there when you're done.
- **The image model:** pick any image model you have in LU, in Storyloom's menu under Scene pictures. Pictures keep the shape set by `width` and `height`, at the size the model is made for.
- **Describe the picture:** press **Change the picture** under any picture, or **Describe the picture** on a turn without one, and write what it shows in your own words. The button right under the text makes LU draw it, replacing the picture you had. It starts with the story's own description of the moment, so you can fix what's wrong or add to it. You can also say how your character looks; Storyloom keeps that for the rest of the story's pictures. **Use the story's description** goes back to the automatic one.
- **See it bigger:** click a picture to open it full size, and click again to zoom in. The cross, Esc or a click outside closes it.
- **Steering the story with it:** with **Use my changes in the story** ticked, what you write becomes true and the storyteller builds the next turn on it. Add a cloaked stranger by the door and the stranger is there. **Save without drawing** changes only the story. It works without an image app too. Untick it to change only the drawing.
- **What's in this picture?** gives a short written description of a picture that's already drawn, and says what doesn't match the scene. It needs an Ollama model that can look at pictures. Storyloom uses one you already have (gemma3, llava, qwen2.5vl and the like), or the one named in `ai.visionModel` in config.json. If you have none, it tells you; `ollama pull gemma3:4b` adds a small one (about 3 GB). **Drawn from** under a picture shows exactly what was sent to the image app.
- **Pictures that match the story:** the storyteller now writes each picture's description using how the hero and the other people in the scene look, from your character's description (or the look you set in Describe the picture) and the story's notes on each person.
- **Where they go:** each picture is saved in the story's `Pictures` folder in your vault and shown in that day's session log in Obsidian.
- **Art style:** a world file can set the look with `art:`, for example `art: "moody watercolor"`. The starter worlds each have one.
- **Picture look:** in the app menu, under Scene pictures, pick **World's art style** or **Realistic photo**. Realistic photo keeps what is happening in the scene, and the world's colors and mood, but asks for a photo instead of a painting. It is the starting look with LU. Pictures you already have stay as they are.
- **Sharing the memory:** Ollama and the image app use the same memory. On Macs under 48 GB, setup turns on `unloadOllama`, which frees Ollama's memory before each picture; the next turn then takes a few seconds longer to start. If turns feel slow, use Big moments or a smaller storyteller model.
- **Test pictures:** in the app menu, under Scene pictures, press **Test pictures**. Storyloom draws one picture and shows it, or tells you what went wrong, in the image app's own words where it gave a reason.
- **If the image app isn't running:** the story carries on without the picture and shows a short note. Open LU, pair it again if it asks, and press Draw this scene.
- **The first picture is the slowest:** the app loads the model the first time, which can take a minute or two. Storyloom waits up to 10 minutes (`timeoutSec`).
- Picture settings live under `images` in `config.json` (in this Mac's profile): `backend` (lu, a1111 or none), `luModel`, `luUrl`, `url` (for Automatic1111 / Forge), `mode`, `look` (auto, world or photo), `width`, `height`, `steps` (for Automatic1111 / Forge), `timeoutSec` and `unloadOllama`.

## Live background

Behind the story, a quiet animated scene follows what's happening: **rain**, a **storm** (with the odd soft flash of lightning), **snow**, **stars**, a **city at night** with windows that come on and off, **firelight** for taverns and campfires, drifting **fog**, or **shifting colors**. Its colors follow the mood of the moment: calm, warm, tense, danger, mystery, sad or joyful.

- **How it's picked:** each turn, the storyteller names the backdrop and the mood along with the rest of the turn's records. Older turns are matched from words in the passage, like rain, fire or city, and the world's own look.
- **Light on your computer:** it draws a few dozen dots and lines at up to 30 frames a second, and stops when the window is hidden, so it doesn't compete with Ollama or the image app for the graphics card.
- **Easy to read:** each turn sits on its own dark panel over the scene.
- **Moving, Still or Off:** in the menu, under Live background, kept for each device. If your computer is set to reduce motion, it starts as Still.

## The narrator

Press the speaker button at the top of a story, or open the menu and pick **Narrator settings**.

- **How much each turn tells:** **In-depth** (about 280 words, the default) goes into what the scene looks and sounds like, what the other characters do and say, and what the action leads to. **Short** (about 130 words), **Long** (about 450) and **Very long** (about 700) are there too. Longer passages take longer to write, and Storyloom keeps fewer earlier turns word for word in the storyteller's view to make room.
- **Narrator voice:** how the story is written. Pick the world's own style, or classic fantasy, grim and terse, cozy, humorous, noir, epic or horror. You can also tell it the story as "you", with your character's name or as "I", and add a short note like "more dialogue". You choose this when you start a story, and you can change it any time. It's saved with the story.
- **Read aloud:** reads each new passage out loud with a voice you pick, at the speed you pick. Play, Pause, Skip and Read again sit above the action box. It uses the voices built into your Mac or phone, so it works offline. This setting is kept per device.
- A world file can set its default voice with `narrator:` (world, fantasy, grim, cozy, humorous, noir, epic or horror) and `narration:` (second, third or first). Add `tense: past` for a story told in the past tense, so new turns match it.

- **Natural voice (optional):** in a story, press the speaker button, then **Get the natural voice** on the computer that runs Storyloom. The download is about 155 MB, goes in the `voice` folder beside `config.json`, and is checked before it's used. After that it works offline, and nothing you read leaves your computer. It uses about 700 MB of memory while it reads and closes itself after five quiet minutes. It speaks English only. It is [Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) (Apache 2.0), run with ONNX Runtime (MIT). Pronunciation comes from the `phonemizer` package, which contains eSpeak NG (GPL 3). None of these are part of Storyloom itself; they come from Hugging Face and npm when you ask for them.

## How memory works

- **Everything lives in your vault.** Each story folder has `Home`, `Summary` (older turns, folded down), `Memory` (every key event with its turn and in-game time), `Notes`, a `Turns` folder with one note per turn (`Turn 007` and so on), folders for `Characters`, `Places`, `Items` and `Factions`, and a `Log` note for each day you play. Notes link to each other with `[[links]]`.
- **The game keeps it all in RAM while it runs** and only sends the AI what matters each turn: the story so far, the key events, and the notes in focus (the ones named in your action or the last few turns, plus what they link to). Other notes are listed by name only. This "paging" keeps turns fast even when the world gets big.
- **Older turns get summarized** by chapter, about 25 turns each. A finished chapter is folded into one summary of the whole story. Both are in `Summary`, and you can edit them there or in the Memory panel. The last few turns are sent word for word.
- **Events are weighed from 1 to 5.** Each turn the storyteller gets up to 20: the ones that weigh most, are recent, or are about the people and things in the scene. Events you star come first. Finished chapters that speak of the scene are sent too.
- **Find memories by meaning** (Settings, under **Memory**, off by default) also finds events that share no words with what you type. It downloads the small model `nomic-embed-text`, about 0.3 GB, and runs it on your processor so the storyteller keeps the graphics card.
- **Your edits count.** Change a note's text, add your own sections (like `## Appearance`), create a new note in `Places`, or delete a note to make the game forget it. Storyloom picks up the change within a second of you saving. Edits made while Storyloom is closed are picked up the next time it opens.
- `Home`, `Memory`, the `Turns` notes and the `Log` notes are rebuilt each turn (edit a turn's text in Storyloom with Storyteller mode). Edit the objective in Home's properties, and change an event's line in a Log note or add `· key event` to its heading to keep it for good.

### Characters with goals

Up to six characters you have met more than once get a goal, a next step and something they refuse to do. Every three turns or so Storyloom picks the one who has waited longest, and the storyteller has them take that step. If they aren't in the scene, you notice a sign of it. When you direct the story yourself, nobody acts that turn.

Goals are secret. Turn on Storyteller mode to see and edit them in the Memory panel, or to switch them off for a story. New goals are thought up after a turn, while you read.

### Talk to a character

When a person is in the scene, **Talk to** appears beside the suggested actions. Type what you say, and put a gesture between stars, like `*I lean closer*`. A talk can have up to 14 of your lines. **Leave and save as a turn** makes it one turn of the story; **Drop this talk** forgets it. A talk can't be regenerated, but you can undo it.

### Stakes

Pick **Gentle**, **Fair** or **Harsh** when you start a story, or change it later in the character panel. Gentle: health never drops below 1 and nothing is lost for good. Fair: the storyteller decides, as it always did. Harsh: a failed roll can leave an injury, a debt, a grudge or a loss that lasts. Storyloom keeps that list, up to eight, reminds the storyteller of it every turn, and shows what would end each one.

### Changes that stick

- **Your character:** the character panel shows who your character is now. When something about them changes for good, such as a new body, a pregnancy, a scar or a job, Storyloom adds it by itself, crosses out what it replaced and lists both under the turn. A new name counts when you type it yourself.
- **That's not right**, under each turn, shows everything the turn put in the records, so you can take back what is wrong, change the words, or add something you have that was missed. The states saved from that turn on are corrected too, so undo doesn't bring the mistake back. The passage itself stays as it is.
- **Merge with another note**, when you edit a note in the Memory panel, joins two notes about the same person or thing. The old name still finds the note.
- **Before anything is saved**, Storyloom checks the report: it drops things and people that the passage never mentions, and things you already carry.
- **Edit character** sets the name, pronouns and what is true about them now, one thing on each line. The storyteller reads it every turn, near the end of what it is told, and follows it over the world's own text, the summary and earlier turns. Once you have saved it, only you change the name and pronouns. Use it once for a story from before v35 whose character has changed. You can also edit the list in your character's note in Obsidian.
- **People, places, items and groups** have a line about where things stand now, which changes as the story moves, and a list of facts that stays until the story changes them. Both can be edited in the Memory panel or in Obsidian.
- The AI can still miss a change or note a wrong one. Check the list under the turn, and correct it in the editor.

## The save plan

Storyloom is built so a crash, a closed window or a power cut can't lose your story.

1. **Each turn is written to a journal first.** The moment a turn finishes, it's appended to `.storyloom/journal.jsonl` in the story's folder and flushed to disk. From that point the turn is saved.
2. **Then the snapshot and notes are updated with safe writes.** Every file is written to a temporary file, flushed, and then swapped in, so a file is never left half-written.
3. **Backups roll automatically.** A full copy goes in `.storyloom/backups/` every 5 turns, the first time you open a story after starting Storyloom, and before any restart, restore or delete. The newest 30 are kept (change `"saves"` in `config.json`).
4. **Recovery is automatic.** When a story opens, Storyloom rebuilds it from the journal. If the snapshot file is damaged it uses the journal, if the last journal line was cut off it keeps every complete turn before it, and if the journal is missing it uses the newest backup. It tells you when it had to recover.
5. **Every turn's state is kept** in `.storyloom/states`, so you can load a new game from any turn or bring back an earlier version, even hundreds of turns back. Named saves from Save game are never pruned.
6. **Nothing is deleted for good.** Deleting a story moves its folder to `Storyloom/.storyloom-trash`. Notes the game stops using move to `.storyloom/removed`. You can restore any backup from the game's menu, and restoring saves a backup of the current story first.
7. **Undo is safe too.** Undo takes back what the last turn changed, but keeps edits you made in Obsidian or the app after that turn.

The only thing that can be lost is a turn that was still being written when the Mac went down; type the action again.

**For copies off your Mac:** keep your vault in iCloud Drive or OneDrive, use Obsidian Sync, or back up the vault folder now and then. The `.storyloom` folders inside each story hold the saves, so include them.

## Using Claude instead of Ollama (optional)

1. In the Storyloom folder, run `npm install @anthropic-ai/sdk`.
2. Sign in: `ant auth login   # or set ANTHROPIC_API_KEY`. This uses an Anthropic Console account and is billed there, separately from a claude.ai plan.
3. In `config.json`, set `"backend": "claude"`. It uses `claudeModel` (Claude Opus 5.5 by default) and turns on Anthropic's server-side fallback, so a declined request is retried on another model.

## Trying it without any AI

Set `"backend": "demo"` in `config.json` to check that everything works. The storyteller then writes canned text.

## Making the installers

Every push that changes `installer/` builds and tests both installers on GitHub, and the finished files are under Artifacts on the run's page. The Mac program comes from the commit itself, and the Windows program from the `main` branch. To release a version, merge it into `main` first and `mac` second: the run on `mac` then puts both installers on a draft under [Releases](https://github.com/whats-a-script/Storyloom/releases), and it becomes public when you open the draft and press **Publish release**. On your own computer, run `bash installer/mac/build.sh` on a Mac, or `bash installer/windows/build.sh` in Git Bash on Windows with Inno Setup 6. The icons are in `installer/icon/`.

## Files

- `server.js`: the local server
- `lib/engine.js`: rules, prompts, dice and memory paging
- `TERMS.md`, `lib/terms.js`: the disclaimer and waiver, and the check that it was agreed to
- `lib/records.js`: the form the record keeper fills in, the checks before saving, and correcting a turn
- `lib/talk.js`: talking to one of the story's characters
- `lib/stakes.js`: gentle, fair and harsh stories, and lasting costs
- `lib/goals.js`: what the story's characters want, and who acts next
- `lib/chapters.js`, `lib/meaning.js`: the longer memory: chapters, choosing events, and the optional search by meaning
- `lib/facts.js`: what is true about the hero and everything in the story
- `lib/fit.js`: keeps each turn within what the model can read at once
- `lib/notes.js`: writes the Obsidian notes and reads your edits
- `lib/store.js`: saving, backups, recovery and live file watching
- `lib/ai.js`: Ollama, Claude and demo storytellers
- `lib/images.js`: scene pictures from Locally Uncensored or Automatic1111 / Forge
- `lib/lu.js`: the connection to Locally Uncensored
- `lib/notion.js`: the optional Save to Notion
- `lib/worldfiles.js`: reads and writes the world files
- `lib/scan.js`: scans a story and builds a world from it
- `lib/scanjob.js`: whole-story scans in the background, with saved progress
- `lib/rules.js`: tracked values, triggers and keyword lore
- `public/index.html`: the play screen
- `setup.command` and `lib/setup-mac.js`: the guided setup
- `start.command`: starts Storyloom
- `update.command`: updates Storyloom

## Legal disclaimer

Storyloom is a free AI story game for adults 18 and over. All people and characters in its stories are fictional, and any resemblance to real people is coincidental. An AI writes the stories and draws the pictures as you play, so they may be inaccurate, offensive or upsetting, and nobody reviews them first. Storyloom comes as is, with no warranty, and you use it at your own risk. By selecting I agree, you confirm you are 18 or older and accept the full Disclaimer and Liability Waiver, including its release of claims. By playing this game, you waive any and all legal rights and claims.

The full disclaimer and liability waiver is in [TERMS.md](TERMS.md). Storyloom shows it the first time it opens, and again if it changes.

## Fonts

The game page uses Fraunces, Literata and DM Sans, which come with Storyloom under the SIL Open Font License (`public/fonts-license.txt`).
