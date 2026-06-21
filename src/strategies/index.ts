import type {
  BacktestResult,
  PricePoint,
  StrategyConfig,
  StrategyId,
} from "../types";
import type { Strategy } from "./common";
import { runDca } from "./dca";
import { runMa } from "./ma";
import { runValue } from "./value";
import { runRsi } from "./rsi";

export const STRATEGIES: Record<StrategyId, Strategy> = {
  dca: {
    id: "dca",
    name: "定期定额",
    description: "每期固定金额买入，作为基准对照",
    run: runDca,
  },
  ma: {
    id: "ma",
    name: "均线智能定投",
    description: "价格低于均线加投、高于均线减投，偏离度决定倍数",
    run: runMa,
  },
  value: {
    id: "value",
    name: "价值平均法",
    description: "按目标市值线性增长路径，每期补足或止盈变现",
    run: runValue,
  },
  rsi: {
    id: "rsi",
    name: "RSI逆向定投",
    description: "RSI超卖加倍、超买减半，逆向调节每期投入",
    run: runRsi,
  },
};

export const STRATEGY_ORDER: StrategyId[] = ["dca", "ma", "value", "rsi"];

// 运行某个策略于给定价格窗口
export function runStrategy(
  id: StrategyId,
  window: PricePoint[],
  config: StrategyConfig,
): BacktestResult {
  return STRATEGIES[id].run(window, config);
}
