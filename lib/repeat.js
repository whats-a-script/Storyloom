// Keeps the storyteller from repeating itself. Small models can fall into a loop: they write
// a few sentences, then write the same ones again until they reach their length limit. And
// because the last turns go back to the model word for word, one looped turn invites the next.
const words = s => String(s).toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) || [];
const split = p => p.match(/[^.!?…]+(?:[.!?…]+["”’')\]]*(?=\s|$)|[.!?…]+|$)\s*/gu) || [p];
const QUOTE = /["“”]/;
const MIN = 5;      // shorter sentences ("No." "He nodded.") may come back as often as they like
const LOOP = 3;     // this many repeated sentences in a row, and the model is going round in circles

// Two sentences are the same when they are word for word equal, or, for longer ones, nearly so.
function sameAs(a, seen) {
  const key = a.join(' '); if (seen.keys.has(key)) return true;
  if (a.length < 10) return false;
  const set = new Set(a);
  return seen.long.some(b => { if (Math.abs(b.size - set.size) > 3) return false; let k = 0; for (const w of set) if (b.has(w)) k++; return k / (set.size + b.size - k) >= 0.85; });
}
function remember(a, seen) { if (a.length < MIN) return; seen.keys.add(a.join(' ')); if (a.length >= 10) seen.long.push(new Set(a)); }
const startsSeen = (a, seen) => { const s = a.join(' '); for (const k of seen.keys) if (k.startsWith(s)) return true; return false; };
const fresh = () => ({ keys: new Set(), long: [], paras: new Set() });

// Takes out sentences that already stand earlier in the text, or in one of the earlier texts.
// Speech is only taken out with its whole paragraph, since people do say things twice.
// looping: the text ends in a run of repeats, so there is no point in writing on.
// live: the text is still being written, so a last sentence that may yet turn out to be a repeat is held back.
export function dropRepeats(text, earlier = [], live = false) {
  const seen = fresh(), out = []; let run = 0, dropped = 0;
  const note = p => { const w = words(p); if (w.length >= MIN) seen.paras.add(w.join(' ')); };
  for (const t of earlier) for (const p of String(t || '').split(/\n+/)) { note(p); for (const s of split(p)) remember(words(s), seen); }
  const paras = String(text || '').split(/\n+/).filter(p => p.trim());
  for (const [i, p] of paras.entries()) {
    const parts = split(p);
    if (seen.paras.has(words(p).join(' '))) { run += parts.length; dropped += parts.length; continue; }
    note(p);
    let kept = '', cut = 0, open = false;
    for (const [k, s] of parts.entries()) {
      const w = words(s), speech = open || QUOTE.test(s);
      if (live && !speech && i === paras.length - 1 && k === parts.length - 1 && !/[.!?…]["”’')\]]*\s*$/.test(s) && startsSeen(w, seen)) break;
      if ((s.match(/"/g) || []).length % 2) open = !open;
      if (s.includes('“') || s.includes('”')) open = s.lastIndexOf('“') > s.lastIndexOf('”');
      if (!speech && w.length >= MIN && sameAs(w, seen)) { cut++; run++; dropped++; continue; }
      if (w.length >= MIN) run = 0;
      remember(w, seen); kept += s;
    }
    // A stray short sentence left over from a repeated paragraph means nothing by itself.
    if (cut && words(kept).length < MIN) continue;
    out.push(kept.trimEnd());
  }
  return { text: out.join('\n\n').trim(), looping: run >= LOOP, dropped };
}

// The story turns as the storyteller should see them again: without the repeats, so that a
// looped turn in an older story doesn't set off the next one.
export function withoutRepeats(turns) {
  const before = [];
  return turns.map(t => { const text = dropRepeats(t.text, before).text; before.push(t.text); return { ...t, text: text || t.text }; });
}

// Runs the storyteller and keeps repeats out of what it writes, while it writes. When it starts going
// round in circles it is stopped. If that leaves next to nothing, it gets one more try.
// write(onText) starts the storyteller; onText returns false when it should stop.
export async function writeFresh(write, earlier, show) {
  let best = '', raw = '';
  for (let tries = 0; tries < 2; tries++) {
    let looped = false;
    const full = await write(t => { const r = dropRepeats(t, earlier, true); show(r.text); looped = r.looping; return !r.looping; });
    const text = dropRepeats(full, earlier).text;
    raw ||= full; if (text.length > best.length) best = text;
    if (!looped || words(best).length >= 60) break;
  }
  best = best || raw; show(best);
  return best;
}
