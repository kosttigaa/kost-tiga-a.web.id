const http = require('http');

http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST' || !/^\/bot[^/]+\/sendMessage$/.test(req.url)) {
    res.writeHead(501);
    return res.end(JSON.stringify({ ok: false }));
  }
  const { chat_id, text } = req.body || {};
  if (!chat_id || typeof text !== 'string' || !text) {
    res.writeHead(400);
    return res.end(JSON.stringify({ ok: false, error_code: 400 }));
  }
  res.writeHead(200);
  return res.end(JSON.stringify({ ok: true, result: { message_id: 1, chat: { id: Number(chat_id), type: 'private' }, date: 0 } }));
}).listen(process.env.PORT);
