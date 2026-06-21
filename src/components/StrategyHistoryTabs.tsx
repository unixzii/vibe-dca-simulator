import { useMemo, useState } from 'react'
import { formatMoney } from './ChartTooltip'
import { getStrategyColor } from './ResultsSummary'
import { simulateStrategy } from '../simulator/engine'
import type {
  AppConfig,
  OperationRecord,
  PricePoint,
  RollingBacktestResult,
  SimulationResult,
  StrategyConfig,
} from '../types'

interface StrategyHistoryTabsProps {
  mode: AppConfig['mode']
  results: SimulationResult[]
  rollingResults: RollingBacktestResult[]
  prices: PricePoint[]
  params: AppConfig
  strategies: StrategyConfig[]
}

const TYPE_LABELS: Record<OperationRecord['type'], string> = {
  initial: '初始资金',
  purchase: '定投买入',
}

function formatShares(value: number): string {
  return value.toFixed(4)
}

export function StrategyHistoryTabs({
  mode,
  results,
  rollingResults,
  prices,
  params,
  strategies,
}: StrategyHistoryTabsProps) {
  const enabledStrategies = strategies.filter((s) => s.enabled)

  const startDateOptions = useMemo(() => {
    if (mode !== 'rolling' || rollingResults.length === 0) return []
    const dates = new Set<string>()
    for (const result of rollingResults) {
      for (const point of result.points) {
        dates.add(point.startDate)
      }
    }
    return Array.from(dates).sort()
  }, [mode, rollingResults])

  const [selectedStartDate, setSelectedStartDate] = useState('')
  const [activeTab, setActiveTab] = useState(enabledStrategies[0]?.id ?? '')

  const effectiveStartDate =
    selectedStartDate || startDateOptions[0] || rollingResults[0]?.best.startDate || ''

  const historyByStrategy = useMemo(() => {
    if (mode === 'single') {
      return new Map(results.map((r) => [r.config.id, r.operations]))
    }

    if (!effectiveStartDate || prices.length === 0) {
      return new Map<string, OperationRecord[]>()
    }

    const endDate =
      rollingResults[0]?.points.find((p) => p.startDate === effectiveStartDate)?.endDate ??
      ''

    if (!endDate) return new Map<string, OperationRecord[]>()

    const map = new Map<string, OperationRecord[]>()
    for (const config of enabledStrategies) {
      const result = simulateStrategy(config, prices, {
        ticker: params.ticker,
        startDate: effectiveStartDate,
        endDate,
        frequency: params.frequency,
        initialInvestment: params.initialInvestment,
        strategies: [config],
      })
      map.set(config.id, result.operations)
    }
    return map
  }, [
    mode,
    results,
    rollingResults,
    prices,
    params,
    enabledStrategies,
    effectiveStartDate,
  ])

  const activeOperations = historyByStrategy.get(activeTab) ?? []
  const activeStrategy = enabledStrategies.find((s) => s.id === activeTab)

  if (enabledStrategies.length === 0) return null

  const periodLabel =
    mode === 'single'
      ? `${params.startDate} → ${params.endDate}`
      : effectiveStartDate
        ? `${effectiveStartDate} → ${
            rollingResults[0]?.points.find((p) => p.startDate === effectiveStartDate)
              ?.endDate ?? ''
          }`
        : ''

  return (
    <section className="panel history-section">
      <div className="history-header">
        <div>
          <h2>操作历史</h2>
          <p className="panel-desc">
            {mode === 'single'
              ? `模拟区间 ${periodLabel} 内每次买入记录`
              : `选定起点后的 ${params.durationYears} 年定投操作明细`}
          </p>
        </div>

        {mode === 'rolling' && startDateOptions.length > 0 && (
          <label className="history-start-picker">
            起始日期
            <select
              value={effectiveStartDate}
              onChange={(e) => setSelectedStartDate(e.target.value)}
            >
              {startDateOptions.map((date) => (
                <option key={date} value={date}>
                  {date}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="history-tabs">
        {enabledStrategies.map((strategy, index) => (
          <button
            key={strategy.id}
            type="button"
            className={`history-tab ${activeTab === strategy.id ? 'active' : ''}`}
            onClick={() => setActiveTab(strategy.id)}
            style={
              activeTab === strategy.id
                ? { borderColor: getStrategyColor(index), color: getStrategyColor(index) }
                : undefined
            }
          >
            <span
              className="color-dot"
              style={{ background: getStrategyColor(index) }}
            />
            {strategy.name}
            <span className="history-tab-count">
              {historyByStrategy.get(strategy.id)?.length ?? 0}
            </span>
          </button>
        ))}
      </div>

      {activeStrategy && (
        <div className="history-summary">
          <span>
            策略：<strong>{activeStrategy.name}</strong>
          </span>
          <span>区间：{periodLabel}</span>
          <span>共 {activeOperations.length} 笔操作</span>
        </div>
      )}

      <div className="history-table-wrap">
        <table className="history-table">
          <thead>
            <tr>
              <th>#</th>
              <th>日期</th>
              <th>类型</th>
              <th>收盘价</th>
              <th>投入金额</th>
              <th>买入股数</th>
              <th>累计股数</th>
              <th>累计投入</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            {activeOperations.length === 0 ? (
              <tr>
                <td colSpan={9} className="history-empty">
                  暂无操作记录
                </td>
              </tr>
            ) : (
              activeOperations.map((op, index) => (
                <tr key={`${op.date}-${index}`}>
                  <td>{index + 1}</td>
                  <td>{op.date}</td>
                  <td>
                    <span className={`op-type op-type-${op.type}`}>
                      {TYPE_LABELS[op.type]}
                    </span>
                  </td>
                  <td>{formatMoney(op.price)}</td>
                  <td>{formatMoney(op.amount)}</td>
                  <td>{formatShares(op.shares)}</td>
                  <td>{formatShares(op.totalShares)}</td>
                  <td>{formatMoney(op.totalInvested)}</td>
                  <td className="history-note">{op.note ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}