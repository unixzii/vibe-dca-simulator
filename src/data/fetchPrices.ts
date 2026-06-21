import { addDays, parseISO } from 'date-fns'
import type { PricePoint, Ticker } from '../types'

const TICKER_LABELS: Record<Ticker, string> = {
  QQQ: 'QQQ (纳斯达克100 ETF)',
  ONEQ: 'ONEQ (纳斯达克综合 ETF)',
  '^IXIC': '纳斯达克综合指数',
}

const TICKER_FILES: Record<Ticker, string> = {
  QQQ: '/data/QQQ.json',
  ONEQ: '/data/ONEQ.json',
  '^IXIC': '/data/%5EIXIC.json',
}

export function getTickerLabel(ticker: Ticker): string {
  return TICKER_LABELS[ticker]
}

function filterByDateRange(
  prices: PricePoint[],
  startDate: string,
  endDate: string,
): PricePoint[] {
  const start = startDate
  const end = endDate
  return prices.filter((p) => p.date >= start && p.date <= end)
}

async function fetchFromYahoo(
  ticker: Ticker,
  startDate: string,
  endDate: string,
): Promise<PricePoint[]> {
  const period1 = Math.floor(parseISO(startDate).getTime() / 1000)
  const period2 = Math.floor(addDays(parseISO(endDate), 1).getTime() / 1000)

  const url = `/api/yahoo/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&period1=${period1}&period2=${period2}`

  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Yahoo API ${response.status}`)
  }

  const json = await response.json()
  const result = json?.chart?.result?.[0]
  if (!result?.timestamp?.length) {
    throw new Error('empty yahoo response')
  }

  const timestamps: number[] = result.timestamp
  const closes: (number | null)[] = result.indicators.quote[0].close

  const points: PricePoint[] = []
  for (let i = 0; i < timestamps.length; i++) {
    const close = closes[i]
    if (close == null || Number.isNaN(close)) continue
    points.push({
      date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
      close,
    })
  }

  return points
}

async function fetchFromCache(
  ticker: Ticker,
  startDate: string,
  endDate: string,
): Promise<PricePoint[]> {
  const response = await fetch(TICKER_FILES[ticker])
  if (!response.ok) {
    throw new Error(`本地缓存数据不可用 (${ticker})`)
  }

  const prices: PricePoint[] = await response.json()
  const filtered = filterByDateRange(prices, startDate, endDate)

  if (filtered.length === 0) {
    throw new Error(`本地数据不包含 ${startDate} 至 ${endDate} 区间`)
  }

  return filtered
}

export async function fetchHistoricalPrices(
  ticker: Ticker,
  startDate: string,
  endDate: string,
): Promise<PricePoint[]> {
  try {
    const live = await fetchFromYahoo(ticker, startDate, endDate)
    if (live.length > 0) return live
  } catch {
    // fall through to cached data
  }

  return fetchFromCache(ticker, startDate, endDate)
}