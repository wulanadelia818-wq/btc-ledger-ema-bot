# Strategy

Trend following on ETH, SOL and RAY quoted in BTC. Per asset it keeps a fast (8 candle) and a slow (32 candle) EMA of closes.
It buys 20% of holdings when the fast EMA is more than 0.4% above the slow one and the close is above the fast EMA, so the
signal must beat the 0.3% fee on each side. It sells the whole position when the fast EMA drops below the slow one or the close
falls 2% under the best close since entry. Otherwise it holds, which keeps drawdown shallow. At most three positions of 20%
each are open, so at least 40% of holdings stay in BTC. No randomness, so both runs match.
