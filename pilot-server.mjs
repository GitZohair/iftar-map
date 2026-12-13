import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyAction, initialState } from './pilot-model.mjs';
import { getTrip } from './pilot-routes.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const dataFile = resolve(process.env.IFTAR_STATE_FILE || resolve(root, '.iftar-demo', 'state.json'));
const port = Number(process.env.IFTAR_PORT || 5178);
const host = process.env.IFTAR_HOST || '127.0.0.1';
const assets = new Map([
  ['/', 'index.html'], ['/index.html', 'index.html'],
  ['/pilot.css', 'pilot.css'], ['/style.css', 'style.css'], ['/app.js', 'app.js'], ['/i18n.js', 'i18n.js'],
  ['/pilot.mjs', 'pilot.mjs'], ['/pilot-model.mjs', 'pilot-model.mjs'], ['/pilot-routes.mjs', 'pilot-routes.mjs'],
]);
const contentTypes = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript' };

function loadState() {
  try { return JSON.parse(readFileSync(dataFile, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return initialState();
    throw error;
  }
}

let state = loadState();

function saveState(next) {
  mkdirSync(dirname(dataFile), { recursive: true });
  const temporary = `${dataFile}.tmp`;
  writeFileSync(temporary, JSON.stringify(next));
  renameSync(temporary, dataFile);
  state = next;
}

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(value));
}

async function readAction(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 2048) throw new Error('This update is too large.');
  }
  try { return JSON.parse(body); }
  catch { throw new Error('The update was not valid JSON.'); }
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (path === '/api/state' && request.method === 'GET') {
    json(response, 200, { state });
    return;
  }
  if (path === '/api/state' && request.method === 'POST') {
    const origin = request.headers.origin;
    if (origin && origin !== `http://${request.headers.host}` && origin !== `https://${request.headers.host}`) {
      json(response, 403, { error: 'Use the demo page to update this board.' });
      return;
    }
    try {
      if (!request.headers['content-type']?.startsWith('application/json')) throw new Error('Send a JSON update.');
      const action = await readAction(request);
      if (action?.revision !== state.revision) {
        json(response, 409, { error: 'The board changed. Review the latest counts and try again.', state });
        return;
      }
      saveState(applyAction(state, action, getTrip));
      json(response, 200, { state });
    } catch (error) {
      const message = error.code ? 'The demo could not save its state. Check access to the storage folder.' : error.message;
      json(response, error.code ? 500 : 400, { error: message, state });
    }
    return;
  }
  if (!['GET', 'HEAD'].includes(request.method) || !assets.has(path)) {
    response.writeHead(404).end('Not found');
    return;
  }
  const asset = assets.get(path);
  try {
    const file = readFileSync(resolve(root, asset));
    const content = asset === 'index.html' ? file.toString('utf8').replace('</head>', '<meta name="iftar-storage" content="shared"></head>') : file;
    response.writeHead(200, { 'Content-Type': `${contentTypes[asset.split('.').at(-1)]}; charset=utf-8`, 'Cache-Control': 'no-cache' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(500).end('Demo asset unavailable.');
  }
});

server.listen(port, host, () => {
  const url = `http://${host}:${server.address().port}/#pilot`;
  console.log(`Iftar Map demo: ${url}`);
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
      detached: true, stdio: 'ignore', windowsHide: true,
    });
    browser.on('error', () => console.log('Open the URL above in your browser.'));
    browser.unref();
  }
});
