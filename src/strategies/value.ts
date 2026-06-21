import type { BacktestResult, PricePoint, StrategyConfig } from "../types";
import { applyTrade, buildResult, type HoldingState } from "./common";

// 价值平均法（Value Averaging）：
// 设定目标市值路径 = 期数 × 每期目标增长额。
// 每期操作：买入/卖出使持仓市值匹配目标值。
//   目标市值 > 当前市值 → 买入差额
//   目标市值 < 当前市值 → 卖出超出部分（变现）
// 这样在上涨过快时止盈减仓、下跌时加仓补足，强制市值线性增长。
export function runValue(
  window: PricePoint[],
  config: StrategyConfig,
): BacktestResult {
  const growth = config.valueGrowthRate ?? config.amountPerPeriod;

  let state: HoldingState = { sharesHeld: 0, costBasis: 0 };
  const operations = window.map((p, i) => {
    const targetValue = growth * (i + 1);
    const currentValue = state.sharesHeld * p.price;
    const diff = targetValue - currentValue;
    let action: "buy" | "sell" = "buy";
    let tradeAmount = 0;
    let note: string;

    if (diff >= 0) {
      // 需要买入补足
      action = "buy";
      tradeAmount = diff;
      note = `目标市值${targetValue.toFixed(0)}，补足${diff.toFixed(0)}`;
    } else {
      // 超出目标，卖出变现
      action = "sell";
      tradeAmount = -diff; // 变现金额（正数）
      note = `目标市值${targetValue.toFixed(0)}，止盈${(-diff).toFixed(0)}`;
    }

    const { op, state: next } = applyTrade(
      state,
      p.date,
      p.price,
      action,
      tradeAmount,
      note,
    );
    state = next;
    return op;
  });
  return buildResult("value", window, operations);
}
