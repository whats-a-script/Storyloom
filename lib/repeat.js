// Keeps the storyteller from repeating itself. Small models can fall into a loop: they write
// a few sentences, then write the same ones again until they reach their length limit. And
// because the last turns go back to the model word for word, one looped turn invites the next.
//
// Taking out a line the story needs is worse than leaving a repeat in, so a sentence only counts as
// a repeat when it says the same thing in the same words, and only two kinds are taken out:
// - a long sentence of narration that already stands earlier in the passage or in the last turns;
// - a loop: a run of repeated sentences, whatever is in it. What people said in an earlier turn
//   doesn't make a loop, so a letter or a password can come back.
const LONG = 8;                             // words in a long sentence. "I took a deep breath." may come back.
const LOOP = { sentences: 3, words: 25 };   // this much repeated in one go is a loop

const words = s => String(s).toLowerCase().replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) || [];
// Little words that come and go without changing what is said: "all my strength", "all of my strength".
const LITTLE = new Set('a an the of that and but so then just also is are was were be been am has have had will would can could'.split(' '));
const big = w => w.filter(x => !LITTLE.has(x));

// Cuts a paragraph into sentences. Joined together again they are the paragraph, character for character.
const NAME = /(?:^|[\s("“‘])(?:Mr|Mrs|Ms|Dr|St|Prof|Sgt|Capt|Lt|Jr|Sr|[A-HJ-Z])$/;
function sentences(p) {
  const out = []; let from = 0;
  for (const m of p.matchAll(/[.!?…]+["”’')\]*_]*(?:\s+|$)/g)) {
    const end = m.index + m[0].length;
    if (/\p{Ll}/u.test(p[end] || '') || (m[0][0] === '.' && NAME.test(p.slice(from, m.index)))) continue;   // "Wait... no" and "Mrs. Oakes" go on
    out.push(p.slice(from, end)); from = end;
  }
  if (from < p.length) out.push(p.slice(from));
  return out;
}
const ended = s => /[.!?…]["”’')\]*_]*\s*$/.test(s);

// What has been said: whole sentences, and the longer ones without their little words.
const memory = () => ({ said: new Set(), gists: new Set() });
function add(m, w) { if (!w.length) return; m.said.add(w.join(' ')); const k = big(w); if (k.length >= 6) m.gists.add(k.join(' ')); }
const knows = (m, w) => m.said.has(w.join(' ')) || m.gists.has(big(w).join(' '));
// A sentence that isn't finished yet, and may still turn out to be one of these.
const mayKnow = (m, w) => [[m.said, w], [m.gists, big(w.slice(0, -1))]].some(([set, part]) => { const s = part.join(' '); for (const x of set) if (x.startsWith(s)) return true; return false; });

// Returns a function that takes the repeats out of a passage. earlier: the texts of the last turns.
// asked: what the player and the world asked for; a line that is written out there may come back in every turn.
// With live, the passage is still being written: whatever may turn out to be a repeat is held back,
// so that nothing shows up and then disappears again. The function gives back:
//   text       the passage without its repeats
//   dropped    how many sentences were taken out
//   looping    the passage ends in a loop, so there is no point in writing on
//   circling   the same, and the loop repeats this passage itself, not an earlier turn
export function repeatFilter(earlier = [], asked = '') {
  const before = memory(), wanted = ` ${words(asked).join(' ')} `;
  for (const t of earlier) for (const p of String(t || '').split(/\n+/)) for (const s of sentences(p)) add(before, words(s));
  const isLoop = run => { const r = run.filter(x => x.w.length && (x.own || !x.talk)); return r.length >= LOOP.sentences && r.reduce((n, x) => n + x.w.length, 0) >= LOOP.words; };
  return (text, live = false) => {
    const parts = String(text || '').split(/(\n+)/), here = memory(), all = [];   // parts: the paragraphs, with the line breaks between them
    for (let i = 0; i < parts.length; i += 2) {
      let open = false; const list = sentences(parts[i]);
      for (const [k, s] of list.entries()) {
        const w = words(s), talk = open || /["“”]/.test(s), x = { i, s, w, talk, own: false, known: false, out: false };
        if ((s.match(/"/g) || []).length % 2) open = !open;
        if (/[“”]/.test(s)) open = s.lastIndexOf('“') > s.lastIndexOf('”');
        all.push(x);
        const half = live && i === parts.length - 1 && k === list.length - 1 && !ended(s);   // still being written
        if (half && (!w.length || mayKnow(here, w) || mayKnow(before, w))) { x.known = x.own = x.half = true; continue; }
        if (half || !w.length) continue;
        x.own = knows(here, w); x.known = x.own || (knows(before, w) && !wanted.includes(` ${w.join(' ')} `)); add(here, w);
      }
    }
    // Go through the runs of repeated sentences. The last one may still be going on.
    let run = [];
    for (const x of all) { if (x.known || !x.w.length) { run.push(x); continue; } if (isLoop(run)) for (const y of run) y.out = true; run = []; }
    const last = run.filter(x => !x.half), looping = isLoop(last), circling = isLoop(last.slice(last.findLastIndex(x => x.w.length && !x.own) + 1));
    if (looping || (live && run.some(x => x.known))) for (const x of run) x.out = true;
    for (const x of all) if (x.known && !x.talk && x.w.length >= LONG) x.out = true;

    let out = '', dropped = 0;
    for (let i = 0; i < parts.length; i += 2) {
      const list = all.filter(x => x.i === i);
      if (list.some(x => x.out) && list.every(x => x.out || x.known || !x.w.length)) for (const x of list) x.out = true;   // nothing new is left in this paragraph
      dropped += list.filter(x => x.out && x.w.length).length;
      const cut = list.some(x => x.out), kept = list.filter(x => !x.out).map(x => x.s).join('');
      if (kept.trim()) out += (out ? parts[i - 1] : '') + (cut ? kept.trimEnd() : kept);
    }
    return { text: out.trim(), dropped, looping, circling };
  };
}

// The story turns as the storyteller should see them again: without the repeats, so that a
// looped turn in an older story doesn't set off the next one.
export function withoutRepeats(turns, asked) {
  return turns.map((t, i) => ({ ...t, text: repeatFilter(turns.slice(0, i).map(x => x.text), asked)(t.text).text || '(The scene went on as before.)' }));
}

// Small models often write two or three times what the player asked for, and pad the end with what the hero feels and
// will do tomorrow. Gives where to stop: at the end of a paragraph once there are enough words, or, when one
// paragraph goes on and on, at the end of a sentence. most: the largest number of words the player asked for. 0 means write on.
export function enough(text, most) {
  if (!most || words(text).length < most * 1.1) return 0;
  for (const m of text.matchAll(/\n\s*\n/g)) if (words(text.slice(0, m.index)).length >= most * 1.1) return m.index;
  if (words(text).length < most * 1.6) return 0;
  let at = 0, open = false;
  for (const p of text.split(/(\n+)/)) for (const s of /\n/.test(p) ? [p] : sentences(p)) {
    at += s.length; if ((s.match(/["“”]/g) || []).length % 2) open = !open;
    if (!open && ended(s) && at < text.length && words(text.slice(0, at)).length >= most * 1.5) return at;
  }
  return 0;
}

// Runs the storyteller and keeps repeats out of what it writes, while it writes. When it falls into a
// loop it is stopped. If too little is left by then, it gets one more try, and that one is only stopped
// when it circles: lines copied from an earlier turn are taken out, but it may write on from there.
// most: with enough written, it is stopped at the end of a paragraph (see enough).
// write(onText) starts the storyteller; onText returns false when it should stop.
export async function writeFresh(write, show, { earlier = [], asked = '', least = 60, most = 0 } = {}) {
  const clean = repeatFilter(earlier, asked), size = t => words(t).length; let best = '', longest = '';
  for (const again of [false, true]) {
    let stopped = false, r, end = 0;
    const full = await write(t => { r = clean(t, true); show(r.text); stopped = again ? r.circling : r.looping; end = stopped ? 0 : enough(t, most); return !stopped && !end; });
    if (!stopped) r = clean(end ? full.slice(0, end) : full);
    if (full.length > longest.length) longest = full;
    if (size(r.text) > size(best)) best = r.text;
    if (!r.dropped || size(best) >= (stopped ? least : 40)) break;
  }
  // Nothing but old lines, twice: better to show them once than to leave the turn empty.
  if (size(best) < 15) { const t = repeatFilter([], asked)(longest).text; if (size(t) > size(best)) best = t; }
  show(best);
  return best;
}

// Small models sometimes go on after the story: they copy a line of their own instructions, or step out of it to say
// "Remember, ..." or "The choice is yours." Everything from the first copied line on goes, and so do such closing words.
const COPIED = /^[ \t>*_#-]*(?:Your private plan from last turn|Standing directions from the player|Recent turns, word for word|Resolution, decided by the game|Player's action|PLAYER ACTION|PLAYER DIRECTION|RESOLUTION|In-game time|Key events \(permanent record\)|Earlier events that matter now|Notes in focus|The hero now, which wins|Storyteller notes from the player|Storyteller rules)\b[^\n]*:/m;
const ASIDE = /\n[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*\n+(?=[ \t>*_([]*(?:Remember|Note|Please|What (?:will|do|would) you|The choice|Choose|End of|To be continued|Your (?:choices|options)|Options)\b)/i;
const CLOSING = /^[*_([\s]*(?:the choice is yours|choose (?:carefully|wisely)|what (?:will|do|would) you do\b|what('s| is) your next (?:move|action)|good luck)/i;
export function storyOnly(text) {
  let t = String(text || '').replace(/^\s*(?:STORY|Passage|Next passage)\s*:\s*/, '');
  for (const r of [COPIED, ASIDE]) { const m = t.match(r); if (m && t.slice(0, m.index).split(/\s+/).length > 30) t = t.slice(0, m.index); }
  const p = t.trim().split(/\n\s*\n/); while (p.length > 1 && (CLOSING.test(p.at(-1)) || /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(p.at(-1)))) p.pop();
  return p.join('\n\n').trim();
}
