import { describe, expect, it } from 'vitest'
import {
  getCandidateWindows,
  runRollingBacktestsAsync,
} from './rollingBacktest'
import type { StrategyConfig } from '../types'

const prices = Array.from({ length: 24 }, (_, i) => {
  const month = (i % 12) + 1
  const year = 2020 + Math.floor(i / 12)
  const close = 200 + i * 5 + (i % 3 === 0 ? -15 : 0)
  return {
    date: `${year}-${String(month).padStart(2, '0')}-01`,
    close,
  }
})

const fixedStrategy: StrategyConfig = {
  id: 'fixed',
  name: '固定金额',
  type: 'fixed-amount',
  enabled: true,
  amount: 1000,
}

const baseOptions = {
  scanStartDate: '2020-01-01',
  scanEndDate: '2020-06-01',
  durationYears: 1,
  frequency: 'monthly' as const,
  initialInvestment: 0,
  scanStep: 'monthly' as const,
}

describe('rollingBacktest', () => {
  it('builds candidate windows with scan step', () => {
    const windows = getCandidateWindows(prices, baseOptions)
    expect(windows.length).toBeGreaterThan(0)
  })

  it('finds best and worst start dates asynchronously', async () => {
    const results = await runRollingBacktestsAsync(
      prices,
      [fixedStrategy],
      baseOptions,
      () => {},
    )

    expect(results).toHaveLength(1)
    expect(results[0].points.length).toBeGreaterThan(0)
    expect(results[0].best.totalReturnPct).toBeGreaterThanOrEqual(
      results[0].worst.totalReturnPct,
    )
  })
})