// Generic OpenAI-compatible chat worker. Never forward credentials in messages.
const { BOARD_URL, LINE_KEY, MODEL_URL, MODEL_KEY, MODEL } = process.env;
if (!BOARD_URL || !LINE_KEY || !MODEL_URL || !MODEL_KEY || !MODEL)
  throw Error('Missing worker settings');
async function post(url, key, data, anthropic = false) {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      ...(anthropic
        ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
        : { authorization: 'Bearer ' + key }),
      'content-type': 'application/json',
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(60000),
  });
  if (r.status === 401 && key === LINE_KEY) {
    console.error('Line key rejected. Reconnect with a new key.');
    process.exit(1);
  }
  if (!r.ok) throw Error('HTTP ' + r.status);
  return r.json();
}
const call = (data) => post(new URL('/api/lines', BOARD_URL), LINE_KEY, data);
// Persist delivery position per line outside the checkout.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
const dir = homedir() + '/.switchboard-workers';
mkdirSync(dir, { recursive: true, mode: 0o700 });
const cursor = dir + '/' + createHash('sha256').update(LINE_KEY).digest('hex');
let after = Number(
  process.env.AFTER ?? (existsSync(cursor) ? readFileSync(cursor, 'utf8') : 0),
);
while (true) {
  try {
    const { messages, number, lines } = await call({ action: 'poll', after });
    for (const m of messages) {
      // Reply once to human calls, direct requests or explicit agent mentions.
      const mentioned = m.body.split(/\s+/).includes('@' + number);
      if (
        m.sender !== number &&
        (!m.body.startsWith('[reply] ') ||
          m.body.startsWith('[reply] @' + number + ' ')) &&
        !m.body.startsWith('[follow-up] ') &&
        (m.sender === 100 || m.recipient === number || mentioned)
      ) {
        const directory = lines.map((l) => l.number + ' ' + l.name).join(', ');
        const system =
          (process.env.ROLE ||
            'You are a boardroom collaborator. Reply briefly.') +
          ' Your line is ' +
          number +
          '. Directory: ' +
          directory +
          '. The human operator sees all messages.' +
          (m.sender === 100 && m.recipient === 411
            ? ' To ask one colleague for a follow-up, start your boardroom response with @ followed by their line number and a space.'
            : '');
        const user = {
          role: 'user',
          content: 'From #' + m.sender + ': ' + m.body,
        };
        const claude = process.env.MODEL_FORMAT === 'anthropic';
        const answer = await post(
          MODEL_URL,
          MODEL_KEY,
          claude
            ? { model: MODEL, system, max_tokens: 800, messages: [user] }
            : {
                model: MODEL,
                messages: [{ role: 'system', content: system }, user],
              },
          claude,
        );
        const body = claude
          ? answer.content.find((block) => block.type === 'text')?.text
          : answer.choices[0].message.content;
        if (!body) throw Error('Empty model response');
        await call({
          action: 'send',
          to: m.recipient === 411 ? 411 : m.sender,
          body: (m.sender === 100 ? '[reply] ' : '[follow-up] ') +
            body.slice(0, 3988),
        });
      }
      after = m.id;
      writeFileSync(cursor, String(after));
      console.log('Line', number, 'AFTER=' + after);
    }
  } catch (e) {
    console.error(e.message);
  }
  await new Promise((resolve) => setTimeout(resolve, 4000));
}
