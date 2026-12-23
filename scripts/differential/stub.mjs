// Preloaded into the TypeScript reference CLI by record.mjs: scripted `fetch`,
// zero-delay timers, optional TTY, and a request log written on exit.
import fs from 'node:fs';

const spec = JSON.parse(fs.readFileSync(process.env.DIFF_SPEC, 'utf8'));
const log = [];
let next = 0;

const RANDOM_HEADERS = new Set(['x-client-uuid', 'x-twitter-client-deviceid', 'x-client-transaction-id']);

function describeHeaders(headers) {
  const out = {};
  for (const [key, value] of Object.entries(headers ?? {})) {
    const lower = key.toLowerCase();
    if (!RANDOM_HEADERS.has(lower)) {
      out[lower] = String(value);
    }
  }
  return out;
}

async function describeBody(body) {
  if (body === undefined || body === null) {
    return { body: '' };
  }
  if (typeof body === 'string' || body instanceof URLSearchParams) {
    return { body: body.toString() };
  }
  if (body instanceof FormData) {
    const parts = [];
    for (const [name, value] of body.entries()) {
      if (typeof value === 'string') {
        parts.push({ name, value });
      } else {
        parts.push({
          name,
          filename: value.name === 'blob' ? 'media' : value.name,
          type: value.type,
          value: Buffer.from(await value.arrayBuffer()).toString('utf8'),
        });
      }
    }
    return { body: '', parts };
  }
  return { body: String(body) };
}

globalThis.fetch = async (input, init = {}) => {
  const reply = spec.replies[next];
  next += 1;
  const entry = {
    method: (init.method ?? 'GET').toUpperCase(),
    url: String(input),
    headers: describeHeaders(init.headers),
  };
  log.push(entry);
  Object.assign(entry, await describeBody(init.body));
  // `fetch` derives these content types itself; record them as sent on the wire.
  if (init.body instanceof URLSearchParams) {
    entry.headers['content-type'] ??= 'application/x-www-form-urlencoded;charset=UTF-8';
  } else if (init.body instanceof FormData) {
    entry.headers['content-type'] ??= 'multipart/form-data';
  }
  if (!reply) {
    throw new Error('fake transport: no scripted reply');
  }
  if (reply.error !== undefined) {
    throw new Error(reply.error);
  }
  return new Response(reply.body ?? '', { status: reply.status ?? 200, headers: reply.headers ?? {} });
};

const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, _ms, ...args) => realSetTimeout(fn, 0, ...args);

if (spec.tty) {
  Object.defineProperty(process.stdout, 'isTTY', { value: true });
}

// Ordered record of both streams, merging consecutive writes to the same one.
const transcript = [];
for (const [name, stream] of [['out', process.stdout], ['err', process.stderr]]) {
  const write = stream.write.bind(stream);
  stream.write = (chunk, ...rest) => {
    const last = transcript.at(-1);
    if (last?.stream === name) {
      last.text += String(chunk);
    } else {
      transcript.push({ stream: name, text: String(chunk) });
    }
    return write(chunk, ...rest);
  };
}

process.on('exit', () => {
  fs.writeFileSync(process.env.DIFF_LOG, JSON.stringify({ requests: log, transcript }));
});
