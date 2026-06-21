import { useCallback, useRef, useState } from 'react'
import { addYears, format, parseISO, subYears } from 'date-fns'
import { ConfigPanel } from './components/ConfigPanel'
import { StrategyPanel } from './components/StrategyPanel'
import { ResultsSummary } from './components/ResultsSummary'
import { Charts } from './components/Charts'
import { RollingBacktestResults } from './components/RollingBacktestResults'
import { StrategyHistoryTabs } from './components/StrategyHistoryTabs'
import { ProgressOverlay } from './components/ProgressOverlay'
import { fetchHistoricalPrices, getTickerLabel } from './data/fetchPrices'
import { runSimulation } from './simulator/engine'
import {
  runRollingBacktestsAsync,
  type RollingProgress,
} from './simulator/rollingBacktest'
import type {
  AppConfig,
  PricePoint,
  RollingBacktestResult,
  SimulationResult,
  StrategyConfig,
} from './types'
import './App.css'

const DEFAULT_STRATEGIES: StrategyConfig[] = [
  {
    id: 'fixed',
    name: '固定金额',
    type: 'fixed-amount',
    enabled: true,
    amount: 500,
  },
  {
    id: 'dip',
    name: '逢低加码',
    type: 'dip-buy',
    enabled: true,
    amount: 500,
    dipThreshold: 5,
    dipMultiplier: 2,
  },
  {
    id: 'value',
    name: '价值平均',
    type: 'value-averaging',
    enabled: false,
    amount: 500,
    targetGrowth: 500,
  },
  {
    id: 'shares',
    name: '固定股数',
    type: 'fixed-shares',
    enabled: false,
    amount: 0,
    shares: 2,
  },
  {
    id: 'lump',
    name: '一次性投入',
    type: 'lump-sum',
    enabled: false,
    amount: 60000,
  },
]

const today = format(new Date(), 'yyyy-MM-dd')
const fiveYearsAgo = format(subYears(new Date(), 5), 'yyyy-MM-dd')
const fifteenYearsAgo = format(subYears(new Date(), 15), 'yyyy-MM-dd')
const tenYearsAgo = format(subYears(new Date(), 10), 'yyyy-MM-dd')

const DEFAULT_CONFIG: AppConfig = {
  mode: 'single',
  ticker: 'QQQ',
  startDate: fiveYearsAgo,
  endDate: today,
  scanStartDate: fifteenYearsAgo,
  scanEndDate: tenYearsAgo,
  durationYears: 5,
  scanStep: 'monthly',
  frequency: 'monthly',
  initialInvestment: 0,
}

function App() {
  const [params, setParams] = useState<AppConfig>(DEFAULT_CONFIG)
  const [strategies, setStrategies] = useState(DEFAULT_STRATEGIES)
  const [results, setResults] = useState<SimulationResult[]>([])
  const [rollingResults, setRollingResults] = useState<RollingBacktestResult[]>(
    [],
  )
  const [loading, setLoading] = useState(false)
  const [rollingProgress, setRollingProgress] = useState<RollingProgress | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)
  const [hasRun, setHasRun] = useState(false)
  const [cachedPrices, setCachedPrices] = useState<PricePoint[]>([])
  const abortRef = useRef<AbortController | null>(null)

  const handleCancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const handleRun = useCallback(async () => {
    const enabled = strategies.filter((s) => s.enabled)
    if (enabled.length === 0) {
      setError('请至少启用一种定投策略')
      return
    }

    if (params.mode === 'single') {
      if (params.startDate >= params.endDate) {
        setError('开始日期必须早于结束日期')
        return
      }
    } else {
      if (params.scanStartDate >= params.scanEndDate) {
        setError('最早起点必须早于最晚起点')
        return
      }
      if (params.durationYears < 1) {
        setError('投资时长至少为 1 年')
        return
      }
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)
    setRollingProgress(null)

    try {
      if (params.mode === 'single') {
        const prices = await fetchHistoricalPrices(
          params.ticker,
          params.startDate,
          params.endDate,
        )

        const simulationResults = runSimulation(prices, {
          ticker: params.ticker,
          startDate: params.startDate,
          endDate: params.endDate,
          frequency: params.frequency,
          initialInvestment: params.initialInvestment,
          strategies,
        })

        setCachedPrices(prices)
        setResults(simulationResults)
        setRollingResults([])
      } else {
        const fetchEnd = format(
          addYears(parseISO(params.scanEndDate), params.durationYears),
          'yyyy-MM-dd',
        )

        const prices = await fetchHistoricalPrices(
          params.ticker,
          params.scanStartDate,
          fetchEnd,
        )

        const rolling = await runRollingBacktestsAsync(
          prices,
          strategies,
          {
            scanStartDate: params.scanStartDate,
            scanEndDate: params.scanEndDate,
            durationYears: params.durationYears,
            frequency: params.frequency,
            initialInvestment: params.initialInvestment,
            scanStep: params.scanStep,
          },
          setRollingProgress,
          controller.signal,
        )

        setCachedPrices(prices)
        setRollingResults(rolling)
        setResults([])
      }

      setHasRun(true)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('回测已取消')
      } else {
        setError(err instanceof Error ? err.message : '模拟失败，请稍后重试')
      }
      setResults([])
      setRollingResults([])
      setCachedPrices([])
    } finally {
      setLoading(false)
      setRollingProgress(null)
      abortRef.current = null
    }
  }, [params, strategies])

  const updateParams = (patch: Partial<AppConfig>) => {
    setParams((prev) => ({ ...prev, ...patch }))
  }

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>纳斯达克定投模拟器</h1>
          <p>基于真实历史行情，对比不同定投策略的收益表现</p>
        </div>
        <button
          type="button"
          className="run-button"
          onClick={handleRun}
          disabled={loading}
        >
          {loading ? '模拟中…' : params.mode === 'rolling' ? '开始回测' : '开始模拟'}
        </button>
      </header>

      {error && <div className="error-banner">{error}</div>}

      {loading && rollingProgress && (
        <ProgressOverlay progress={rollingProgress} onCancel={handleCancel} />
      )}

      <main className="app-layout">
        <aside className="sidebar">
          <ConfigPanel params={params} onChange={updateParams} />
          <StrategyPanel strategies={strategies} onChange={setStrategies} />
        </aside>

        <div className="main-content">
          {!hasRun && !loading && (
            <div className="empty-state">
              <h2>配置参数后开始模拟</h2>
              <p>
                {params.mode === 'rolling'
                  ? '选择滚动回测模式，设定固定投资时长与起点扫描区间，找出收益最好和最差的入场时机。'
                  : '选择纳斯达克标的（推荐 QQQ）、设定时间区间与定投频率，勾选多种策略一键对比收益曲线。'}
              </p>
            </div>
          )}

          {hasRun && results.length > 0 && (
            <>
              <ResultsSummary results={results} />
              <Charts
                results={results}
                tickerLabel={getTickerLabel(params.ticker)}
              />
              <StrategyHistoryTabs
                mode="single"
                results={results}
                rollingResults={[]}
                prices={cachedPrices}
                params={params}
                strategies={strategies}
              />
            </>
          )}

          {hasRun && rollingResults.length > 0 && (
            <>
              <RollingBacktestResults
                results={rollingResults}
                durationYears={params.durationYears}
                scanStep={params.scanStep}
                tickerLabel={getTickerLabel(params.ticker)}
              />
              <StrategyHistoryTabs
                mode="rolling"
                results={[]}
                rollingResults={rollingResults}
                prices={cachedPrices}
                params={params}
                strategies={strategies}
              />
            </>
          )}
        </div>
      </main>

      <footer className="app-footer">
        数据来源：Yahoo Finance · 仅供学习模拟，不构成投资建议
      </footer>
    </div>
  )
}

export default App