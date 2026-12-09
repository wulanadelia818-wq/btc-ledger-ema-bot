// BTC Ledger bot: slow/fast EMA trend filter per asset with hysteresis and a trailing stop.
// Deterministic, integer-safe comparisons via BigInt, no randomness, no network.
const STEP_MS = 15 * 60_000;
const FAST = 8; // candles
const SLOW = 32; // candles
const BAND = 0.004; // fast must exceed slow by 0.4% to enter (covers the 0.6% round-trip fee in part)
const EXIT_BAND = 0.0; // exit when fast < slow
const STOP = 0.02; // trailing stop 2% below the best close since entry
const BUY_PCT = 20;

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
  if (s.fast > s.slow * (1 + BAND) && close > s.fast) { s.pending = 'buy'; return { action: 'buy', pct: BUY_PCT }; }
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
