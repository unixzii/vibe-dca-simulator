export type Ticker = 'QQQ' | 'ONEQ' | '^IXIC'

export type Frequency = 'weekly' | 'biweekly' | 'monthly'

export type StrategyType =
  | 'fixed-amount'
  | 'fixed-shares'
  | 'dip-buy'
  | 'value-averaging'
  | 'lump-sum'

export interface PricePoint {
  date: string
  close: number
}

export interface StrategyConfig {
  id: string
  name: string
  type: StrategyType
  enabled: boolean
  amount: number
  shares?: number
  dipThreshold?: number
  dipMultiplier?: number
  targetGrowth?: number
}

export interface SimulationPoint {
  date: string
  price: number
  invested: number
  portfolioValue: number
  shares: number
  returnPct: number
}

export type OperationType = 'initial' | 'purchase'

export interface OperationRecord {
  date: string
  type: OperationType
  price: number
  amount: number
  shares: number
  totalShares: number
  totalInvested: number
  note?: string
}

export interface SimulationResult {
  config: StrategyConfig
  points: SimulationPoint[]
  operations: OperationRecord[]
  totalInvested: number
  finalValue: number
  totalReturn: number
  totalReturnPct: number
  maxDrawdown: number
  purchaseCount: number
}

export type SimulationMode = 'single' | 'rolling'

export interface SimulationParams {
  ticker: Ticker
  startDate: string
  endDate: string
  frequency: Frequency
  initialInvestment: number
  strategies: StrategyConfig[]
}

export type RollingScanStep = 'daily' | 'weekly' | 'monthly'

export interface AppConfig {
  mode: SimulationMode
  ticker: Ticker
  frequency: Frequency
  initialInvestment: number
  startDate: string
  endDate: string
  scanStartDate: string
  scanEndDate: string
  durationYears: number
  scanStep: RollingScanStep
}

export interface RollingBacktestPoint {
  startDate: string
  endDate: string
  startPrice: number
  endPrice: number
  totalReturnPct: number
  totalInvested: number
  finalValue: number
  totalReturn: number
  maxDrawdown: number
  purchaseCount: number
}

export interface RollingBacktestResult {
  config: StrategyConfig
  points: RollingBacktestPoint[]
  best: RollingBacktestPoint
  worst: RollingBacktestPoint
  avgReturnPct: number
  medianReturnPct: number
}