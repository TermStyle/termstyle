/* Child-process fixture for tests/unit/process-handlers.test.ts. */
const mode = process.argv[2];
if (process.argv[3] === 'tty') {
  Object.defineProperty(process.stdout, 'isTTY', { value: true, configurable: true });
}
 
// eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded through tsx/cjs in a child process
const { progressBar, spinner } = require('../../src/index');

const bar = progressBar({ stream: { write: () => true, writable: true } });

switch (mode) {
  case 'uncaught':
    setTimeout(() => {
      throw new Error('boom');
    }, 10);
    setTimeout(() => {
      console.log('STILL RUNNING');
      process.exit(0);
    }, 300);
    break;
  case 'rejection':
    void Promise.reject(new Error('rejected'));
    setTimeout(() => {
      console.log('STILL RUNNING');
      process.exit(0);
    }, 300);
    break;
  case 'sigint':
    spinner('working');
    setInterval(() => undefined, 1000);
    setTimeout(() => process.kill(process.pid, 'SIGINT'), 50);
    setTimeout(() => {
      console.log('STILL RUNNING');
      process.exit(0);
    }, 500);
    break;
  case 'sigint-handled':
    process.on('SIGINT', () => {
      console.log('USER HANDLER');
      process.exit(0);
    });
    spinner('working');
    setInterval(() => undefined, 1000);
    setTimeout(() => process.kill(process.pid, 'SIGINT'), 50);
    break;
  case 'forgotten-spinner':
    bar.dispose();
    spinner('never stopped');
    break;
}
