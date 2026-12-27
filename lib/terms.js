// The disclaimer and liability waiver players agree to before they can play. The text is in TERMS.md, next to server.js.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// id changes when the words change, and not when only line breaks or spaces do, so players are asked again only then.
export function readTerms(root) {
  let text; try { text = fs.readFileSync(path.join(root, 'TERMS.md'), 'utf8').replace(/\r\n/g, '\n').trim(); } catch { return null; }
  const short = text.match(/^## Short notice\n+([^\n]+)/m)?.[1] || '', full = text.split(/^## Full [^\n]*\n/m)[1]?.trim() || '';
  if (!short || !full) return null;
  return { id: crypto.createHash('sha256').update(text.replace(/\s+/g, ' ')).digest('hex').slice(0, 16), short, full };
}
