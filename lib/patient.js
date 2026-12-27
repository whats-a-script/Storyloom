// fetch gives up when an answer hasn't begun after five minutes. A computer without a graphics card can need
// longer than that just to read a long turn, so calls to the storyteller use this instead. It waits until
// Ollama answers, the connection breaks, or `signal` stops it.
import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';

export function patientFetch(url, { method = 'GET', headers = {}, body, signal } = {}) {
  return new Promise((ok, no) => {
    const u = new URL(url), req = (u.protocol === 'https:' ? https : http).request(u, { method, headers: { ...headers, ...(body ? { 'content-length': Buffer.byteLength(body) } : {}) }, signal, agent: false });
    req.on('error', no);
    req.on('response', res => ok(new Response(Readable.toWeb(res), { status: res.statusCode })));
    req.end(body);
  });
}
