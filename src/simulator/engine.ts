import {
  addDays,
  addMonths,
  addWeeks,
  format,
  isAfter,
  isBefore,
  parseISO,
  startOfDay,
} from 'date-fns'
import type {
  Frequency,
  OperationRecord,
  PricePoint,
  SimulationParams,
  SimulationPoint,
  SimulationResult,
  StrategyConfig,
} from '../types'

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

function findPriceOnOrBefore(prices: PricePoint[], date: string): PricePoint | null {
  const target = parseISO(date)
  let best: PricePoint | null = null

  for (const point of prices) {
    const pointDate = parseISO(point.date)
    if (isAfter(pointDate, target)) break
    best = point
  }

  return best
}

function buildDailySeries(
  prices: PricePoint[],
  startDate: string,
  endDate: string,
): PricePoint[] {
  const start = parseISO(startDate)
  const end = parseISO(endDate)
  const filtered = prices.filter(
    (p) => !isBefore(parseISO(p.date), start) && !isAfter(parseISO(p.date), end),
  )

  if (filtered.length === 0) return []

  const series: PricePoint[] = []
  let priceIndex = 0
  let current = start

  while (!isAfter(current, end)) {
    const dateStr = format(current, 'yyyy-MM-dd')
    while (
      priceIndex + 1 < filtered.length &&
      !isAfter(parseISO(filtered[priceIndex + 1].date), current)
    ) {
      priceIndex++
    }
    series.push({ date: dateStr, close: filtered[priceIndex].close })
    current = addDays(current, 1)
  }

  return series
}

function calcMaxDrawdown(points: SimulationPoint[]): number {
  let peak = 0
  let maxDrawdown = 0

  for (const point of points) {
    if (point.portfolioValue > peak) peak = point.portfolioValue
    if (peak > 0) {
      const drawdown = ((peak - point.portfolioValue) / peak) * 100
      if (drawdown > maxDrawdown) maxDrawdown = drawdown
    }
  }

  return maxDrawdown
}

function getPurchaseDetails(
  config: StrategyConfig,
  price: number,
  invested: number,
  portfolioValue: number,
  recentHigh: number,
  isPurchaseDay: boolean,
  lumpSumUsed: boolean,
): { amount: number; note?: string; lumpSumUsed: boolean } {
  if (!isPurchaseDay) {
    return { amount: 0, lumpSumUsed }
  }

  switch (config.type) {
    case 'fixed-amount':
      return { amount: config.amount, note: '固定金额定投', lumpSumUsed }
    case 'fixed-shares': {
      const amount = (config.shares ?? 1) * price
      return {
        amount,
        note: `买入 ${config.shares ?? 1} 股`,
        lumpSumUsed,
      }
    }
    case 'dip-buy': {
      const threshold = config.dipThreshold ?? 5
      const multiplier = config.dipMultiplier ?? 2
      const dropPct = recentHigh > 0 ? ((recentHigh - price) / recentHigh) * 100 : 0
      if (dropPct >= threshold) {
        return {
          amount: config.amount * multiplier,
          note: `逢低加码：回撤 ${dropPct.toFixed(1)}%，${multiplier}x`,
          lumpSumUsed,
        }
      }
      return { amount: config.amount, note: '常规定投', lumpSumUsed }
    }
    case 'value-averaging': {
      const targetGrowth = config.targetGrowth ?? config.amount
      const targetValue = invested + targetGrowth
      const gap = Math.max(0, targetValue - portfolioValue)
      return {
        amount: gap,
        note: gap > 0 ? '价值平均补仓' : undefined,
        lumpSumUsed,
      }
    }
    case 'lump-sum':
      return {
        amount: lumpSumUsed ? 0 : config.amount,
        note: '一次性买入',
        lumpSumUsed: true,
      }
    default:
      return { amount: 0, lumpSumUsed }
  }
}

export function simulateStrategy(
  config: StrategyConfig,
  prices: PricePoint[],
  params: SimulationParams,
): SimulationResult {
  const dailySeries = buildDailySeries(prices, params.startDate, params.endDate)
  const investmentDates = new Set(
    getInvestmentDates(params.startDate, params.endDate, params.frequency),
  )

  if (config.type === 'lump-sum') {
    investmentDates.clear()
    investmentDates.add(params.startDate)
  }

  let shares = 0
  let invested = params.initialInvestment
  let recentHigh = 0
  let purchaseCount = 0
  let lumpSumUsed = false
  const points: SimulationPoint[] = []
  const operations: OperationRecord[] = []

  if (params.initialInvestment > 0 && dailySeries.length > 0) {
    const firstPrice = dailySeries[0].close
    const initialShares = params.initialInvestment / firstPrice
    shares += initialShares
    operations.push({
      date: dailySeries[0].date,
      type: 'initial',
      price: firstPrice,
      amount: params.initialInvestment,
      shares: initialShares,
      totalShares: shares,
      totalInvested: invested,
      note: '初始资金',
    })
  }

  for (const day of dailySeries) {
    if (day.close > recentHigh) recentHigh = day.close

    const portfolioBefore = shares * day.close
    const { amount: purchaseAmount, note, lumpSumUsed: used } = getPurchaseDetails(
      config,
      day.close,
      invested,
      portfolioBefore,
      recentHigh,
      investmentDates.has(day.date),
      lumpSumUsed,
    )
    lumpSumUsed = used

    if (purchaseAmount > 0) {
      const boughtShares = purchaseAmount / day.close
      shares += boughtShares
      invested += purchaseAmount
      purchaseCount++
      operations.push({
        date: day.date,
        type: 'purchase',
        price: day.close,
        amount: purchaseAmount,
        shares: boughtShares,
        totalShares: shares,
        totalInvested: invested,
        note,
      })
    }

    const portfolioValue = shares * day.close
    const returnPct = invested > 0 ? ((portfolioValue - invested) / invested) * 100 : 0

    points.push({
      date: day.date,
      price: day.close,
      invested,
      portfolioValue,
      shares,
      returnPct,
    })
  }

  const last = points[points.length - 1]
  const totalReturn = last ? last.portfolioValue - last.invested : 0
  const totalReturnPct = last?.returnPct ?? 0

  return {
    config,
    points,
    operations,
    totalInvested: last?.invested ?? 0,
    finalValue: last?.portfolioValue ?? 0,
    totalReturn,
    totalReturnPct,
    maxDrawdown: calcMaxDrawdown(points),
    purchaseCount,
  }
}

export function runSimulation(
  prices: PricePoint[],
  params: SimulationParams,
): SimulationResult[] {
  return params.strategies
    .filter((s) => s.enabled)
    .map((config) => simulateStrategy(config, prices, params))
}

export function getPriceOnDate(prices: PricePoint[], date: string): number | null {
  const point = findPriceOnOrBefore(prices, date)
  return point?.close ?? null
}