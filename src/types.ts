export interface PricePoint {
  date: string; // "YYYY-MM"
  price: number;
}

export type StrategyId = "dca" | "ma" | "value" | "rsi";

export type ActionType = "buy" | "sell";

export interface Operation {
  date: string;
  price: number;
  action: ActionType;
  amount: number; // 本期投入金额（正=投入，负=撤出/卖出变现）
  shares: number; // 本期交易份额（正=买入，负=卖出）
  sharesHeld: number; // 操作后累计持有份额
  costBasis: number; // 操作后累计投入成本
  marketValue: number; // 操作后当时市值（按本期价格计）
  note?: string; // 策略说明（如 "RSI=28 加倍"）
}

export interface BacktestResult {
  strategyId: StrategyId;
  startDate: string;
  endDate: string;
  operations: Operation[];
  totalInvested: number; // 累计净投入（投入 - 撤出）
  finalValue: number; // 期末市值
  totalReturnPct: number; // 总收益率 %
  xirr: number | null; // 年化收益率 %（无解返回 null）
  maxDrawdownPct: number; // 最大回撤 %
  // 用于画市值曲线
  equityCurve: { date: string; value: number; cost: number }[];
}

export interface StrategyConfig {
  amountPerPeriod: number; // 每期基准投入金额
  periods: number; // 投资期数（月）
  // 策略专属参数
  maWindow?: number; // 均线智能定投的均线窗口（月）
  maMultiplier?: number; // 偏离度放大系数
  rsiWindow?: number; // RSI 计算窗口
  valueGrowthRate?: number; // 价值平均法目标每月增长额
}

export interface RollingResult {
  strategyId: StrategyId;
  startDates: string[]; // 各滚动起点
  results: BacktestResult[]; // 各起点对应结果（保留操作记录）
  totalReturnPcts: number[]; // 各起点总收益率%
  xirrs: (number | null)[]; // 各起点年化%
  maxReturn: number;
  minReturn: number;
  medianReturn: number;
  maxIndex: number;
  minIndex: number;
}
