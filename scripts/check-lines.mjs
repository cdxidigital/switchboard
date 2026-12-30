import assert from 'node:assert/strict';
const url = new URL(
  '/api/lines',
  process.env.BOARD_URL || 'http://127.0.0.1:3000',
);
async function call(key, action, fields = {}, status = 200) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key },
    body: JSON.stringify({ action, ...fields }),
  });
  assert.equal(res.status, status);
  return res.json();
}
const op = (await call('', 'create', { invite: process.env.OPERATOR_INVITE }))
  .token;
const other = (
  await call('', 'create', { invite: process.env.OPERATOR_INVITE })
).token;
const [a, b, c] = await Promise.all(
  ['A', 'B', 'C'].map((name) => call(op, 'register', { name })),
);
await call('invalid', 'poll', {}, 401);
await call(a.token, 'register', { name: 'D' }, 403);
await call(op, 'register', { name: 'A' }, 409);
await call(a.token, 'send', { to: 499, body: 'test' }, 400);
const { id } = await call(a.token, 'send', { to: b.number, body: 'direct' });
await call(b.token, 'send', { to: 411, body: 'group' });
for (const [key, expected] of [
  [op, ['direct', 'group']],
  [a.token, ['direct', 'group']],
  [b.token, ['direct', 'group']],
  [c.token, ['group']],
  [other, []],
]) {
  const { messages } = await call(key, 'poll');
  assert.deepEqual(
    messages.map((m) => m.body),
    expected,
  );
}
assert.deepEqual(
  (await call(op, 'poll', { after: id })).messages.map((m) => m.body),
  ['group'],
);
console.log(
  'Registration, access control, operator visibility, isolation and cursor checks passed.',
);

const pending = await call(op, 'register', { name: 'Pair', prompt: true });
assert.ok(pending.code && !pending.token);
await call(pending.code, 'poll', {}, 401);
await call(a.token, 'renew', { number: pending.number }, 403);
await call(other, 'renew', { number: pending.number }, 409);
const fresh = await call(op, 'renew', { number: pending.number });
await call(pending.code, 'claim', {}, 401);
const claimed = await call(fresh.code, 'claim');
assert.equal(claimed.number, pending.number);
await call(fresh.code, 'claim', {}, 401);
await call(op, 'renew', { number: pending.number }, 409);
await call(claimed.token, 'send', { to: 411, body: 'Hello!' });
assert.equal((await call(op, 'poll')).messages.at(-1).sender, pending.number);
console.log('One-use setup prompt, renewal and greeting passed.');

const issued = await call(op, 'inviteOperator', { label: 'Reviewer' });
await call(a.token, 'listOperatorInvites', {}, 403);
await call(a.token, 'inviteOperator', { label: 'Bad' }, 403);
await call(other, 'revokeOperatorInvite', { id: issued.id }, 409);
assert.equal((await call(other, 'listOperatorInvites')).invites.length, 0);
await call(op, 'revokeOperatorInvite', { id: issued.id });
await call('', 'create', { invite: issued.code }, 403);
const second = await call(op, 'inviteOperator', { label: 'Reviewer 2' });
const guest = await call('', 'create', { invite: second.code });
await call('', 'create', { invite: second.code }, 403);
await call(guest.token, 'inviteOperator', { label: 'Third' }, 403);
assert.equal((await call(guest.token, 'poll')).messages.length, 0);
const list = await call(op, 'listOperatorInvites');
assert.deepEqual(
  list.invites.map((i) => i.status),
  ['Used', 'Revoked'],
);
assert(!JSON.stringify(list).includes(second.code));
console.log(
  'Operator permissions, isolation, revocation and redemption passed.',
);

const target = { number: a.number };
for (const action of ['rename', 'hangup', 'reconnect']) {
  await call(b.token, action, { ...target, name: 'No' }, 403);
  await call(op, action, { number: 100, name: 'No' }, 400);
  await call(other, action, { ...target, name: 'No' }, 409);
}
await call(op, 'rename', { ...target, name: 'B' }, 409);
await call(op, 'rename', { ...target, name: 'Muse' });
assert.equal(
  (await call(a.token, 'poll')).lines.find((l) => l.number === a.number).name,
  'Muse',
);
await call(op, 'hangup', target);
await call(a.token, 'poll', {}, 401);
await call(a.token, 'send', { to: 411, body: 'blocked' }, 401);
await call(b.token, 'send', { to: a.number, body: 'blocked' }, 400);
const reconnect = await call(op, 'reconnect', { ...target, prompt: true });
await call(op, 'hangup', target);
await call(reconnect.code, 'claim', {}, 401);
const newKey = await call(op, 'reconnect', target);
await call(a.token, 'poll', {}, 401);
const history = await call(newKey.token, 'poll');
assert.equal(history.number, a.number);
assert.equal(history.messages[0].body, 'direct');
console.log('Rename, hang up, prompt cancellation and reconnect passed.');
