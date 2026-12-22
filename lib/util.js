// Small helpers shared by the server: names, safe file writes, JSON.
import fs from 'node:fs';
import path from 'node:path';

export const clone = o => JSON.parse(JSON.stringify(o));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const LABELS = ['Incapable', 'Weak', 'Average', 'Skilled', 'Expert', 'Exceptional'];
export const TYPES = ['character', 'place', 'item', 'faction'];
export const FOLDERS = { character: 'Characters', place: 'Places', item: 'Items', faction: 'Factions' };

// A name that is safe as an Obsidian note title and file name.
export const cleanName = v => String(v ?? '').replace(/[\[\]|#^\\/:*?"<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
export const fname = v => cleanName(v) || 'Untitled';
export const escRe = v => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const nz = v => String(v ?? '').replace(/\s+/g, ' ').trim();

const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Write a file so that a crash or power cut leaves either the old or the new
// version on disk, never half of one: write a temp file, flush it, rename it.
export function atomicWrite(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 6)}`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return; }
    catch (e) {
      // Windows can briefly lock a file that Obsidian or antivirus is reading.
      if (i >= 10 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { try { fs.unlinkSync(tmp); } catch {} throw e; }
      pause(40 * (i + 1));
    }
  }
}

// Append one line and flush it to disk before returning.
export function appendLine(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const fd = fs.openSync(file, 'a');
  try { fs.writeSync(fd, JSON.stringify(obj) + '\n'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

export function readJSON(file, d) { try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } }
export function readText(file) { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } }

// Pull a JSON object out of a model reply, even if it is wrapped in prose or a code fence.
// Read a model's JSON answer. Small models sometimes wrap it in a list, add text
// around it, or stop mid-answer when they reach their length limit; this keeps
// whatever complete part of the answer there is.
export function parseJSON(text) {
  const s = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const pick = v => Array.isArray(v) ? v.find(x => x && typeof x === 'object' && !Array.isArray(x)) || null : v && typeof v === 'object' ? v : null;
  try { return pick(JSON.parse(s)); } catch {}
  const a = s.indexOf('{'); if (a < 0) return null;
  const b = s.lastIndexOf('}');
  if (b > a) { try { return pick(JSON.parse(s.slice(a, b + 1))); } catch {} }
  return repairJSON(s.slice(a));
}

// Close a cut-off JSON object at the last point where it was complete.
export function repairJSON(s) {
  const stack = [], cuts = []; let inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') { inStr = false; cuts.push([i + 1, stack.slice()]); } continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') { stack.pop(); cuts.push([i + 1, stack.slice()]); if (!stack.length) break; }
    else if (c === ',') cuts.push([i, stack.slice()]);
    else if (/[0-9el]/.test(c) && /[\s,}\]]/.test(s[i + 1] || '')) cuts.push([i + 1, stack.slice()]);
  }
  for (let k = cuts.length - 1; k >= 0 && k >= cuts.length - 400; k--) {
    const [pos, st] = cuts[k];
    const t = s.slice(0, pos).replace(/[,:\s]+$/, '') + st.slice().reverse().join('');
    try { const v = JSON.parse(t); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch {}
  }
  return null;
}
