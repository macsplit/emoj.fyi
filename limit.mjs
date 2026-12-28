// Drawing a PNG is the only expensive thing here, so only new drawings are limited.
const PER_MINUTE = 30, QUEUE = 12;
const buckets = new Map(); // client -> { tokens, at }
let tail = Promise.resolve(), waiting = 0;

export class BusyError extends Error {
  constructor(status) { super(status === 429 ? 'Too many new pictures. Try again in a minute.' : 'Busy drawing. Try again shortly.'); this.status = status; }
}

/** Who is asking. The server only listens on localhost, so this header can only come from the tunnel. */
export function clientOf(req) {
  const ip = String(req.headers['cf-connecting-ip'] ?? req.socket.remoteAddress ?? '');
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; // one IPv6 household is a /64
}

function spend(client, now = Date.now()) {
  const b = buckets.get(client) ?? { tokens: PER_MINUTE, at: now };
  b.tokens = Math.min(PER_MINUTE, b.tokens + ((now - b.at) / 60_000) * PER_MINUTE);
  b.at = now;
  buckets.delete(client);
  buckets.set(client, b);
  if (buckets.size > 5000) buckets.delete(buckets.keys().next().value);
  if (b.tokens < 1) throw new BusyError(429);
  b.tokens -= 1;
}

/** Drop addresses idle for a minute: by then their allowance is full again. PRIVACY.md promises this. */
export function forget(now = Date.now()) {
  for (const [client, { at }] of buckets) if (now - at >= 60_000) buckets.delete(client);
  return buckets.size;
}
setInterval(() => forget(), 30_000).unref();

/** Run one drawing at a time, refusing clients that ask too often and work that would pile up. */
export function limited(client, job) {
  if (waiting >= QUEUE) throw new BusyError(503);
  spend(client);
  waiting += 1;
  const run = tail.then(job).finally(() => { waiting -= 1; });
  tail = run.catch(() => {});
  return run;
}
