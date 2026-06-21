import type { SimulationResult } from '../types'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

interface ResultsSummaryProps {
  results: SimulationResult[]
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatPct(value: number): string {
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

export function getStrategyColor(index: number): string {
  return COLORS[index % COLORS.length]
}

export function getStrategyColorById(
  strategyId: string,
  results: { config: { id: string } }[],
): string {
  const index = results.findIndex((r) => r.config.id === strategyId)
  return getStrategyColor(index >= 0 ? index : 0)
}

export function ResultsSummary({ results }: ResultsSummaryProps) {
  if (results.length === 0) return null

  const sorted = [...results].sort((a, b) => b.totalReturnPct - a.totalReturnPct)

  return (
    <section className="panel results-summary">
      <h2>收益概览</h2>
      <div className="summary-grid">
        {sorted.map((result) => {
          const color = getStrategyColorById(result.config.id, results)
          return (
          <article
            key={result.config.id}
            className="summary-card"
            style={{ borderTopColor: color }}
          >
            <header>
              <span
                className="color-dot"
                style={{ background: color }}
              />
              <h3>{result.config.name}</h3>
            </header>
            <div className="summary-metrics">
              <div>
                <span className="metric-label">总收益率</span>
                <span
                  className={`metric-value ${result.totalReturnPct >= 0 ? 'positive' : 'negative'}`}
                >
                  {formatPct(result.totalReturnPct)}
                </span>
              </div>
              <div>
                <span className="metric-label">期末市值</span>
                <span className="metric-value">{formatMoney(result.finalValue)}</span>
              </div>
              <div>
                <span className="metric-label">累计投入</span>
                <span className="metric-value">{formatMoney(result.totalInvested)}</span>
              </div>
              <div>
                <span className="metric-label">绝对收益</span>
                <span
                  className={`metric-value ${result.totalReturn >= 0 ? 'positive' : 'negative'}`}
                >
                  {formatMoney(result.totalReturn)}
                </span>
              </div>
              <div>
                <span className="metric-label">最大回撤</span>
                <span className="metric-value negative">
                  -{result.maxDrawdown.toFixed(2)}%
                </span>
              </div>
              <div>
                <span className="metric-label">买入次数</span>
                <span className="metric-value">{result.purchaseCount}</span>
              </div>
            </div>
          </article>
        )})}
      </div>
    </section>
  )
}