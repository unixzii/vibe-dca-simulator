// XIRR 年化收益率：求解使所有现金流 NPV=0 的年化利率。
// 采用牛顿迭代法 + 二分法兜底，保证收敛。

const MS_PER_YEAR = 365.25 * 24 * 3600 * 1000;

export interface CashFlow {
  date: string; // "YYYY-MM"
  amount: number; // 负=投入现金，正=收回现金
}

function dateToMs(date: string): number {
  // 用每月1日作为现金流发生日
  return new Date(`${date}-01T00:00:00Z`).getTime();
}

function npv(rate: number, flows: CashFlow[], t0: number): number {
  return flows.reduce((sum, f) => {
    const years = (dateToMs(f.date) - t0) / MS_PER_YEAR;
    return sum + f.amount / Math.pow(1 + rate, years);
  }, 0);
}

function dnpv(rate: number, flows: CashFlow[], t0: number): number {
  // NPV 对 rate 的导数，用于牛顿法
  return flows.reduce((sum, f) => {
    const years = (dateToMs(f.date) - t0) / MS_PER_YEAR;
    return sum - (years * f.amount) / Math.pow(1 + rate, years + 1);
  }, 0);
}

export function xirr(flows: CashFlow[]): number | null {
  if (flows.length < 2) return null;
  const hasPositive = flows.some((f) => f.amount > 0);
  const hasNegative = flows.some((f) => f.amount < 0);
  if (!hasPositive || !hasNegative) return null;

  const t0 = dateToMs(flows[0].date);

  // 牛顿法，初值 10%
  let rate = 0.1;
  for (let i = 0; i < 100; i++) {
    const f = npv(rate, flows, t0);
    const df = dnpv(rate, flows, t0);
    if (Math.abs(df) < 1e-12) break;
    let next = rate - f / df;
    // 限制步长，避免跳出合理范围
    if (!isFinite(next) || next <= -0.9999) next = rate / 2;
    if (Math.abs(next - rate) < 1e-7) {
      rate = next;
      break;
    }
    rate = next;
  }

  // 牛顿法未收敛则用二分法兜底
  if (!isFinite(rate) || Math.abs(npv(rate, flows, t0)) > 1e-6) {
    let lo = -0.9999;
    let hi = 10;
    let flo = npv(lo, flows, t0);
    let fhi = npv(hi, flows, t0);
    if (flo * fhi > 0) return null;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      const fmid = npv(mid, flows, t0);
      if (Math.abs(fmid) < 1e-7) {
        rate = mid;
        break;
      }
      if (fmid * flo < 0) {
        hi = mid;
        fhi = fmid;
      } else {
        lo = mid;
        flo = fmid;
      }
      rate = mid;
    }
  }

  if (!isFinite(rate) || rate <= -1) return null;
  return rate * 100; // 返回百分比
}

// 最大回撤：基于市值序列
export function maxDrawdown(equityCurve: number[]): number {
  let peak = -Infinity;
  let maxDd = 0;
  for (const v of equityCurve) {
    if (v > peak) peak = v;
    const dd = peak > 0 ? (peak - v) / peak : 0;
    if (dd > maxDd) maxDd = dd;
  }
  return maxDd * 100;
}

// 简单移动平均
export function sma(prices: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(prices.length).fill(null);
  let sum = 0;
  for (let i = 0; i < prices.length; i++) {
    sum += prices[i];
    if (i >= period) sum -= prices[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

// RSI（Wilder 平滑）
export function rsi(prices: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(prices.length).fill(null);
  if (prices.length < period + 1) return out;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = prices[i] - prices[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum -= diff;
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}
