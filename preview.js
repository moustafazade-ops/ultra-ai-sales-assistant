const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const port = Number(process.env.PORT || 4786);
const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/assistant.js': ['assistant.js', 'text/javascript'],
  '/app.js': ['app.js', 'text/javascript']
};

http.createServer((req, res) => {
  const file = Object.hasOwn(files, req.url) && files[req.url];
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': file[1] + '; charset=utf-8',
    'Content-Security-Policy': "default-src 'self'; connect-src 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store'
  });
  res.end(fs.readFileSync(path.join(__dirname, 'demo', file[0])));
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
