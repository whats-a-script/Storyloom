// Save to Notion (optional). Nothing here runs, and nothing is sent, until the player connects
// their own Notion account and presses Save to Notion. The key is a personal access token they make
// in Notion, which a free Notion plan allows. It's kept in config.json on this computer.
//
// A story is written as one page, or several for a long story, because Notion limits how much one
// request and one page can hold. Saving again updates the same pages.
import { withHero } from './facts.js';
import { sleep } from './util.js';

const VERSION = '2026-03-11';              // Notion's API version. Text is sent as its Markdown "v2".
const MAX_BLOCKS = 800, MAX_BYTES = 300000;   // per page, under Notion's 1,000 blocks and 500 KB a request
const KEPT = 'Your story is still saved on this computer.';

export const TOKEN_PAGE = 'https://www.notion.so/developers/tokens';

/* ---------- the story as Notion pages ---------- */

// Notion reads "<" as the start of a tag, and needs a blank line between paragraphs.
const safe = t => String(t ?? '').replace(/</g, '\\<');
const line = t => safe(t).replace(/\s+/g, ' ').trim();
const paras = t => safe(t).split(/\n+/).map(x => x.trim()).filter(Boolean);
const quote = t => `<quote>${line(t)}</quote>`;

// Returns [{ title, markdown }], one entry for each Notion page.
export function storyPages(g, turns, { secret = false } = {}) {
  g = withHero(g); const s = g.st, title = `${g.world.title} - ${g.char.name}`;
  const objective = s.hideObj && !s.ended ? '(secret)' : s.objective;
  const intro = [`*Saved from Storyloom, turns ${turns[0]?.n ?? 0} to ${turns.at(-1)?.n ?? 0}.*`,
    '## Background', ...paras(g.world.background),
    '## Character', `**${line(g.char.name)}.** ${line(g.char.desc)}`,
    `Skills: ${line(Object.entries(g.char.skills).map(([k, v]) => `${k} ${v}`).join(', '))}`,
    ...(objective ? [`Objective: ${line(objective)}`] : [])];
  const pages = [[]]; let bytes = 0;
  const add = blocks => {
    const size = Buffer.byteLength(blocks.join('\n\n')) + 2, cur = pages.at(-1);
    if (cur.length && (cur.length + blocks.length > MAX_BLOCKS || bytes + size > MAX_BYTES)) { pages.push([...blocks]); bytes = size; }
    else { cur.push(...blocks); bytes += size; }
  };
  // A turn stays whole unless it's too big for a page by itself.
  const addTurn = blocks => { if (blocks.length > MAX_BLOCKS || Buffer.byteLength(blocks.join('\n\n')) > MAX_BYTES) for (const b of blocks) add([b]); else add(blocks); };
  add(intro);
  for (const t of turns) addTurn([`## Turn ${t.n}`,
    ...(t.direct ? [quote(`Direction${t.keep ? ' (standing)' : ''}: ${t.direct}`)] : []),
    ...(t.action ? [`*${line(t.action.replace(/\*/g, ''))}*`] : []),
    ...paras(t.text),
    ...(secret && t.secret ? [quote(`Secret info: ${t.secret}`)] : [])]);
  return pages.map((b, i) => ({ title: i ? `${title} (part ${i + 1})` : title, markdown: b.join('\n\n') }));
}

/* ---------- Notion ---------- */
export function createNotion({ token, api = 'https://api.notion.com', wait = sleep }) {
  async function call(method, path, body) {
    for (let tries = 0; ; tries++) {
      let r;
      try {
        r = await fetch(`${api}/v1${path}`, { method, headers: { authorization: `Bearer ${token}`, 'notion-version': VERSION, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(90000) });
      } catch (err) {
        if (err.name === 'TimeoutError') throw new Error(`Notion took too long to answer. Look in Notion before you try again, because the page may be there already. ${KEPT}`);
        throw new Error(`Storyloom couldn't reach Notion. Check your internet connection and try again. ${KEPT}`);
      }
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      if ((r.status === 429 || r.status === 529) && tries < 3) {
        const secs = Number(r.headers.get('retry-after')) || 2 ** tries;
        if (secs <= 60) { await wait(secs * 1000); continue; }
      }
      throw Object.assign(new Error(explain(r.status, j)), { status: r.status });
    }
  }

  // Who the key belongs to. Also how a new key is checked.
  const me = async () => { const j = await call('GET', '/users/me'); return { workspace: String(j.bot?.workspace_name || '') }; };

  // Is a page Storyloom made earlier still there, and not in Notion's trash?
  async function there(id) {
    try { const p = await call('GET', `/pages/${encodeURIComponent(id)}`); return !(p.in_trash || p.archived); }
    catch (err) { if (err.status === 404) return false; throw err; }
  }

  // Write the pages. known: the pages from the last save ([{ id, url }]), or [] to make new ones.
  // onPages is called after each page, so a save that stops halfway still knows what it made.
  async function save(pages, known = [], onPages = () => {}) {
    const done = known.slice();
    for (const [i, p] of pages.entries()) {
      if (done[i] && await there(done[i].id)) {
        await call('PATCH', `/pages/${encodeURIComponent(done[i].id)}/markdown`, { type: 'replace_content', replace_content: { new_str: p.markdown }, markdown_version: 'v2' });
      } else {
        const made = await call('POST', '/pages', { parent: { workspace: true }, properties: { title: { title: [{ text: { content: p.title.slice(0, 2000) } }] } }, markdown: p.markdown, markdown_version: 'v2' });
        done[i] = { id: made.id, url: made.url };
      }
      onPages(done);
    }
    // The story got shorter (undo, or a restart): put the extra pages in Notion's trash.
    while (done.length > pages.length) {
      const extra = done.at(-1);
      if (await there(extra.id)) await call('PATCH', `/pages/${encodeURIComponent(extra.id)}`, { in_trash: true });
      done.pop(); onPages(done);
    }
    return done;
  }

  return { me, save };
}

function explain(status, j) {
  const why = String(j?.message || '').slice(0, 300);
  if (status === 401) return `Notion didn't accept the key. It may have expired or been removed. Disconnect, then connect again with a new one. ${KEPT}`;
  if (status === 403) return `Notion didn't allow that${why ? `: ${why}` : '.'} Check that the key has the Notion API capability. ${KEPT}`;
  if (status === 429 || status === 529) return `Notion is busy right now. Try again in a few minutes. ${KEPT}`;
  if (status >= 500) return `Notion had a problem (${status}). Look in Notion before you try again, because the page may be there already. ${KEPT}`;
  return `Notion couldn't save the story${why ? `: ${why}` : ` (${status}).`} ${KEPT}`;
}
