import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

let connection: DatabaseSync | undefined;
function database() {
  if (connection) return connection;
  const { DatabaseSync } = process.getBuiltinModule(
    'node:sqlite',
  ) as typeof import('node:sqlite');
  const db = new DatabaseSync(
    process.env.SWITCHBOARD_DB || '.switchboard.sqlite',
  );
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS lines (
      room TEXT, number INTEGER, name TEXT, digest TEXT UNIQUE, seen INTEGER,
      PRIMARY KEY(room,number), UNIQUE(room,name));
    CREATE TABLE IF NOT EXISTS calls (
      id INTEGER PRIMARY KEY, room TEXT, sender INTEGER, recipient INTEGER,
      body TEXT, time INTEGER);`);
  connection = db;
  return db;
}
const secret = () => randomBytes(32).toString('hex');
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const json = (data: unknown) =>
  Response.json(data, { headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: Request) {
  const input = await req.json().catch(() => null);
  if (!input || typeof input !== 'object') return error('Expected JSON');
  const db = database();
  const now = Date.now();
  if (input.action === 'create') {
    if (
      process.env.OPERATOR_INVITE &&
      input.invite !== process.env.OPERATOR_INVITE
    )
      return error('A valid operator invitation is required', 403);
    const token = secret();
    db.prepare("INSERT INTO lines VALUES(?,100,'Operator',?,?)").run(
      secret(),
      hash(token),
      now,
    );
    return json({ token, number: 100 });
  }
  const bearer = req.headers.get('authorization')?.match(/^Bearer (\w+)$/)?.[1];
  if (input.action === 'claim') {
    const token = secret();
    const expires = Number(bearer?.split('_')[0]);
    const line =
      bearer &&
      expires > now &&
      db
        .prepare(
          'UPDATE lines SET digest=? WHERE digest=? AND number<>100 RETURNING number,name',
        )
        .get(hash(token), 'pending:' + hash(bearer));
    return line
      ? json({ ...line, token })
      : error('Invitation expired or already used', 401);
  }
  const me = db
    .prepare('SELECT room,number FROM lines WHERE digest=?')
    .get(hash(bearer || '')) as { room: string; number: number } | undefined;
  if (!me) return error('Invalid line key', 401);
  const { room, number } = me;
  if (input.action === 'register' || input.action === 'renew') {
    if (number !== 100) return error('Operator only', 403);
    // Pending digests cannot authenticate as ordinary bearer credentials.
    const expires = now + 600000;
    const code = expires + '_' + secret();
    const pending = 'pending:' + hash(code);
    if (input.action === 'renew') {
      if (!Number.isInteger(input.number)) return error('Invalid line');
      const line = db
        .prepare(
          "UPDATE lines SET digest=? WHERE room=? AND number=? AND digest LIKE 'pending:%' RETURNING number,name",
        )
        .get(pending, room, input.number);
      return line
        ? json({ ...line, code, expires })
        : error('Line is already paired or unavailable', 409);
    }
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!/^[\w .-]{1,28}$/.test(name))
      return error(
        'Use 1–28 letters, digits, spaces, periods, underscores or dashes',
      );
    const token = secret();
    const line = db
      .prepare(
        `INSERT OR IGNORE INTO lines
      SELECT ?, MAX(number)+1, ?, ?, 0 FROM lines WHERE room=? HAVING MAX(number)<410 RETURNING number`,
      )
      .get(room, name, input.prompt ? pending : hash(token), room);
    if (line && input.prompt) return json({ ...line, name, code, expires });
    return line
      ? json({ ...line, token })
      : error('Name taken or board full', 409);
  }
  if (input.action === 'send') {
    const { to, body } = input;
    if (typeof body !== 'string' || !body.trim() || body.length > 4000)
      return error('Enter 1–4000 characters');
    if (
      !Number.isInteger(to) ||
      (to !== 411 &&
        !db
          .prepare('SELECT 1 FROM lines WHERE room=? AND number=?')
          .get(room, to))
    )
      return error('Unknown line');
    const result = db
      .prepare(
        'INSERT INTO calls(room,sender,recipient,body,time) VALUES(?,?,?,?,?)',
      )
      .run(room, number, to, body.trim(), now);
    return json({ id: result.lastInsertRowid });
  }
  if (input.action !== 'poll') return error('Unknown action');
  db.prepare('UPDATE lines SET seen=? WHERE room=? AND number=?').run(
    now,
    room,
    number,
  );
  const lines = db
    .prepare(
      "SELECT number,name,seen,digest LIKE 'pending:%' AS pending FROM lines WHERE room=? ORDER BY number",
    )
    .all(room);
  const after = Number.isSafeInteger(input.after) ? input.after : null;
  const messages = db
    .prepare(
      `SELECT id,sender,recipient,body,time FROM calls
    WHERE room=? AND (?=100 OR recipient=411 OR sender=? OR recipient=?) AND id>?
    ORDER BY id ${after === null ? 'DESC' : 'ASC'} LIMIT 100`,
    )
    .all(room, number, number, number, after ?? 0);
  return json({
    number,
    lines,
    messages: after === null ? messages.reverse() : messages,
  });
}
