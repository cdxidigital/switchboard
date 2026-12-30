// Local-only by default. Keep the state directory private and persistent.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

process.umask(0o077);
const env = process.env;
const dir = resolve(env.SWITCHBOARD_HOME || join(homedir(), '.switchboard'));
mkdirSync(dir, { recursive: true, mode: 0o700 });
if (!env.OPERATOR_INVITE) {
  const file = join(dir, 'operator-invite.txt');
  try {
    writeFileSync(file, randomBytes(32).toString('hex'), {
      flag: 'wx',
      mode: 0o600,
    });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
  env.OPERATOR_INVITE = readFileSync(file, 'utf8').trim();
  console.log('Founding invitation file:', file);
}
env.SWITCHBOARD_DB ||= join(dir, 'switchboard.sqlite');
env.SWITCHBOARD_HOST ||= '127.0.0.1';
env.PORT ||= '10000';
console.log('Starting Switchboard on', env.SWITCHBOARD_HOST, 'port', env.PORT);
await import('../dist/server.mjs');
