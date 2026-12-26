// Answers like Ollama, so the installers can be tested without downloading a real model.
import http from 'node:http';
const have = new Set();
http.createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c;
  const j = body ? JSON.parse(body) : {}, send = o => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(o)); };
  const list = () => [...have].map(n => ({ name: n + ':latest', model: n + ':latest', size: 100, size_vram: 100 }));
  if (q.url === '/api/pull') { have.add(j.model); return r.end('{"status":"pulling","total":10,"completed":5}\n{"status":"success"}\n'); }
  if (q.url === '/api/generate') return send({ response: 'OK', done: true });
  if (q.url === '/api/tags' || q.url === '/api/ps') return send({ models: list() });
  send({});
}).listen(11434, '127.0.0.1');
