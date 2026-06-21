import type {
  BacktestResult,
  Operation,
  PricePoint,
  StrategyConfig,
  StrategyId,
} from "../types";
import { maxDrawdown, xirr, type CashFlow } from "../backtest/xirr";

// 选取从 startIndex 开始连续 periods 期的价格段
export function sliceWindow(
  prices: PricePoint[],
  startIndex: number,
  periods: number,
): PricePoint[] {
  return prices.slice(startIndex, startIndex + periods);
}

// 通用：根据操作序列汇总回测结果
export function buildResult(
  strategyId: StrategyId,
  window: PricePoint[],
  operations: Operation[],
): BacktestResult {
  const startDate = window[0].date;
  const endDate = window[window.length - 1].date;

  // 累计净投入 = 投入总额 - 卖出收回总额
  const totalInvested = operations.reduce(
    (sum, op) => sum + op.amount,
    0,
  );

  const lastOp = operations[operations.length - 1];
  const finalShares = lastOp ? lastOp.sharesHeld : 0;
  const lastPrice = window[window.length - 1].price;
  const finalValue = finalShares * lastPrice;

  const totalReturnPct =
    totalInvested > 0
      ? ((finalValue - totalInvested) / Math.abs(totalInvested)) * 100
      : 0;

  // 现金流：投入为负，期末市值为正收回
  const flows: CashFlow[] = operations.map((op) => ({
    date: op.date,
    amount: -op.amount,
  }));
  flows.push({ date: endDate, amount: finalValue });
  const xirrVal = xirr(flows);

  // 市值曲线（每期操作后）
  const equityCurve = operations.map((op) => ({
    date: op.date,
    value: op.marketValue,
    cost: op.costBasis,
  }));

  const maxDd = maxDrawdown(equityCurve.map((e) => e.value));

  return {
    strategyId,
    startDate,
    endDate,
    operations,
    totalInvested,
    finalValue,
    totalReturnPct,
    xirr: xirrVal,
    maxDrawdownPct: maxDd,
    equityCurve,
  };
}

// 应用一笔操作并更新持仓状态
export interface HoldingState {
  sharesHeld: number;
  costBasis: number; // 累计净投入
}

export function applyTrade(
  state: HoldingState,
  date: string,
  price: number,
  action: "buy" | "sell",
  tradeAmount: number, // 投入(正)/撤出(正金额但表示从账户取出)
  note?: string,
): { op: Operation; state: HoldingState } {
  const shares = tradeAmount / price;
  let newShares = state.sharesHeld;
  let newCost = state.costBasis;

  if (action === "buy") {
    newShares += shares;
    newCost += tradeAmount;
  } else {
    // 卖出份额（tradeAmount 为变现金额）
    newShares -= shares;
    newCost -= tradeAmount; // 撤出资金减少成本基数
  }

  const op: Operation = {
    date,
    price,
    action,
    amount: action === "buy" ? tradeAmount : -tradeAmount,
    shares: action === "buy" ? shares : -shares,
    sharesHeld: newShares,
    costBasis: newCost,
    marketValue: newShares * price,
    note,
  };

  return { op, state: { sharesHeld: newShares, costBasis: newCost } };
}

// 策略统一接口
export interface Strategy {
  id: StrategyId;
  name: string;
  description: string;
  run(window: PricePoint[], config: StrategyConfig): BacktestResult;
}

export { xirr, maxDrawdown };
