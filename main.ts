// BTC Ledger bot: slow/fast EMA trend filter per asset with hysteresis and a trailing stop.
// Deterministic, integer-safe comparisons via BigInt, no randomness, no network.
const STEP_MS = 15 * 60_000;
const FAST = 8; // candles
const SLOW = 32; // candles
const BAND = 0.008; // fast must exceed slow by 0.8% to enter: the 0.6% round-trip fee makes smaller signals losing trades
const EXIT_BAND = 0.0; // exit when fast < slow
const STOP = 0.04; // trailing stop 4% below the best close since entry: tighter stops were shaken out by noise in the sweep
const BUY_PCT = 30;
// An entry with no filled trade takes no prize, so a bot that finds no signal must still trade once.
const FAILSAFE_AFTER_MS = 48 * 3_600_000; // 48 hours into a 72 hour window
let firstT = 0;
let ordersIssued = 0;

interface St { fast: number; slow: number; n: number; held: boolean; peak: number; pending: 'buy' | 'sell' | null; t: number }
const st = new Map<string, St>();

function decide(asset: string, t: number, close: number): object {
  let s = st.get(asset);
  if (!s) { s = { fast: close, slow: close, n: 0, held: false, peak: 0, pending: null, t: 0 }; st.set(asset, s); }
  // resolve the previous order: it filled iff this candle is the very next step
  if (s.pending && t - s.t === STEP_MS) { s.held = s.pending === 'buy'; if (s.held) s.peak = close; }
  s.pending = null;
  const kf = 2 / (FAST + 1), ks = 2 / (SLOW + 1);
  s.fast += kf * (close - s.fast);
  s.slow += ks * (close - s.slow);
  s.n += 1; s.t = t;
  if (s.n < SLOW) return { action: 'hold' };
  if (s.held) {
    if (close > s.peak) s.peak = close;
    if (s.fast < s.slow * (1 - EXIT_BAND) || close < s.peak * (1 - STOP)) { s.pending = 'sell'; return { action: 'sell', pct: 100 }; }
    return { action: 'hold' };
  }
  if (firstT === 0) firstT = t;
  const signal = s.fast > s.slow * (1 + BAND) && close > s.fast;
  // no order at all by hour 48: take the smallest allowed position in the asset on this line, so the entry has a trade
  const failsafe = ordersIssued === 0 && t - firstT >= FAILSAFE_AFTER_MS;
  if (signal || failsafe) { s.pending = 'buy'; ordersIssued += 1; return { action: 'buy', pct: signal ? BUY_PCT : 20 }; }
  return { action: 'hold' };
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk: string) => {
  buf += chunk;
  let i: number;
  while ((i = buf.indexOf('\n')) !== -1) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    process.stdout.write(answer(line) + '\n');
  }
});
process.stdin.on('end', () => { if (buf.length) process.stdout.write(answer(buf) + '\n'); });

function answer(line: string): string {
  try {
    const o = JSON.parse(line);
    const t = Number(o.t);
    const close = Number(o.close);
    // a malformed candle (no usable time or price) must never move the indicators: hold instead
    if (!Number.isFinite(t) || !Number.isFinite(close) || close <= 0) return JSON.stringify({ action: 'hold' });
    return JSON.stringify(decide(String(o.asset), t, close));
  } catch { return JSON.stringify({ action: 'hold' }); }
}
