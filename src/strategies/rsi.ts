import type { BacktestResult, PricePoint, StrategyConfig } from "../types";
import { applyTrade, buildResult, type HoldingState } from "./common";
import { rsi } from "../backtest/xirr";

// RSI 逆向定投：根据 RSI 信号动态调整每期投入。
//   RSI < 30（超卖）→ 加倍投（2x），恐慌时逢低多买
//   RSI > 70（超买）→ 减半投（0.5x），狂热时少买
//   30 ≤ RSI ≤ 70 → 正常投（1x）
// RSI 用窗口内价格计算；前 rsiWindow 期无信号按 1x 正常投。
export function runRsi(
  window: PricePoint[],
  config: StrategyConfig,
): BacktestResult {
  const amount = config.amountPerPeriod;
  const rsiWindow = config.rsiWindow ?? 12;

  const prices = window.map((p) => p.price);
  const rsiArr = rsi(prices, rsiWindow);

  let state: HoldingState = { sharesHeld: 0, costBasis: 0 };
  const operations = window.map((p, i) => {
    const r = rsiArr[i];
    let factor = 1;
    let note = "无RSI数据，按基准投";
    if (r != null) {
      if (r < 30) {
        factor = 2;
        note = `RSI=${r.toFixed(0)} 超卖 ×2`;
      } else if (r > 70) {
        factor = 0.5;
        note = `RSI=${r.toFixed(0)} 超买 ×0.5`;
      } else {
        factor = 1;
        note = `RSI=${r.toFixed(0)} 中性 ×1`;
      }
    }
    const investAmount = amount * factor;
    const { op, state: next } = applyTrade(
      state,
      p.date,
      p.price,
      "buy",
      investAmount,
      note,
    );
    state = next;
    return op;
  });
  return buildResult("rsi", window, operations);
}
