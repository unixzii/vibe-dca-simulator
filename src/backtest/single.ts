import type {
  BacktestResult,
  PricePoint,
  StrategyConfig,
  StrategyId,
} from "../types";
import { runStrategy } from "../strategies";

// 单次回测：在给定价格序列上，从起点投满 periods 期
export function singleBacktest(
  prices: PricePoint[],
  startIndex: number,
  periods: number,
  strategyId: StrategyId,
  config: StrategyConfig,
): BacktestResult {
  const window = prices.slice(startIndex, startIndex + periods);
  return runStrategy(strategyId, window, {
    ...config,
    periods,
  });
}

// 对所有启用策略跑单次回测
export function singleBacktestAll(
  prices: PricePoint[],
  startIndex: number,
  periods: number,
  strategyIds: StrategyId[],
  config: StrategyConfig,
): Record<StrategyId, BacktestResult> {
  const result = {} as Record<StrategyId, BacktestResult>;
  for (const id of strategyIds) {
    result[id] = singleBacktest(prices, startIndex, periods, id, config);
  }
  return result;
}
