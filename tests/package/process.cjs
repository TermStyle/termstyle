// The installed build must not change how the host process ends.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const run = code =>
  spawnSync(process.execPath, ['-e', code], { encoding: 'utf8', timeout: 10000, cwd: __dirname });
const setup =
  "const t = require('@oxog/termstyle').default; t.progressBar({ stream: { write() { return true; }, writable: true } });";

let r = run(
  `${setup} setTimeout(() => { throw new Error('boom'); }, 10); setTimeout(() => console.log('STILL RUNNING'), 300);`
);
assert.equal(r.status, 1, 'uncaught exception must crash the process');
assert.ok(!r.stdout.includes('STILL RUNNING'));

r = run(
  `${setup} Promise.reject(new Error('rejected')); setTimeout(() => console.log('STILL RUNNING'), 300);`
);
assert.equal(r.status, 1, 'unhandled rejection must crash the process');

r = run(
  `${setup} t.spinner('x'); setInterval(() => {}, 1000); setTimeout(() => process.kill(process.pid, 'SIGINT'), 50); setTimeout(() => { console.log('STILL RUNNING'); process.exit(0); }, 500);`
);
assert.equal(r.signal, 'SIGINT', 'SIGINT must still terminate the process');

r = run(`${setup} t.spinner('forgotten');`);
assert.equal(r.status, 0, 'a forgotten spinner must not keep the process alive');
assert.equal(r.error, undefined);

console.log('process behaviour ok');
