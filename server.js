const http = require('node:http');

const PORT = process.env.PORT || 3000;
const STARTED = Date.now();

let notes = [
  { id: 1, text: 'This lives in server memory, not the browser.' },
  { id: 2, text: 'Restart the service and this list resets.' },
];
let nextId = 3;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...cors });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;

  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }

  if (path === '/api/health') {
    return json(res, 200, {
      ok: true,
      service: 'deploylab-api',
      uptimeSeconds: Math.round((Date.now() - STARTED) / 1000),
      node: process.version,
      notes: notes.length,
    });
  }

  if (path === '/api/notes' && req.method === 'GET') return json(res, 200, { notes });

  if (path === '/api/notes' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let text = '';
      try { text = String(JSON.parse(body || '{}').text || '').trim(); } catch {}
      if (!text) return json(res, 400, { error: 'text is required' });
      if (text.length > 200) return json(res, 400, { error: 'text too long' });
      const note = { id: nextId++, text };
      notes.unshift(note);
      json(res, 201, { note });
    });
    return;
  }

  const del = path.match(/^\/api\/notes\/(\d+)$/);
  if (del && req.method === 'DELETE') {
    const id = Number(del[1]);
    const before = notes.length;
    notes = notes.filter((n) => n.id !== id);
    return notes.length === before
      ? json(res, 404, { error: 'Note not found' })
      : json(res, 200, { deleted: id });
  }

  if (path.startsWith('/api/')) return json(res, 404, { error: `No endpoint: ${req.method} ${path}` });

  return json(res, 200, { ok: true, message: 'DeployLab API is running', try: '/api/health' });
});

server.listen(PORT, () => console.log(`DeployLab API running on http://localhost:${PORT}`));
