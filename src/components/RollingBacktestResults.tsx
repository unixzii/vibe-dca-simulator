import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format, parseISO } from 'date-fns'
import type { RollingBacktestResult, RollingScanStep } from '../types'
import { getStrategyColor } from './ResultsSummary'
import { ChartTooltip, formatMoney } from './ChartTooltip'
import { PriceLine, PriceYAxis } from './PriceLineOverlay'

const SCAN_STEP_LABELS: Record<RollingScanStep, string> = {
  daily: '每个交易日',
  weekly: '每周',
  monthly: '每月',
}

interface RollingBacktestResultsProps {
  results: RollingBacktestResult[]
  durationYears: number
  scanStep: RollingScanStep
  tickerLabel: string
}

function formatPct(value: number): string {
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

function samplePoints<T extends { startDate: string }>(data: T[]): T[] {
  if (data.length <= 150) return data
  const step = Math.ceil(data.length / 150)
  return data.filter((_, i) => i % step === 0 || i === data.length - 1)
}

export function RollingBacktestResults({
  results,
  durationYears,
  scanStep,
  tickerLabel,
}: RollingBacktestResultsProps) {
  if (results.length === 0) return null

  interface RollingChartRow {
    startDate: string
    endDate: string
    price: number
    endPrice: number
    [key: string]: number | string
  }

  const chartData = samplePoints<RollingChartRow>(
    results[0].points.map((p) => {
      const row: RollingChartRow = {
        startDate: p.startDate,
        endDate: p.endDate,
        price: p.startPrice,
        endPrice: p.endPrice,
      }
      for (const r of results) {
        const point = r.points.find((pt) => pt.startDate === p.startDate)
        row[`${r.config.id}_return`] = point?.totalReturnPct ?? 0
      }
      return row
    }),
  )

  return (
    <section className="rolling-section">
      <div className="panel rolling-intro">
        <h2>固定时长滚动回测</h2>
        <p>
          按 <strong>{SCAN_STEP_LABELS[scanStep]}</strong> 步长取起点，各模拟{' '}
          <strong>{durationYears} 年</strong>定投，统计收益率的最大值与最小值。
        </p>
      </div>

      <div className="rolling-grid">
        {results.map((result, index) => (
          <article
            key={result.config.id}
            className="panel rolling-card"
            style={{ borderTopColor: getStrategyColor(index) }}
          >
            <header className="rolling-card-header">
              <span
                className="color-dot"
                style={{ background: getStrategyColor(index) }}
              />
              <h3>{result.config.name}</h3>
              <span className="rolling-sample-count">
                {result.points.length} 个起点
              </span>
            </header>

            <div className="rolling-extremes">
              <div className="extreme-box best">
                <span className="extreme-label">最佳起点</span>
                <span className="extreme-date">{result.best.startDate}</span>
                <span className="extreme-price">
                  起点价格 {formatMoney(result.best.startPrice)}
                </span>
                <span className="extreme-return positive">
                  {formatPct(result.best.totalReturnPct)}
                </span>
                <span className="extreme-detail">
                  期末 {formatMoney(result.best.finalValue)} · 期末价{' '}
                  {formatMoney(result.best.endPrice)}
                </span>
              </div>

              <div className="extreme-box worst">
                <span className="extreme-label">最差起点</span>
                <span className="extreme-date">{result.worst.startDate}</span>
                <span className="extreme-price">
                  起点价格 {formatMoney(result.worst.startPrice)}
                </span>
                <span className="extreme-return negative">
                  {formatPct(result.worst.totalReturnPct)}
                </span>
                <span className="extreme-detail">
                  期末 {formatMoney(result.worst.finalValue)} · 期末价{' '}
                  {formatMoney(result.worst.endPrice)}
                </span>
              </div>
            </div>

            <div className="rolling-stats">
              <div>
                <span className="metric-label">平均收益</span>
                <span
                  className={`metric-value ${result.avgReturnPct >= 0 ? 'positive' : 'negative'}`}
                >
                  {formatPct(result.avgReturnPct)}
                </span>
              </div>
              <div>
                <span className="metric-label">中位数收益</span>
                <span
                  className={`metric-value ${result.medianReturnPct >= 0 ? 'positive' : 'negative'}`}
                >
                  {formatPct(result.medianReturnPct)}
                </span>
              </div>
              <div>
                <span className="metric-label">收益极差</span>
                <span className="metric-value">
                  {formatPct(
                    result.best.totalReturnPct - result.worst.totalReturnPct,
                  )}
                </span>
              </div>
              <div>
                <span className="metric-label">正收益占比</span>
                <span className="metric-value">
                  {(
                    (result.points.filter((p) => p.totalReturnPct > 0).length /
                      result.points.length) *
                    100
                  ).toFixed(1)}
                  %
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="panel chart-panel">
        <h2>不同起点收益率分布</h2>
        <p className="panel-desc">
          左轴为 {durationYears} 年期末收益率，右轴虚线为各起点当日标的收盘价。
        </p>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={380}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="startDate"
                tickFormatter={(d) => format(parseISO(String(d)), 'yyyy/MM')}
                minTickGap={50}
                stroke="#64748b"
                fontSize={12}
              />
              <YAxis
                yAxisId="main"
                tickFormatter={(v) => `${v}%`}
                stroke="#64748b"
                fontSize={12}
              />
              <PriceYAxis />
              <Tooltip
                content={
                  <ChartTooltip
                    tickerLabel={tickerLabel}
                    priceKey="price"
                    endPriceKey="endPrice"
                    dateLabel="起点日期"
                    formatEntry={(v) => `${v.toFixed(2)}%`}
                  />
                }
              />
              <Legend />
              {results.map((result, index) => (
                <Line
                  key={result.config.id}
                  yAxisId="main"
                  type="monotone"
                  dataKey={`${result.config.id}_return`}
                  name={result.config.name}
                  stroke={getStrategyColor(index)}
                  strokeWidth={1.5}
                  dot={false}
                  connectNulls
                />
              ))}
              <PriceLine name={`${tickerLabel} 起点价格`} />
              {results.map((result, index) => (
                <ReferenceDot
                  key={`best-${result.config.id}`}
                  x={result.best.startDate}
                  y={result.best.totalReturnPct}
                  r={6}
                  fill={getStrategyColor(index)}
                  stroke="#fff"
                  strokeWidth={2}
                />
              ))}
              {results.map((result, index) => (
                <ReferenceDot
                  key={`worst-${result.config.id}`}
                  x={result.worst.startDate}
                  y={result.worst.totalReturnPct}
                  r={6}
                  fill="#fff"
                  stroke={getStrategyColor(index)}
                  strokeWidth={2}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}