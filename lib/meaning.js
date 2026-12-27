// Finding memories by what they mean ("the man who betrayed me") and not only by the words in them. Optional and off by
// default. A small model in Ollama turns each event and chapter into numbers once, kept beside the story's save, and each
// action is compared with them. If anything here fails or is slow, the turn goes on without it.
import crypto from 'node:crypto';
import { readJSON, atomicWrite } from './util.js';

export const MEANING_MODEL = 'nomic-embed-text';
const key = t => crypto.createHash('sha1').update(t).digest('base64url').slice(0, 12);
const pack = v => { const n = Math.hypot(...v) || 1; return Buffer.from(Int8Array.from(v, x => Math.round(x / n * 127)).buffer).toString('base64'); };
const unpack = s => { const b = Buffer.from(s, 'base64'); return new Int8Array(b.buffer, b.byteOffset, b.length); };
const close = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return s / (Math.sqrt(x * y) || 1); };

// How close each text is to what the player asks: a map from text to a number up to 1, with only the closest few in it.
// The closeness of any two texts is well above 0, so what counts is how far one stands out from the rest.
export async function closest(ask, file, texts, query, { most = 6, batch = 64 } = {}) {
  texts = [...new Set(texts.filter(Boolean))]; if (texts.length < 4 || !query.trim()) return new Map();
  const kept = readJSON(file, {}) || {}, missing = texts.filter(t => !kept[key(t)]).slice(-batch * 4), next = {};
  for (let i = 0; i < missing.length; i += batch) { const part = missing.slice(i, i + batch), v = await ask(part.map(t => 'search_document: ' + t)); part.forEach((t, k) => { if (v[k]) kept[key(t)] = pack(v[k]); }); atomicWrite(file, JSON.stringify(kept)); }
  for (const t of texts) if (kept[key(t)]) next[key(t)] = kept[key(t)];
  if (missing.length) atomicWrite(file, JSON.stringify(next));
  const q = unpack(pack((await ask(['search_query: ' + query.slice(0, 1000)]))[0]));
  const all = texts.filter(t => next[key(t)]).map(t => [t, close(q, unpack(next[key(t)]))]).sort((a, b) => b[1] - a[1]); if (!all.length) return new Map();
  const mid = all[Math.floor(all.length / 2)][1];
  return new Map(all.slice(0, most).map(([t, c]) => [t, Math.max(0, Math.min(1, (c - mid) / 0.25))]).filter(x => x[1] >= 0.3));
}
