import {
  addMonths,
  addWeeks,
  addYears,
  format,
  isAfter,
  parseISO,
  startOfDay,
} from 'date-fns'
import type {
  Frequency,
  PricePoint,
  RollingBacktestPoint,
  RollingBacktestResult,
  RollingScanStep,
  StrategyConfig,
} from '../types'

const BATCH_SIZE = 40

export interface RollingProgress {
  completed: number
  total: number
  currentStrategy: string
  percent: number
}

export interface RollingBacktestOptions {
  scanStartDate: string
  scanEndDate: string
  durationYears: number
  frequency: Frequency
  initialInvestment: number
  scanStep: RollingScanStep
}

interface RollingWindow {
  startIdx: number
  endIdx: number
}

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function getInvestmentDates(
  startDate: string,
  endDate: string,
  frequency: Frequency,
): string[] {
  const dates: string[] = []
  let current = startOfDay(parseISO(startDate))
  const end = startOfDay(parseISO(endDate))

  while (!isAfter(current, end)) {
    dates.push(format(current, 'yyyy-MM-dd'))
    current =
      frequency === 'weekly'
        ? addWeeks(current, 1)
        : frequency === 'biweekly'
          ? addWeeks(current, 2)
          : addMonths(current, 1)
  }

  return dates
}

function findEndIndex(
  prices: PricePoint[],
  startIdx: number,
  durationYears: number,
): number {
  const targetTime = addYears(parseISO(prices[startIdx].date), durationYears).getTime()
  const minTime = addYears(parseISO(prices[startIdx].date), durationYears * 0.95).getTime()

  let lo = startIdx
  let hi = prices.length - 1
  let best = -1

  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const time = parseISO(prices[mid].date).getTime()
    if (time <= targetTime) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  if (best === -1) return -1
  if (parseISO(prices[best].date).getTime() < minTime) return -1
  if (best - startIdx < 1) return -1
  return best
}

function daysBetween(a: string, b: string): number {
  return Math.round(
    (parseISO(b).getTime() - parseISO(a).getTime()) / (1000 * 60 * 60 * 24),
  )
}

export function getCandidateWindows(
  prices: PricePoint[],
  options: RollingBacktestOptions,
): RollingWindow[] {
  const windows: RollingWindow[] = []
  let lastWeekly = ''
  let lastMonth = ''

  for (let i = 0; i < prices.length; i++) {
    const date = prices[i].date
    if (date < options.scanStartDate || date > options.scanEndDate) continue

    if (options.scanStep === 'weekly') {
      if (lastWeekly && daysBetween(lastWeekly, date) < 7) continue
      lastWeekly = date
    } else if (options.scanStep === 'monthly') {
      const month = date.slice(0, 7)
      if (month === lastMonth) continue
      lastMonth = month
    }

    const endIdx = findEndIndex(prices, i, options.durationYears)
    if (endIdx !== -1) {
      windows.push({ startIdx: i, endIdx })
    }
  }

  return windows
}

function getPurchaseAmount(
  config: StrategyConfig,
  price: number,
  invested: number,
  portfolioValue: number,
  recentHigh: number,
  lumpSumUsed: boolean,
): { amount: number; lumpSumUsed: boolean } {
  switch (config.type) {
    case 'fixed-amount':
      return { amount: config.amount, lumpSumUsed }
    case 'fixed-shares':
      return { amount: (config.shares ?? 1) * price, lumpSumUsed }
    case 'dip-buy': {
      const threshold = config.dipThreshold ?? 5
      const multiplier = config.dipMultiplier ?? 2
      const dropPct = recentHigh > 0 ? ((recentHigh - price) / recentHigh) * 100 : 0
      return {
        amount: dropPct >= threshold ? config.amount * multiplier : config.amount,
        lumpSumUsed,
      }
    }
    case 'value-averaging': {
      const targetGrowth = config.targetGrowth ?? config.amount
      const targetValue = invested + targetGrowth
      return { amount: Math.max(0, targetValue - portfolioValue), lumpSumUsed }
    }
    case 'lump-sum':
      return { amount: lumpSumUsed ? 0 : config.amount, lumpSumUsed: true }
    default:
      return { amount: 0, lumpSumUsed }
  }
}

function simulateWindowFast(
  config: StrategyConfig,
  prices: PricePoint[],
  window: RollingWindow,
  options: RollingBacktestOptions,
): RollingBacktestPoint {
  const { startIdx, endIdx } = window
  const startDate = prices[startIdx].date
  const endDate = prices[endIdx].date

  const investmentDates = getInvestmentDates(startDate, endDate, options.frequency)
  if (config.type === 'lump-sum') {
    investmentDates.length = 0
    investmentDates.push(startDate)
  }

  let investPtr = 0
  let shares = 0
  let invested = options.initialInvestment
  let recentHigh = 0
  let purchaseCount = 0
  let peak = 0
  let maxDrawdown = 0
  let lumpSumUsed = false

  if (options.initialInvestment > 0) {
    shares += options.initialInvestment / prices[startIdx].close
  }

  for (let i = startIdx; i <= endIdx; i++) {
    const { date, close } = prices[i]
    if (close > recentHigh) recentHigh = close

    while (
      investPtr < investmentDates.length &&
      investmentDates[investPtr] <= date
    ) {
      const portfolioBefore = shares * close
      const { amount: purchaseAmount, lumpSumUsed: used } = getPurchaseAmount(
        config,
        close,
        invested,
        portfolioBefore,
        recentHigh,
        lumpSumUsed,
      )
      lumpSumUsed = used

      if (purchaseAmount > 0) {
        shares += purchaseAmount / close
        invested += purchaseAmount
        purchaseCount++
      }
      investPtr++
    }

    const portfolioValue = shares * close
    if (portfolioValue > peak) peak = portfolioValue
    if (peak > 0) {
      const drawdown = ((peak - portfolioValue) / peak) * 100
      if (drawdown > maxDrawdown) maxDrawdown = drawdown
    }
  }

  const finalValue = shares * prices[endIdx].close
  const totalReturn = finalValue - invested
  const totalReturnPct = invested > 0 ? (totalReturn / invested) * 100 : 0

  return {
    startDate,
    endDate,
    startPrice: prices[startIdx].close,
    endPrice: prices[endIdx].close,
    totalReturnPct,
    totalInvested: invested,
    finalValue,
    totalReturn,
    maxDrawdown,
    purchaseCount,
  }
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid]
}

function finalizeRollingResult(
  config: StrategyConfig,
  points: RollingBacktestPoint[],
): RollingBacktestResult {
  const sorted = [...points].sort((a, b) => a.totalReturnPct - b.totalReturnPct)
  const returnPcts = points.map((p) => p.totalReturnPct)

  return {
    config,
    points,
    best: sorted[sorted.length - 1],
    worst: sorted[0],
    avgReturnPct: returnPcts.reduce((sum, v) => sum + v, 0) / returnPcts.length,
    medianReturnPct: median(returnPcts),
  }
}

export async function runRollingBacktestsAsync(
  prices: PricePoint[],
  strategies: StrategyConfig[],
  options: RollingBacktestOptions,
  onProgress: (progress: RollingProgress) => void,
  signal?: AbortSignal,
): Promise<RollingBacktestResult[]> {
  const enabled = strategies.filter((s) => s.enabled)
  const windows = getCandidateWindows(prices, options)

  if (windows.length === 0) {
    throw new Error('没有满足条件的起始日期，请扩大扫描区间或缩短投资时长')
  }

  const total = windows.length * enabled.length
  let completed = 0
  const results: RollingBacktestResult[] = []

  for (const config of enabled) {
    const points: RollingBacktestPoint[] = []

    for (let i = 0; i < windows.length; i += BATCH_SIZE) {
      if (signal?.aborted) {
        throw new DOMException('回测已取消', 'AbortError')
      }

      const batch = windows.slice(i, i + BATCH_SIZE)
      for (const window of batch) {
        points.push(simulateWindowFast(config, prices, window, options))
        completed++
      }

      onProgress({
        completed,
        total,
        currentStrategy: config.name,
        percent: Math.round((completed / total) * 100),
      })

      await yieldToMain()
    }

    results.push(finalizeRollingResult(config, points))
  }

  return results
}

export function estimateRollingWorkload(
  prices: PricePoint[],
  options: RollingBacktestOptions,
  strategyCount: number,
): { windowCount: number; totalSimulations: number } {
  const windowCount = getCandidateWindows(prices, options).length
  return {
    windowCount,
    totalSimulations: windowCount * strategyCount,
  }
}