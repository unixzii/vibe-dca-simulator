import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format, parseISO } from 'date-fns'
import type { SimulationResult } from '../types'
import { getStrategyColor } from './ResultsSummary'
import { ChartTooltip, formatMoney } from './ChartTooltip'
import { PriceLine, PriceYAxis } from './PriceLineOverlay'

interface ChartsProps {
  results: SimulationResult[]
  tickerLabel: string
}

interface ChartRow {
  date: string
  price: number
  [key: string]: number | string
}

function buildChartData(results: SimulationResult[]): ChartRow[] {
  if (results.length === 0) return []

  const dateMap = new Map<string, ChartRow>()

  for (const result of results) {
    const key = result.config.id
    for (const point of result.points) {
      if (!dateMap.has(point.date)) {
        dateMap.set(point.date, { date: point.date, price: point.price })
      }
      const row = dateMap.get(point.date)!
      row.price = point.price
      row[`${key}_value`] = point.portfolioValue
      row[`${key}_invested`] = point.invested
      row[`${key}_return`] = point.returnPct
    }
  }

  return Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function sampleData(data: ChartRow[]): ChartRow[] {
  if (data.length <= 120) return data
  const step = Math.ceil(data.length / 120)
  return data.filter((_, i) => i % step === 0 || i === data.length - 1)
}

export function Charts({ results, tickerLabel }: ChartsProps) {
  if (results.length === 0) return null

  const chartData = sampleData(buildChartData(results))
  const priceLineName = `${tickerLabel} 价格`

  const tooltipProps = {
    tickerLabel,
    priceKey: 'price' as const,
    dateLabel: '日期',
  }

  return (
    <section className="charts-section">
      <div className="panel chart-panel">
        <h2>组合市值走势</h2>
        <p className="panel-desc">虚线为同期标的收盘价（右轴）</p>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={360}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={(d) => format(parseISO(String(d)), 'yyyy/MM')}
                minTickGap={40}
                stroke="#64748b"
                fontSize={12}
              />
              <YAxis
                yAxisId="main"
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                stroke="#64748b"
                fontSize={12}
              />
              <PriceYAxis />
              <Tooltip
                content={
                  <ChartTooltip
                    {...tooltipProps}
                    formatEntry={(v) => formatMoney(v)}
                  />
                }
              />
              <Legend />
              {results.map((result, index) => (
                <Line
                  key={result.config.id}
                  yAxisId="main"
                  type="monotone"
                  dataKey={`${result.config.id}_value`}
                  name={result.config.name}
                  stroke={getStrategyColor(index)}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
              <PriceLine name={priceLineName} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel chart-panel">
        <h2>累计投入 vs 组合市值</h2>
        <p className="panel-desc">虚线为同期标的收盘价（右轴）</p>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={360}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={(d) => format(parseISO(String(d)), 'yyyy/MM')}
                minTickGap={40}
                stroke="#64748b"
                fontSize={12}
              />
              <YAxis
                yAxisId="main"
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                stroke="#64748b"
                fontSize={12}
              />
              <PriceYAxis />
              <Tooltip
                content={
                  <ChartTooltip
                    {...tooltipProps}
                    formatEntry={(v) => formatMoney(v)}
                  />
                }
              />
              <Legend />
              {results.map((result, index) => (
                <Area
                  key={`inv-${result.config.id}`}
                  yAxisId="main"
                  type="monotone"
                  dataKey={`${result.config.id}_invested`}
                  name={`${result.config.name} 投入`}
                  stroke={getStrategyColor(index)}
                  fill={getStrategyColor(index)}
                  fillOpacity={0.1}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                />
              ))}
              {results.map((result, index) => (
                <Area
                  key={`val-${result.config.id}`}
                  yAxisId="main"
                  type="monotone"
                  dataKey={`${result.config.id}_value`}
                  name={`${result.config.name} 市值`}
                  stroke={getStrategyColor(index)}
                  fill={getStrategyColor(index)}
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
              ))}
              <PriceLine name={priceLineName} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel chart-panel">
        <h2>收益率走势</h2>
        <p className="panel-desc">虚线为同期标的收盘价（右轴）</p>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={(d) => format(parseISO(String(d)), 'yyyy/MM')}
                minTickGap={40}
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
                    {...tooltipProps}
                    formatEntry={(v, name) =>
                      name.includes('价格') ? formatMoney(v) : `${v.toFixed(2)}%`
                    }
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
                  strokeWidth={2}
                  dot={false}
                />
              ))}
              <PriceLine name={priceLineName} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel chart-panel">
        <h2>标的价格走势</h2>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={(d) => format(parseISO(String(d)), 'yyyy/MM')}
                minTickGap={40}
                stroke="#64748b"
                fontSize={12}
              />
              <YAxis
                tickFormatter={(v) => `$${v}`}
                stroke="#64748b"
                fontSize={12}
                domain={['auto', 'auto']}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    {...tooltipProps}
                    formatEntry={(v) => formatMoney(v)}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="price"
                name={`${tickerLabel} 收盘价`}
                stroke="#6366f1"
                fill="#6366f1"
                fillOpacity={0.15}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}