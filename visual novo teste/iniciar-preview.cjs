// Servidor local de comparação; não participa da publicação do site.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const port = 5521;
const root = __dirname;
const pages = new Set(['index.html', 'admin.html', 'admin-list.html', 'lista.html', 'favicon.svg', 'logoteste.png']);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };

http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    return response.end();
  }
  let relative;
  try {
    relative = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname).slice(1) || 'index.html';
  } catch {
    response.writeHead(400);
    return response.end();
  }
  const file = path.resolve(root, relative);
  const publicAsset = /^(css\/[^/]+\.css|js\/(?:[\w-]+\/)*[\w-]+\.js)$/.test(relative);
  if ((!pages.has(relative) && !publicAsset) || !file.startsWith(root + path.sep)) {
    response.writeHead(404);
    return response.end();
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      response.writeHead(404);
      return response.end();
    }
    response.writeHead(200, { 'Content-Type': mime[path.extname(file)], 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : data);
  });
}).on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? 'A porta 5521 já está em uso. Confira se a prévia já está aberta.' : 'Não foi possível iniciar a prévia local.');
  process.exitCode = 1;
}).listen(port, '127.0.0.1', () => {
  console.log(`Novo visual: http://127.0.0.1:${port}/admin.html`);
  console.log('Use Ctrl+C para encerrar. A cópia utiliza o mesmo Supabase do projeto original.');
});
