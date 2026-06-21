import type { BacktestResult, PricePoint, StrategyConfig } from "../types";
import { applyTrade, buildResult, type HoldingState } from "./common";
import { sma } from "../backtest/xirr";

// 均线智能定投：价格相对 MA(n) 偏离度决定本期投入倍数。
//   价格 < MA 时低估 → 加投（偏离越大投越多，上限 2x）
//   价格 > MA 时高估 → 减投（偏离越大投越少，下限 0.25x）
// 偏离度 d = (MA - price) / MA，投入倍数 = clamp(1 + d * mult, 0.25, 2)
export function runMa(
  window: PricePoint[],
  config: StrategyConfig,
): BacktestResult {
  const amount = config.amountPerPeriod;
  const maWindow = config.maWindow ?? 12;
  const mult = config.maMultiplier ?? 1.5;

  // 用窗口内价格计算 MA；前 maWindow-1 期无 MA，按 1x 正常投
  const prices = window.map((p) => p.price);
  const maArr = sma(prices, maWindow);

  let state: HoldingState = { sharesHeld: 0, costBasis: 0 };
  const operations = window.map((p, i) => {
    const ma = maArr[i];
    let factor = 1;
    let note = "无MA数据，按基准投";
    if (ma != null) {
      const d = (ma - p.price) / ma; // 正=价格低于均线(低估)
      factor = Math.max(0.25, Math.min(2, 1 + d * mult));
      const pct = (d * 100).toFixed(1);
      note = `MA${maWindow}=${ma.toFixed(0)} 偏离${pct}% ×${factor.toFixed(2)}`;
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
  return buildResult("ma", window, operations);
}
