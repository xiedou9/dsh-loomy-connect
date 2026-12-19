'use strict';
// Runs inside Loomy's own Electron runtime (ELECTRON_RUN_AS_NODE=1); the native
// addon exposes the official client-mark signer. Reads newline-delimited JSON
// requests on stdin and writes one JSON response per line on stdout.
const path = require('node:path');
let native;
try { native = require(path.join(process.resourcesPath, 'native', 'win32-x64', 'loomy-native.node')); }
catch (error) {
  process.stdout.write(JSON.stringify({ id: 0, ok: false, error: 'native-addon-unavailable' }) + '\n');
  process.exit(1);
}
let buffered = '';
function reply(value) { process.stdout.write(JSON.stringify(value) + '\n'); }
function handle(request) {
  const id = request && request.id;
  try {
    if (request.op === 'sign') {
      const marked = native.hasMark(request.version) === true;
      let sig = '';
      if (marked) sig = native.mark(request.minute, request.method, request.path, request.bodyDigest, request.nonce, request.sessionHash);
      reply({ id, ok: true, marked, sig: typeof sig === 'string' ? sig : '' });
    } else if (request.op === 'exit') {
      reply({ id, ok: true });
      process.exit(0);
    } else reply({ id, ok: false, error: 'unknown-op' });
  } catch (error) { reply({ id, ok: false, error: 'native-error' }); }
}
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffered += chunk;
  for (;;) {
    const end = buffered.indexOf('\n');
    if (end < 0) break;
    const line = buffered.slice(0, end).trim();
    buffered = buffered.slice(end + 1);
    if (line === '') continue;
    try { handle(JSON.parse(line)); } catch { /* ignore malformed line */ }
  }
});
process.stdin.on('end', () => process.exit(0));
