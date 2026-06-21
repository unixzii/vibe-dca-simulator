import type {
  BacktestResult,
  PricePoint,
  RollingResult,
  StrategyConfig,
  StrategyId,
} from "../types";
import { median } from "./xirr";
import { runStrategy } from "../strategies";

// 滚动回测：固定投资时长（periods 期），起点在 prices 范围内逐月滑动。
// 对每个起点跑一次策略，得到收益率序列 → max/min/中位数。
// 保留每个起点的完整 BacktestResult，供 UI 在 Tab 里按起点查看操作明细。
export function rollingBacktest(
  prices: PricePoint[],
  periods: number,
  strategyId: StrategyId,
  config: StrategyConfig,
): RollingResult {
  // 合法起点数 = 总长度 - 投资期数 + 1（确保每个窗口都满 periods 期）
  const maxStart = prices.length - periods;
  const results: BacktestResult[] = [];
  const startDates: string[] = [];

  for (let start = 0; start <= maxStart; start++) {
    const window = prices.slice(start, start + periods);
    const result = runStrategy(strategyId, window, {
      ...config,
      periods,
    });
    results.push(result);
    startDates.push(window[0].date);
  }

  const totalReturnPcts = results.map((r) => r.totalReturnPct);
  const xirrs = results.map((r) => r.xirr);

  // 找 max/min（按总收益率）
  let maxIndex = 0;
  let minIndex = 0;
  for (let i = 1; i < totalReturnPcts.length; i++) {
    if (totalReturnPcts[i] > totalReturnPcts[maxIndex]) maxIndex = i;
    if (totalReturnPcts[i] < totalReturnPcts[minIndex]) minIndex = i;
  }

  const validReturns = totalReturnPcts.filter((v) => isFinite(v));

  return {
    strategyId,
    startDates,
    results,
    totalReturnPcts,
    xirrs,
    maxReturn: totalReturnPcts[maxIndex] ?? 0,
    minReturn: totalReturnPcts[minIndex] ?? 0,
    medianReturn: median(validReturns),
    maxIndex,
    minIndex,
  };
}

// 对所有启用策略跑滚动回测
export function rollingBacktestAll(
  prices: PricePoint[],
  periods: number,
  strategyIds: StrategyId[],
  config: StrategyConfig,
): Record<StrategyId, RollingResult> {
  const result = {} as Record<StrategyId, RollingResult>;
  for (const id of strategyIds) {
    result[id] = rollingBacktest(prices, periods, id, config);
  }
  return result;
}
