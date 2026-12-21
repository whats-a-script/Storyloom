// Story scanning: read any story (plain prose, notes, a chapter, a long saved
// playthrough) and build a playable world file from it. Stories are read in
// parts, the findings are merged in code, then one last call turns them into a
// world. A quick scan samples the story; the whole-story scan (lib/scanjob.js)
// reads every part in the background and uses the same pieces as this file.
import { normWorld } from './worlds.js';
import { worldToMd } from './worldfiles.js';
import { normTracked } from './rules.js';

export const PART = 4500;  // characters per part for a quick scan: well inside a small context
const MAX_PARTS = 16;      // a sampled scan reads at most this many parts
const s = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const arr = v => (Array.isArray(v) ? v : []);

// Split on paragraph breaks where possible, so a part never stops mid-sentence.
export function splitAll(text, size = PART) {
  const paras = String(text).replace(/\r/g, '').split(/\n\s*\n/), parts = [];
  let cur = '';
  for (let p of paras) {
    while (p.length > size) { if (cur) { parts.push(cur); cur = ''; } parts.push(p.slice(0, size)); p = p.slice(size); }
    if ((cur + '\n\n' + p).length > size && cur) { parts.push(cur); cur = ''; }
    cur = cur ? cur + '\n\n' + p : p;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

export function splitStory(text, max = MAX_PARTS) {
  const parts = splitAll(text);
  if (parts.length <= max) return { parts, sampled: false, total: parts.length };
  // Read the opening closely (it sets up the world and the cast), then sample the rest evenly.
  // The last part is always included, so a world can start where the story stops.
  const head = Math.min(parts.length, Math.max(1, Math.ceil(max / 3))), rest = max - head, pick = parts.slice(0, head);
  for (let i = 1; i <= rest; i++) pick.push(parts[head + Math.round(i * (parts.length - head - 1) / rest)]);
  return { parts: pick, sampled: true, total: parts.length };
}

export const partPrompt = (text, i, n) => `You are reading part ${i} of ${n} of a story, to turn it into an interactive story game. Report only what this part shows. Do not invent anything.

Story text, part ${i} of ${n}:
"""
${text}
"""

Reply with JSON only, in this shape:
{"title_guess":"the story's title if this part shows it, else empty","setting":"where and when the story takes place, under 60 words","characters":[{"name":"","role":"protagonist, ally, villain or other","desc":"who they are and what they want, under 25 words","traits":["up to 3 skills or strengths"],"items":["up to 3 notable things they carry"]}],"places":[{"name":"","desc":"under 15 words"}],"factions":[{"name":"","desc":"under 15 words"}],"themes":["up to 3 short themes"],"rules":["up to 3 facts about how the world works"],"tone":"a few words","events":"what happens in this part, in order, under 50 words"}
Keep it short: list at most 8 characters and 5 places.`;

// A shorter request for a second try, when the first answer couldn't be read.
export const partPromptShort = (text, i, n) => `Read part ${i} of ${n} of a story. List only what it shows.

"""
${text}
"""

Reply with JSON only, short: {"characters":[{"name":"","role":"protagonist, ally, villain or other","desc":"under 15 words"}],"places":[{"name":""}],"themes":["up to 3 words"],"events":"what happens, under 30 words"}`;

export const isFatal = (err, signal) => !!(err.fatal || err.cancelled || signal?.aborted || /reach|running|pull|not found|key|auth|declined/i.test(err.message || ''));

// Read one part: a full request first. If the answer can't be read, a shorter
// question about the same text; if it was too slow, the first half of the text.
export async function readPart(ai, p, i, n, { stepSec = 150, numCtx = 4096, model = '', signal, log = () => {} } = {}) {
  const a = Date.now(); let got = null, reason = '', detail = '';
  for (let tryNo = 0; tryNo < 2 && !got; tryNo++) {
    const piece = tryNo && reason === 'slow' ? p.slice(0, Math.ceil(p.length / 2)) : p;
    const prompt = tryNo && reason === 'unreadable' ? partPromptShort(piece, i, n) : partPrompt(piece, i, n);
    try {
      got = await ai.json(prompt, signal, { timeoutMs: stepSec * 1000, maxTokens: tryNo && reason === 'unreadable' ? 600 : 1200, numCtx, model: model || undefined });
      if (!got || typeof got !== 'object') { got = null; reason = 'unreadable'; detail = 'its answer could not be read'; }
    } catch (err) {
      if (isFatal(err, signal)) throw err;
      got = null;
      if (err.timeout) { reason = 'slow'; detail = `it took longer than ${stepSec} seconds`; }
      else { reason = 'error'; detail = err.message; }
    }
    if (!got && tryNo === 0) log(`Scan: part ${i} of ${n} failed (${detail}), trying again${reason === 'slow' ? ' with a shorter piece' : reason === 'unreadable' ? ' with a simpler request' : ''}.`);
  }
  return { got, reason, detail, ms: Date.now() - a };
}

// Merge the per-part findings. Characters are matched by name. `list` is indexed
// by part, so a part's place in the story is its index.
export function mergeFindings(list, lim = {}) {
  const L = { chars: 16, places: 12, factions: 8, events: 30, ...lim };
  const chars = new Map(), places = new Map(), factions = new Map(), themes = new Map(), rules = [], events = [], settings = [], tones = [];
  let title = '';
  const ROLES = ['protagonist', 'villain', 'ally', 'other'];
  const n = list.length;
  for (const [i, f] of list.entries()) {
    if (!f) continue;
    title = title || s(f.title_guess);
    if (s(f.setting)) settings.push(s(f.setting));
    if (s(f.tone)) tones.push(s(f.tone));
    if (s(f.events)) events.push({ part: i + 1, text: s(f.events).slice(0, 400) });
    for (const c of arr(f.characters)) {
      const name = s(c?.name).slice(0, 40); if (!name || /^(the )?(narrator|unknown|you|i|me)$/i.test(name)) continue;
      const k = name.toLowerCase(), cur = chars.get(k) || { name, role: 'other', desc: '', traits: [], items: [], seen: 0, first: i, last: i };
      cur.seen++; cur.last = i;
      const role = s(c.role).toLowerCase(); if (ROLES.indexOf(role) >= 0 && (cur.role === 'other' || role === 'protagonist')) cur.role = role;
      if (s(c.desc).length > cur.desc.length) cur.desc = s(c.desc).slice(0, 300);
      for (const t of arr(c.traits)) if (s(t) && !cur.traits.some(x => x.toLowerCase() === s(t).toLowerCase())) cur.traits.push(s(t).slice(0, 40));
      for (const t of arr(c.items)) if (s(t) && !cur.items.some(x => x.toLowerCase() === s(t).toLowerCase())) cur.items.push(s(t).slice(0, 40));
      chars.set(k, cur);
    }
    for (const [map, key] of [[places, 'places'], [factions, 'factions']]) for (const p of arr(f[key])) {
      const name = s(p?.name).slice(0, 50); if (!name) continue; const k = name.toLowerCase(), cur = map.get(k) || { name, desc: '', seen: 0, last: i };
      cur.seen++; cur.last = i; if (s(p.desc).length > cur.desc.length) cur.desc = s(p.desc).slice(0, 200); map.set(k, cur);
    }
    for (const t of arr(f.themes)) { const k = s(t).toLowerCase(); if (k) themes.set(k, { name: s(t).slice(0, 40), seen: (themes.get(k)?.seen || 0) + 1 }); }
    for (const r of arr(f.rules)) if (s(r) && !rules.some(x => x.toLowerCase() === s(r).toLowerCase())) rules.push(s(r).slice(0, 200));
  }
  const rank = { protagonist: 0, villain: 2, ally: 1, other: 3 };
  const byWeight = (a, b) => b.seen - a.seen;
  // Who is around in the closing parts: the last two parts that were read.
  const readIdx = list.map((f, i) => (f ? i : -1)).filter(i => i >= 0), endFrom = readIdx.length > 1 ? readIdx.at(-2) : readIdx[0] ?? 0;
  const allChars = [...chars.values()];
  const atEnd = allChars.filter(c => c.last >= endFrom && n > 1).sort(byWeight).map(c => c.name).slice(0, 8);
  return {
    title, settings: settings.slice(0, 6), tone: tones.slice(0, 4).join('; '), events: events.length > L.events ? events.filter((e, k) => k < 4 || k >= events.length - 4 || k % Math.ceil(events.length / L.events) === 0).slice(0, L.events + 8) : events,
    characters: allChars.sort((a, b) => rank[a.role] - rank[b.role] || b.seen - a.seen || a.first - b.first).slice(0, L.chars),
    places: [...places.values()].sort(byWeight).slice(0, L.places), factions: [...factions.values()].sort(byWeight).slice(0, L.factions),
    themes: [...themes.values()].sort(byWeight).slice(0, 8).map(t => t.name), rules: rules.slice(0, 12), atEnd
  };
}

// The notes, cut down so a small model can take them in at once.
export function compactNotes(notes, nChars = 12) {
  return {
    title: notes.title, setting: notes.settings.slice(0, 3), tone: notes.tone,
    characters: notes.characters.slice(0, nChars).map(c => ({ name: c.name, role: c.role, desc: c.desc, traits: c.traits.slice(0, 3), items: c.items.slice(0, 3) })),
    places: notes.places.slice(0, 8).map(p => ({ name: p.name, desc: p.desc })), factions: notes.factions.slice(0, 5).map(p => ({ name: p.name, desc: p.desc })),
    themes: notes.themes, rules: notes.rules.slice(0, 8)
  };
}

const SHAPE = (start) => `{"title":"the story's title, or a fitting 2-4 word title","genre":"short genre","tagline":"one hooky sentence","background":"${start === 'end' ? '80-150 words in second person describing the situation exactly where the story stops: where the player is, who is there, and what is happening right now' : '80-150 words in second person setting the scene at the start of the story'}","firstAction":"${start === 'end' ? 'instruction to the storyteller for the first scene: pick up exactly where the story stops, without retelling earlier events' : 'instruction to the storyteller for the opening scene'}","objective":"the player's goal${start === 'end' ? ' from this point on' : ''}, one sentence","victory":"one sentence","defeat":"one sentence","instructions":"2-4 sentences of rules for the storyteller, including the themes to honor and how the world works","style":"one sentence describing the prose style, matching the story","art":"one line describing a visual style for illustrations","skills":["4 skill names that fit the story, one or two words each"],"chars":[{"name":"","desc":"one or two sentences${start === 'end' ? ', as they are at the end of the story' : ''}","skills":{"<each skill>":0-5},"items":["up to 3 items they have${start === 'end' ? ' at this point' : ''}"]}],${start === 'end' ? '"story_so_far":"under 200 words, past tense: what has happened in the story up to where it stops, with names",' : ''}"tracked":[{"name":"a value worth tracking in this story, such as money, a reputation, supplies or a quest stage","type":"number or text","start":"its value ${start === 'end' ? 'where the story stops' : 'at the start'}","shown":true,"desc":"what it measures, under 12 words","update":"when it goes up or down, under 15 words"}],"look":{"sky":["#hex top","#hex horizon"],"land":["#hex far","#hex middle","#hex near"],"glow":"#hex for the main light","acc":"#hex accent colour","kind":"one of sea, city, forest, space, mountains, desert"}}`;

export const worldFromNotesPrompt = (notes, nameHint) => `Turn these notes about a story into a world for an interactive story game. The player picks one of the story's characters and plays from the situation near the start of the story. Stay true to the story: use its names, places, themes and tone. Do not copy long passages.

Notes from reading the story${nameHint ? ` (file name: ${nameHint})` : ''}:
${JSON.stringify(notes)}

Reply with JSON only, in this shape:
${SHAPE('beginning')}
Rules: "chars" lists 2 to 4 playable characters from the story, the protagonist first. Give each a total of about 9 skill points that matches what they can do in the story. "tracked" lists 0 to 3 values that matter in this story; leave it empty if nothing fits.`;

// Continue the story: the world starts where the text stops.
export const continuePrompt = (notes, nameHint, timeline, atEnd, lastText) => `Turn these notes about a story into a world for an interactive story game. The player picks one of the story's characters and CONTINUES the story from exactly where the text stops. Stay true to the story: use its names, places, themes and tone. Do not copy long passages.

Notes from reading the story${nameHint ? ` (file name: ${nameHint})` : ''}:
${JSON.stringify(notes)}

What happens in the story, in order:
${timeline.map(t => '- ' + t).join('\n') || '- (not known)'}

People in the closing scenes: ${atEnd.join(', ') || 'not known'}

The end of the story text, where play picks up:
"""
${lastText}
"""

Reply with JSON only, in this shape:
${SHAPE('end')}
Rules: "chars" lists 2 to 4 playable characters from the story, the protagonist first, preferring people in the closing scenes. Give each a total of about 9 skill points that matches what they can do in the story. "tracked" lists 0 to 3 values that matter in this story; leave it empty if nothing fits.`;

export const timelinePrompt = (events, from, to) => `These are notes on parts ${from} to ${to} of a long story, in order:
${events.map(e => `- Part ${e.part}: ${e.text}`).join('\n')}

Summarize what happens across these parts in one or two sentences, under 45 words, past tense, keeping the important names. Reply with JSON only: {"summary":""}`;

// The story's own last passage, word for word, for a world that starts where the story stops.
// Up to about 2,500 characters, starting at a paragraph so it doesn't open mid-sentence.
export function resumeFrom(text, max = 2500) {
  let t = String(text || '').replace(/\r/g, '').trim();
  if (t.length > max) { t = t.slice(-max); const i = t.indexOf('\n\n'); if (i >= 0 && i < t.length - 300) t = t.slice(i + 2); else { const j = t.search(/[.!?]["')\]]?\s/); if (j >= 0 && j < 400) t = t.slice(j + 1); } }
  // Headings inside the passage would break the world file's sections, so they become plain lines.
  return t.replace(/^#+\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

// Lore for the game's memory: the story's people, places and groups.
// Everyone is included, playable characters too: a story played as one of them still
// needs the others in its memory. The player's own character is left out when the game starts.
export function loreFrom(notes) {
  const out = [];
  for (const c of notes.characters) out.push({ name: c.name, type: 'character', note: `${c.role !== 'other' ? `(${c.role}) ` : ''}${c.desc || 'Appears in the story.'}` });
  for (const p of notes.places) out.push({ name: p.name, type: 'place', note: p.desc || 'A place in the story.' });
  for (const f of notes.factions) out.push({ name: f.name, type: 'faction', note: f.desc || 'A group in the story.' });
  return out;
}

// Build the world from the notes. start: 'beginning' or 'end' (continue where the story stops).
export async function buildWorld(ai, notes, { name = '', start = 'beginning', timeline = null, lastText = '', stepSec = 150, model = '', numCtx, signal, nChars = 12 } = {}) {
  const compact = compactNotes(notes, nChars);
  const tl = timeline || notes.events.map(e => `Part ${e.part}: ${e.text}`).slice(-24);
  const prompt = start === 'end' ? continuePrompt(compact, name, tl, notes.atEnd || [], String(lastText || '').slice(-3000)) : worldFromNotesPrompt({ ...compact, events: notes.events.slice(0, 30).map(e => `Part ${e.part}: ${e.text}`) }, name);
  let v = null;
  for (let k = 0; k < 2 && !v; k++) {
    try { v = await ai.json(prompt, signal, { timeoutMs: stepSec * 2000, maxTokens: 2000, model: model || undefined, ...(numCtx ? { numCtx } : {}) }); }
    catch (err) { if (isFatal(err, signal) || k) throw err.timeout ? new Error(`Building the world took longer than ${stepSec * 2} seconds. Try again, or use a smaller model.`) : err; }
  }
  if (!v || typeof v !== 'object') throw new Error('The storyteller did not return a world. Try building it again.');
  // Keep the story's own cast if the model dropped them.
  if (!arr(v.chars).length) {
    const pref = start === 'end' ? notes.characters.filter(c => (notes.atEnd || []).includes(c.name)) : [];
    v.chars = [...pref, ...notes.characters].filter((c, i, a) => a.indexOf(c) === i).slice(0, 3).map(c => ({ name: c.name, desc: c.desc, items: c.items.slice(0, 3) }));
  }
  if (!s(v.title)) v.title = notes.title || name.replace(/\.[a-z]+$/i, '') || 'Scanned story';
  v.tracked = normTracked(v.tracked);
  const world = normWorld(v);
  if (start === 'end') { world.storySoFar = s(v.story_so_far).slice(0, 2000) || tl.slice(-6).join(' '); world.resumeText = resumeFrom(lastText); }
  world.lore = loreFrom(notes);
  const extra = [];
  if (notes.themes.length) extra.push(`## Themes\n${notes.themes.map(t => '- ' + t).join('\n')}`);
  if (notes.rules.length) extra.push(`## How the world works\n${notes.rules.map(r => '- ' + r).join('\n')}`);
  if (timeline && timeline.length) extra.push(`## Story timeline\n${timeline.map(t => '- ' + t).join('\n')}`);
  let md = worldToMd(world);
  if (extra.length) md = md.replace('\n## Style\n', `\n${extra.join('\n\n')}\n\n## Style\n`);
  return { md, world };
}

// The quick (sampled) scan. onStatus(info) reports progress: { text, part, parts, done, skipped, elapsed, left }.
export async function scanStory(ai, text, { name = '', onStatus = () => {}, signal, stepSec = 150, log = () => {}, quick = true, model = '', numCtx = 4096, gpu = null, fallbackModel = '', mainModel = '', start = 'beginning' } = {}) {
  text = String(text || '').replace(/^\uFEFF/, '');
  if (text.trim().length < 200) throw new Error('That story is too short to scan. Paste at least a few paragraphs.');
  const { parts, sampled, total } = splitStory(text, quick ? 6 : MAX_PARTS);
  let warn = '';
  const found = [], skipped = [], t0 = Date.now(), times = [];
  const why = { slow: 0, unreadable: 0, error: 0 }; let lastError = '';
  // Load the model first and see where it runs, so the time limits and model fit this PC.
  if (gpu) {
    onStatus({ text: 'Loading the model…', part: 0, parts: parts.length, done: 0, skipped: 0, elapsed: Date.now() - t0, left: null, warn });
    const w = await placement(ai, gpu, { stepSec, model, mainModel, fallbackModel, signal, log });
    stepSec = w.stepSec; model = w.model; warn = w.warn;
  }
  for (const [i, p] of parts.entries()) {
    if (signal?.aborted) throw Object.assign(new Error('Scan cancelled.'), { cancelled: true });
    const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
    onStatus({ text: `Reading part ${i + 1} of ${parts.length}…`, part: i + 1, parts: parts.length, done: i, skipped: skipped.length, elapsed: Date.now() - t0, left: avg ? avg * (parts.length - i) : null, warn });
    const r = await readPart(ai, p, i + 1, parts.length, { stepSec, numCtx, model, signal, log });
    const secs = Math.round(r.ms / 1000); times.push(r.ms);
    if (r.reason === 'error') lastError = r.detail;
    if (r.got) { found.push(r.got); log(`Scan: part ${i + 1} of ${parts.length} read in ${secs}s.`); }
    else { found.push(null); skipped.push(i + 1); why[r.reason] = (why[r.reason] || 0) + 1; log(`Scan: part ${i + 1} of ${parts.length} skipped after ${secs}s (${r.detail}).`); }
  }
  const skipWhy = why.unreadable >= why.slow && why.unreadable >= why.error ? 'unreadable' : why.slow >= why.error ? 'slow' : 'error';
  if (!found.some(Boolean)) throw new Error(skipWhy === 'slow' ? `The model couldn't read any part of the story in time (each step is allowed ${stepSec} seconds). Try a smaller scanning model, close other programs, or scan a shorter piece.` : skipWhy === 'error' ? `The model couldn't read any part of the story. Ollama said: ${lastError}` : `The model's answers couldn't be read for any part of the story. Try qwen2.5:3b for scanning in the menu (a little slower, but steadier), or scan again.`);
  const notes = mergeFindings(found);
  if (!notes.characters.length) throw new Error('No characters were found in that story. Try a piece where the characters appear by name.');
  onStatus({ text: 'Building the world…', part: parts.length, parts: parts.length, done: parts.length, skipped: skipped.length, elapsed: Date.now() - t0, left: null });
  const { md, world } = await buildWorld(ai, notes, { name, start, lastText: parts.at(-1), stepSec, model, signal });
  return { md, world, notes, sampled, parts: parts.length, total, skipped, skipWhy: skipped.length ? skipWhy : '', warn, start, seconds: Math.round((Date.now() - t0) / 1000) };
}

// Load the model once and see where it runs. On the processor each step gets more
// time and, if no scanning model is set, a small model is used instead.
export async function placement(ai, gpu, { stepSec, model, mainModel, fallbackModel, signal, log = () => {} }) {
  let warn = '', share = null;
  try { await ai.json('Reply with this JSON: {"ok":true}', signal, { timeoutMs: Math.max(stepSec, 300) * 1000, maxTokens: 8, model: model || undefined }); } catch (err) { if (isFatal(err, signal)) throw err; }
  const g = await gpu(model || mainModel); share = g ? g.share : null;
  if (g && g.share < 0.1) {
    stepSec = Math.max(stepSec, 300);
    if (!model && fallbackModel) { model = fallbackModel; warn = `This PC has no graphics card the storyteller can use, so the scan uses the smaller, faster model ${fallbackModel}.`; }
    else if (!model) warn = `This PC has no graphics card the storyteller can use, so ${mainModel || 'the model'} runs on the processor and each part is slow. For faster scans, run "ollama pull qwen2.5:1.5b" in PowerShell and scan again; Storyloom will use it.`;
    log('Scan: running on the processor' + (model ? ` with ${model}` : '') + `, ${stepSec}s allowed per step.`);
  } else if (g && g.share < 0.9) { warn = `The model is only ${Math.round(g.share * 100)}% on your graphics card, so the rest runs on the processor and is slow. Close ComfyUI and other programs, or use a smaller model.`; log('Scan: ' + warn); }
  else if (g) log(`Scan: ${model || mainModel} runs on the graphics card.`);
  return { stepSec, model, warn, share };
}
