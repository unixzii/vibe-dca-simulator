import { describe, expect, it } from 'vitest'
import { runSimulation } from './engine'
import type { SimulationParams } from '../types'

const samplePrices = [
  { date: '2020-01-02', close: 200 },
  { date: '2020-02-03', close: 210 },
  { date: '2020-03-02', close: 180 },
  { date: '2020-04-01', close: 220 },
  { date: '2020-05-01', close: 230 },
]

const baseParams: SimulationParams = {
  ticker: 'QQQ',
  startDate: '2020-01-02',
  endDate: '2020-05-01',
  frequency: 'monthly',
  initialInvestment: 0,
  strategies: [
    {
      id: 'fixed',
      name: '固定金额',
      type: 'fixed-amount',
      enabled: true,
      amount: 1000,
    },
  ],
}

describe('runSimulation', () => {
  it('invests on each scheduled date for fixed-amount strategy', () => {
    const results = runSimulation(samplePrices, baseParams)
    expect(results).toHaveLength(1)
    expect(results[0].purchaseCount).toBe(4)
    expect(results[0].totalInvested).toBe(4000)
    expect(results[0].finalValue).toBeGreaterThan(0)
    expect(results[0].operations).toHaveLength(4)
    expect(results[0].operations.every((op) => op.type === 'purchase')).toBe(true)
  })

  it('lump-sum invests only once at start', () => {
    const results = runSimulation(samplePrices, {
      ...baseParams,
      strategies: [
        {
          id: 'lump',
          name: '一次性',
          type: 'lump-sum',
          enabled: true,
          amount: 10000,
        },
      ],
    })
    expect(results[0].purchaseCount).toBe(1)
    expect(results[0].totalInvested).toBe(10000)
  })
})