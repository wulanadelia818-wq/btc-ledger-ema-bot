# Strategy

Selective trend following on ETH, SOL and RAY quoted in BTC, built around one fact: a round trip costs 0.6% in fees, and these three assets move little against BTC over a few days. Small signals lose money to fees, so the bot trades rarely and holds BTC otherwise.

Per asset it keeps a fast (8 candle) and a slow (32 candle) EMA of closes.

- Entry: buy 30% of holdings when the fast EMA is more than 0.8% above the slow one and the close is above the fast EMA.
- Exit: sell the whole position when the fast EMA falls below the slow one, or the close drops 4% under the best close since entry.
- Failsafe: an entry with no filled trade takes no prize, so if no order has been placed by hour 48 of the window the bot buys 20% of holdings on the current line. The usual exits then manage it.

At most three positions of 30% are open, so at least 10% of holdings stay in BTC, and in practice most of the time most of it does. No randomness, so both runs match.

## How the numbers were chosen

A grid of 216 parameter sets was replayed on the practice window and on two overlapping halves of it (steps 0 to 192 and 96 to 288), with fills and fees as in the rules. Three effects held in every cut: a 4% stop beat 3% and 2%, a 30% size beat 20%, and fewer trades beat more. The chosen set sits on a plateau, with neighbours scoring close to it, not on a single peak. A mean-reversion variant was also tried and had no edge. The practice window is three days, so the practice score (about 1.038 BTC kept) is an in-sample figure and not a forecast.
