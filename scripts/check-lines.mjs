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
const op = (await call('', 'create', {invite:process.env.OPERATOR_INVITE})).token;
const other = (await call('', 'create', {invite:process.env.OPERATOR_INVITE})).token;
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
