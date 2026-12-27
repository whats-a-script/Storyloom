// Keeps every prompt inside what the model can read at once (numCtx). Ollama cuts a longer prompt without saying
// so, and what it cuts is the beginning: the world's rules, the hero and the story's memory. So Storyloom measures
// each prompt first and leaves out the least important memory until it fits.

// Each step leaves out more than the one before. The first changes nothing, so a turn that fits is sent as always.
// names: how many names are listed as known but not in focus. extra: letters of a note's own sections. direct and
// turn: letters of an earlier direction or passage. facts: facts sent for each note. focus, keys, recent: notes, key events and turns sent.
// chapters: how many closed chapters. chapter: letters of each.
// The last two also shorten what the player wrote to last (standing directions), and say so.
const CUTS = [
  {},
  { names: 60, direct: 1200 },
  { names: 40, direct: 600, extra: 250 },
  { names: 25, direct: 600, extra: 100, focus: 10, keys: 14, recent: 4, facts: 8, chapters: 1 },
  { names: 10, direct: 400, extra: 0, focus: 8, keys: 10, recent: 3, facts: 6, chapters: 1, chapter: 600 },
  { names: 0, direct: 300, extra: 0, focus: 6, keys: 6, recent: 2, lore: 700, facts: 5, chapters: 0 },
  { names: 0, direct: 300, extra: 0, focus: 4, keys: 4, recent: 1, lore: 400, turn: 3000, facts: 4, chapters: 0 },
  { names: 0, direct: 200, extra: 0, focus: 3, keys: 3, recent: 1, lore: 300, facts: 3, chapters: 0, turn: 1500, summary: 1500, plot: 600 },
  { names: 0, direct: 200, extra: 0, focus: 1, keys: 2, recent: 1, lore: 200, facts: 3, chapters: 0, turn: 900, summary: 900, plot: 200 }
];

// About how many tokens a text is. Ollama can't count them without running the model, so this errs a little high:
// English is about 4.4 letters a token (measured with Hermes 3), and other alphabets take more tokens for each letter.
export function tokensIn(text) {
  let plain = 0, other = 0, wide = 0;
  for (const c of String(text ?? '')) { const n = c.codePointAt(0); if (n < 128) plain++; else if (n < 0x2e80) other++; else wide++; }
  return Math.ceil(plain / 4.2 + other + wide * 1.5);
}

// Shorten a text to about n letters at a word, keeping its start or its end. Without n it stays whole.
export function clip(text, n, end = false) {
  text = String(text ?? ''); if (n == null || text.length <= n) return text;
  return end ? '...' + text.slice(-n).replace(/^\S*\s+/, '') : text.slice(0, n).replace(/\s+\S*$/, '') + '...';
}

// make(cut) writes the prompt. room is how many tokens it may take (none: no limit, as with Claude).
// Returns the fullest prompt that fits, or the shortest one with how far it is over.
export function fit(make, room) {
  let text = '';
  for (const cut of CUTS) {
    text = make(cut);
    if (!room || tokensIn(text) <= room) return { text, cut, over: 0 };
  }
  return { text, cut: CUTS.at(-1), over: tokensIn(text) - room };
}

// Send a prompt that fits. If the model still says it's too long (the count is an estimate), try a shorter one.
export async function sendFitted(make, room, send) {
  for (let r = room; ; r = Math.floor(r * 0.8)) {
    const f = fit(make, r);
    try { return { got: await send(f.text), cut: f.cut }; }
    catch (err) { if (!err.tooLong || !room || r < room * 0.5) throw err; }
  }
}
