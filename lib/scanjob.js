// Whole-story scans. Reads every part of a long story in the background, saves
// what it found after each part (so a scan can be paused, survive a restart and
// carry on where it stopped), keeps a readable notes file in the vault as it goes,
// then sums up the story and builds a world from all of it. A world can also be
// built early from the parts read so far.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { splitAll, readPart, mergeFindings, buildWorld, timelinePrompt, placement, resumeFrom } from './scan.js';
import { worldId } from './worldfiles.js';
import { atomicWrite, readJSON, fname, sleep } from './util.js';

const s = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const BIG = { chars: 40, places: 30, factions: 15, events: 1e6 };
const ACTIVE = ['queued', 'reading', 'summarizing', 'building'];

export class ScanJobs {
  // opts() gives the current settings (may be async): { stepSec, model, mainModel, fallbackModel, numCtx, parallel, gpu }
  constructor({ dir, store, getAI, opts, partSize = () => 8000, log = () => {}, push = () => {}, busy = () => false, beforeRun = async () => {} }) {
    Object.assign(this, { dir, store, getAI, opts, partSize, log, push, busy, beforeRun });
    this.jobs = new Map(); this.running = null; this.building = false;
    fs.mkdirSync(dir, { recursive: true });
    for (const id of fs.readdirSync(dir)) {
      const j = readJSON(path.join(dir, id, 'job.json'), null); if (!j || !j.id) continue;
      if (ACTIVE.includes(j.status)) { j.status = 'paused'; j.phase = ''; j.note = 'Storyloom was closed during this scan. Press Resume to carry on where it stopped.'; this.save(j); }
      this.jobs.set(j.id, j);
      this.addResume(j);
    }
  }
  // Worlds built before Storyloom kept the story's last passage get it added, so a new
  // story in them opens exactly where the uploaded text stops.
  addResume(j) {
    try {
      if (j.status !== 'done' || j.start !== 'end' || !j.worldFile) return;
      const f = path.join(this.store.worldDir, j.worldFile); if (!fs.existsSync(f)) return;
      const md = fs.readFileSync(f, 'utf8'); if (/^## Where the story stops/m.test(md) || !/\n## Characters\n/.test(md)) return;
      const last = splitAll(fs.readFileSync(this.file(j, 'story.txt'), 'utf8'), j.partSize).at(-1);
      atomicWrite(f, md.replace('\n## Characters\n', `\n## Where the story stops\n${resumeFrom(last)}\n\n## Characters\n`));
      this.log(`Added the story's last passage to "${j.world?.title || j.worldFile}", so it opens where the story stops.`);
    } catch (err) { this.log('Could not update a scanned world: ' + err.message); }
  }
  file(j, f) { return path.join(this.dir, j.id, f); }
  save(j) { const { _ac, _buildNow, _lastEmit, ...rest } = j; atomicWrite(this.file(j, 'job.json'), JSON.stringify(rest)); }
  counts(j) {
    let read = 0, skipped = 0;
    for (const v of Object.values(j.found)) { if (v) read++; else skipped++; }
    return { read, skipped, done: read + skipped };
  }
  view(j) {
    const c = this.counts(j);
    return { id: j.id, name: j.name, title: j.world?.title || j.title || '', status: j.status, start: j.start, total: j.total, read: c.read, skipped: c.skipped, done: c.done, phase: j.phase || '', left: j.left ?? null, elapsed: j.elapsed || 0, warn: j.warn || '', note: j.note || '', error: j.error || '', world: j.world || null, notesFile: j.notesFile || '', model: j.model || '', parallel: j.parallel || 1, onGpu: j.onGpu ?? null, chars: j.chars || 0, createdAt: j.createdAt, updatedAt: j.updatedAt };
  }
  list() { return [...this.jobs.values()].sort((a, b) => b.createdAt - a.createdAt).map(j => this.view(j)); }
  emit(j, force = true) {
    const now = Date.now(); j.updatedAt = now;
    if (!force && now - (j._lastEmit || 0) < 1000) return;
    j._lastEmit = now; this.push({ type: 'scan', job: this.view(j) });
  }

  create(text, { name = '', start = 'end' } = {}) {
    text = String(text || '').replace(/^\uFEFF/, '').replace(/\r/g, '');
    if (text.trim().length < 200) throw new Error('That story is too short to scan. Paste at least a few paragraphs.');
    const id = 's_' + crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
    start = start === 'beginning' ? 'beginning' : 'end';
    const old = this.jobs.get(id);
    if (old) {
      // The same story again: carry on with what was already read.
      const changed = old.start !== start; old.start = start; old.note = '';
      if (old.status === 'done') { if (changed) { old.status = 'queued'; old.rebuild = true; this.save(old); this.emit(old); this.kick(); } return { job: this.view(old), again: true }; }
      if (!ACTIVE.includes(old.status)) { old.status = 'queued'; old.error = ''; }
      this.save(old); this.emit(old); this.kick();
      return { job: this.view(old), again: true };
    }
    const partSize = this.partSize();
    const parts = splitAll(text, partSize), total = parts.length;
    // The last parts are read first, so a world can start where the story stops even
    // if it's built before the scan finishes. Then the story is read in order.
    const tail = [...new Set([total - 1, total - 2].filter(i => i >= 0))];
    const order = [...tail, ...parts.map((_, i) => i).filter(i => !tail.includes(i))];
    const j = { id, name: String(name || '').slice(0, 80), title: '', start, partSize, total, chars: text.length, order, found: {}, tries: {}, timeline: [], status: 'queued', createdAt: Date.now(), updatedAt: Date.now(), elapsed: 0 };
    fs.mkdirSync(path.join(this.dir, id), { recursive: true });
    atomicWrite(this.file(j, 'story.txt'), text);
    this.save(j); this.jobs.set(id, j); this.emit(j);
    this.log(`Whole-story scan added: ${Math.round(text.length / 1000)}k characters in ${total} parts.`);
    this.kick();
    return { job: this.view(j), again: false };
  }
  get(id) { return this.jobs.get(id) || null; }
  pause(id) {
    const j = this.jobs.get(id); if (!j) return null;
    if (this.running === j) { j.pauseWanted = true; j._ac?.abort(); }
    else if (j.status === 'queued') { j.status = 'paused'; j.note = 'Paused. Press Resume to carry on where it stopped.'; this.save(j); this.emit(j); }
    return this.view(j);
  }
  resume(id) {
    const j = this.jobs.get(id); if (!j) return null;
    if (!ACTIVE.includes(j.status) && j.status !== 'done') { j.status = 'queued'; j.note = ''; j.error = ''; this.save(j); this.emit(j); this.kick(); }
    return this.view(j);
  }
  // Build (or rebuild) the world. While reading: from the parts read so far. Otherwise a
  // build-only run: done scans rebuild with all of it; paused scans build a draft.
  build(id, start) {
    const j = this.jobs.get(id); if (!j) return null;
    if (start === 'end' || start === 'beginning') j.start = start;
    if (!this.counts(j).read) throw new Error('No parts have been read yet. Wait for a few parts first.');
    if (this.running === j) { j._buildNow = true; j.note = 'Building the world from the parts read so far. Reading carries on.'; this.emit(j); }
    else { j.buildOnly = true; j.status = 'queued'; j.note = ''; j.error = ''; this.save(j); this.emit(j); this.kick(); }
    return this.view(j);
  }
  remove(id) {
    const j = this.jobs.get(id); if (!j) return false;
    if (this.running === j) { j.removing = true; j._ac?.abort(); }
    this.jobs.delete(id);
    try { fs.rmSync(path.join(this.dir, id), { recursive: true, force: true }); } catch {}
    this.push({ type: 'scan', removed: id });
    return true;
  }
  kick() {
    if (this.running) return;
    const next = [...this.jobs.values()].filter(j => j.status === 'queued').sort((a, b) => a.updatedAt - b.updatedAt)[0];
    if (next) this.run(next);
  }

  async run(j) {
    this.running = j; j.pauseWanted = false; j.removing = false;
    const ac = new AbortController(); j._ac = ac; const signal = ac.signal;
    const ai = this.getAI();
    let o;
    try { o = await this.opts(); } catch (err) { o = {}; }
    let stepSec = o.stepSec, model = o.model, parallel = 1;
    const numCtx = o.numCtx;
    const text = fs.readFileSync(this.file(j, 'story.txt'), 'utf8'), parts = splitAll(text, j.partSize);
    const t0 = Date.now(), base = j.elapsed || 0, tick = () => { j.elapsed = base + Date.now() - t0; };
    const buildOnly = j.buildOnly, rebuild = j.rebuild; j.buildOnly = false; j.rebuild = false;
    try {
      await this.beforeRun();
      j.status = 'reading'; j.phase = 'Loading the model…'; j.error = ''; this.emit(j);
      if (o.gpu) {
        const w = await placement(ai, o.gpu, { stepSec, model, mainModel: o.mainModel, fallbackModel: o.fallbackModel, signal, log: this.log });
        stepSec = w.stepSec; model = w.model; j.warn = w.warn;
        j.onGpu = w.share == null ? null : w.share >= 0.9;
        parallel = w.share != null && w.share >= 0.9 ? Math.max(1, Math.min(4, o.parallel || 1)) : 1;
      }
      j.model = model || o.mainModel; j.parallel = parallel;
      const ctx = { ai, stepSec, model, numCtx, signal, parts };
      if (buildOnly) {
        const all = this.counts(j).done >= j.total;
        if (all) await this.summarize(j, ctx);
        await this.buildAndSave(j, ctx, !all);
        j.status = all ? 'done' : 'paused'; j.phase = ''; j.note = all ? '' : 'The world is built from the parts read so far. Press Resume to read the rest; the world is rebuilt when the scan finishes.';
        tick(); this.save(j); this.emit(j); return;
      }
      if (!rebuild) {
        const todo = j.order.filter(i => !(String(i) in j.found) || (j.found[i] === null && (j.tries[i] || 0) < 2));
        const totalTodo = todo.length; let did = 0, msSum = 0; const tRead = Date.now();
        this.log(`Scan: reading ${totalTodo} of ${j.total} parts${parallel > 1 ? `, ${parallel} at a time` : ''}${j.model ? ` with ${j.model}` : ''}.`);
        const worker = async () => {
          while (todo.length && !signal.aborted) {
            while (this.busy() && !signal.aborted) {
              if (!/Waiting/.test(j.phase)) { j.phase = 'Waiting while the storyteller writes a turn…'; this.emit(j); }
              await sleep(1000);
            }
            if (signal.aborted) return;
            if (j._buildNow && !this.building) {
              j._buildNow = false; this.building = true;
              try { await this.buildAndSave(j, ctx, true); j.note = `World updated from ${this.counts(j).read} parts. Reading carries on.`; }
              catch (err) { if (signal.aborted) return; j.note = 'Could not build the world yet: ' + err.message; }
              finally { this.building = false; this.emit(j); }
              continue;
            }
            const i = todo.shift(); if (i == null) return;
            j.phase = `Reading part ${i + 1} of ${j.total}…`; this.emit(j, false);
            const r = await readPart(ai, parts[i], i + 1, j.total, { stepSec, numCtx, model, signal, log: this.log });
            j.tries[i] = (j.tries[i] || 0) + 1; j.found[i] = r.got || null; did++; msSum += r.ms; tick();
            if (!j.title && r.got && s(r.got.title_guess)) j.title = s(r.got.title_guess).slice(0, 60);
            this.log(r.got ? `Scan: part ${i + 1} of ${j.total} read in ${Math.round(r.ms / 1000)}s.` : `Scan: part ${i + 1} of ${j.total} skipped (${r.detail}).`);
            const remaining = todo.length, perPart = (Date.now() - tRead) / did, perCall = msSum / did;
            j.left = Math.round(perPart * remaining + perCall * 7);
            const c = this.counts(j);
            j.phase = remaining ? `Read ${c.read} of ${j.total} parts.` : 'Read every part.';
            this.save(j); this.emit(j, !remaining);
            if (did % 10 === 0) this.writeNotes(j, parts);
          }
        };
        await Promise.all(Array.from({ length: parallel }, worker));
        if (signal.aborted) throw Object.assign(new Error('Scan paused.'), { cancelled: true });
        if (!totalTodo || did) this.log(`Scan: finished reading (${this.counts(j).read} read, ${this.counts(j).skipped} skipped).`);
      }
      const c = this.counts(j);
      if (!c.read) throw new Error('The model couldn\'t read any part of the story. Check that Ollama is running, try another scanning model in the menu, then press Resume.');
      this.writeNotes(j, parts);
      await this.summarize(j, ctx);
      await this.buildAndSave(j, ctx, false);
      j.status = 'done'; j.phase = ''; j.left = 0; j.note = '';
      tick(); this.save(j); this.writeNotes(j, parts); this.emit(j);
      this.log(`Scan done in ${Math.round(j.elapsed / 60000)} min: "${j.world.title}" from ${c.read} of ${j.total} parts.`);
    } catch (err) {
      ac.abort(); tick();
      if (j.removing) return;
      if (j.pauseWanted || err.cancelled) { j.status = 'paused'; j.phase = ''; j.note = 'Paused. Press Resume to carry on where it stopped.'; this.log('Scan paused.'); }
      else { j.status = 'error'; j.phase = ''; j.error = err.message; this.log('Scan stopped: ' + err.message); }
      j.left = null; this.save(j); this.emit(j);
    } finally {
      j._ac = null; this.running = null; this.building = false;
      setTimeout(() => this.kick(), 50);
    }
  }

  // What happens in the story, in order, as up to 10 short lines. Each line is saved
  // as it's made, so a pause here loses nothing either.
  async summarize(j, { ai, stepSec, model, signal, parts }) {
    const list = parts.map((_, i) => j.found[i] || null);
    const events = mergeFindings(list, BIG).events;
    if (events.length <= 10) { j.timeline = events.map(e => e.text); return; }
    const G = 10, size = Math.ceil(events.length / G), groups = [];
    for (let k = 0; k < events.length; k += size) groups.push(events.slice(k, k + size));
    if (!Array.isArray(j.timeline) || j.timelineKey !== `${events.length}/${size}`) { j.timeline = []; j.timelineKey = `${events.length}/${size}`; }
    j.status = 'summarizing';
    for (const [g, chunk] of groups.entries()) {
      if (j.timeline[g]) continue;
      j.phase = `Summing up the story (${g + 1} of ${groups.length})…`; this.emit(j);
      let line = '';
      try { const r = await ai.json(timelinePrompt(chunk, chunk[0].part, chunk.at(-1).part), signal, { timeoutMs: stepSec * 1000, maxTokens: 220, model: model || undefined }); line = s(r?.summary); }
      catch (err) { if (signal.aborted) throw Object.assign(new Error('Scan paused.'), { cancelled: true }); }
      j.timeline[g] = (line || chunk.map(e => e.text).join(' ').slice(0, 260)).slice(0, 400);
      this.save(j);
    }
  }

  async buildAndSave(j, { ai, stepSec, model, numCtx, signal, parts }, draft) {
    j.status = draft && j.status === 'reading' ? 'reading' : 'building';
    if (!draft) { j.phase = 'Building the world…'; this.emit(j); }
    const list = parts.map((_, i) => j.found[i] || null);
    const notes = mergeFindings(list, { ...BIG, events: 24 });
    if (!notes.characters.length) throw new Error('No characters were found in that story yet.');
    const last = j.found[parts.length - 1] ? parts.length - 1 : Math.max(...Object.keys(j.found).filter(k => j.found[k]).map(Number));
    const { md: built, world } = await buildWorld(ai, notes, { name: j.name, start: j.start, timeline: draft ? null : j.timeline, lastText: parts[last], stepSec, model, numCtx, signal, nChars: 14 });
    const c = this.counts(j);
    let md = built;
    if (draft) md = md.replace(/^tagline: .*$/m, `tagline: ${JSON.stringify(`Draft built from ${c.read} of ${j.total} parts. ${world.tagline}`.slice(0, 200))}`);
    fs.mkdirSync(this.store.worldDir, { recursive: true });
    if (!j.worldFile || !fs.existsSync(path.join(this.store.worldDir, j.worldFile))) j.worldFile = this.store.freeName(world.title);
    atomicWrite(path.join(this.store.worldDir, j.worldFile), md);
    j.title = world.title;
    j.world = { id: worldId(j.worldFile), title: world.title, file: j.worldFile, draft: !!draft, read: c.read, start: j.start, chars: world.chars.map(x => x.name), cast: notes.characters.length, places: notes.places.length, at: Date.now() };
    this.save(j); this.emit(j);
    this.log(`Scan: ${draft ? 'draft ' : ''}world "${world.title}" saved to Worlds/${j.worldFile} (${c.read} of ${j.total} parts${j.start === 'end' ? ', starts where the story stops' : ''}).`);
  }

  // A readable notes file in the vault: who and what the scan has found so far.
  writeNotes(j, parts) {
    try {
      const list = parts.map((_, i) => j.found[i] || null), n = mergeFindings(list, BIG), c = this.counts(j);
      const dir = path.join(this.store.root, 'Scans'); fs.mkdirSync(dir, { recursive: true });
      if (!j.notesFile) j.notesFile = `${fname(j.title || n.title || j.name.replace(/\.[a-z]+$/i, '') || 'Story')} (scan).md`;
      const md = `---
type: "storyloom-scan"
parts: ${j.total}
read: ${c.read}
skipped: ${c.skipped}
status: ${JSON.stringify(j.status)}
tags: ["storyloom", "scan"]
---
# ${j.title || n.title || j.name || 'Story'}: story scan

Storyloom ${c.done >= j.total ? 'read' : 'has read'} ${c.read} of ${j.total} parts${c.skipped ? ` (${c.skipped} skipped)` : ''}. This file is rewritten as the scan goes, so edits here aren't kept.${j.world ? ` The world is in Worlds/${j.world.file}.` : ''}
${j.timeline?.length ? `\n## The story in brief\n${j.timeline.map(t => '- ' + t).join('\n')}\n` : ''}
## Characters
${n.characters.map(x => `- **${x.name}** (${x.role}, in ${x.seen} part${x.seen > 1 ? 's' : ''}): ${x.desc}`).join('\n') || '- none yet'}

## Places
${n.places.map(x => `- **${x.name}**: ${x.desc}`).join('\n') || '- none yet'}

## Factions
${n.factions.map(x => `- **${x.name}**: ${x.desc}`).join('\n') || '- none yet'}

## Themes
${n.themes.map(x => '- ' + x).join('\n') || '- none yet'}

## How the world works
${n.rules.map(x => '- ' + x).join('\n') || '- nothing yet'}

## Part by part
${n.events.map(e => `- Part ${e.part}: ${e.text}`).join('\n') || '- nothing yet'}
`;
      atomicWrite(path.join(dir, j.notesFile), md);
    } catch (err) { this.log('Could not write the scan notes: ' + err.message); }
  }
}
