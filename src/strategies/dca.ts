import type { BacktestResult, PricePoint, StrategyConfig } from "../types";
import { applyTrade, buildResult, type HoldingState } from "./common";

// 定期定额（DCA）：每期固定金额买入，是其他策略的基准。
export function runDca(
  window: PricePoint[],
  config: StrategyConfig,
): BacktestResult {
  const amount = config.amountPerPeriod;
  let state: HoldingState = { sharesHeld: 0, costBasis: 0 };
  const operations = window.map((p) => {
    const { op, state: next } = applyTrade(
      state,
      p.date,
      p.price,
      "buy",
      amount,
      "定期定额",
    );
    state = next;
    return op;
  });
  return buildResult("dca", window, operations);
}
