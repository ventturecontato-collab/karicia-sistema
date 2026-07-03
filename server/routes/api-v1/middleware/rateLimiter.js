export default function apiRateLimit() {
  const hits = new Map();
  const WINDOW_MS = 60_000;

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (now - entry.start > WINDOW_MS) hits.delete(key);
    }
  }, 5 * 60_000).unref();

  return (req, res, next) => {
    const keyId = req.apiKey?.id;
    if (!keyId) return next();

    const max = req.apiKey.rate_limit || 60;
    const now = Date.now();

    let entry = hits.get(keyId);
    if (!entry || now - entry.start > WINDOW_MS) {
      entry = { start: now, count: 0 };
      hits.set(keyId, entry);
    }
    entry.count++;

    res.set("X-RateLimit-Limit", String(max));
    res.set("X-RateLimit-Remaining", String(Math.max(0, max - entry.count)));
    res.set("X-RateLimit-Reset", String(Math.ceil((entry.start + WINDOW_MS) / 1000)));

    if (entry.count > max) {
      return res.status(429).json({
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests, please try again later",
          retryAfter: Math.ceil((entry.start + WINDOW_MS - now) / 1000),
        },
      });
    }
    next();
  };
}
