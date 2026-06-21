import type { AppConfig, Frequency, RollingScanStep, Ticker } from '../types'
import { getTickerLabel } from '../data/fetchPrices'

interface ConfigPanelProps {
  params: AppConfig
  onChange: (patch: Partial<AppConfig>) => void
}

const TICKERS: Ticker[] = ['QQQ', 'ONEQ', '^IXIC']

export function ConfigPanel({ params, onChange }: ConfigPanelProps) {
  return (
    <section className="panel config-panel">
      <h2>模拟参数</h2>

      <div className="mode-switch">
        <button
          type="button"
          className={params.mode === 'single' ? 'active' : ''}
          onClick={() => onChange({ mode: 'single' })}
        >
          单次模拟
        </button>
        <button
          type="button"
          className={params.mode === 'rolling' ? 'active' : ''}
          onClick={() => onChange({ mode: 'rolling' })}
        >
          滚动回测
        </button>
      </div>

      <div className="config-grid">
        <label>
          标的
          <select
            value={params.ticker}
            onChange={(e) => onChange({ ticker: e.target.value as Ticker })}
          >
            {TICKERS.map((t) => (
              <option key={t} value={t}>
                {getTickerLabel(t)}
              </option>
            ))}
          </select>
        </label>

        {params.mode === 'single' ? (
          <>
            <label>
              开始日期
              <input
                type="date"
                value={params.startDate}
                onChange={(e) => onChange({ startDate: e.target.value })}
              />
            </label>

            <label>
              结束日期
              <input
                type="date"
                value={params.endDate}
                onChange={(e) => onChange({ endDate: e.target.value })}
              />
            </label>
          </>
        ) : (
          <>
            <label>
              投资时长 (年)
              <input
                type="number"
                min={1}
                max={30}
                step={1}
                value={params.durationYears}
                onChange={(e) =>
                  onChange({ durationYears: Number(e.target.value) })
                }
              />
            </label>

            <label>
              最早起点
              <input
                type="date"
                value={params.scanStartDate}
                onChange={(e) => onChange({ scanStartDate: e.target.value })}
              />
            </label>

            <label>
              最晚起点
              <input
                type="date"
                value={params.scanEndDate}
                onChange={(e) => onChange({ scanEndDate: e.target.value })}
              />
            </label>

            <label>
              起点步长
              <select
                value={params.scanStep}
                onChange={(e) =>
                  onChange({ scanStep: e.target.value as RollingScanStep })
                }
              >
                <option value="monthly">每月（推荐，速度快）</option>
                <option value="weekly">每周</option>
                <option value="daily">每个交易日（最精确，较慢）</option>
              </select>
            </label>
          </>
        )}

        <label>
          定投频率
          <select
            value={params.frequency}
            onChange={(e) => onChange({ frequency: e.target.value as Frequency })}
          >
            <option value="weekly">每周</option>
            <option value="biweekly">每两周</option>
            <option value="monthly">每月</option>
          </select>
        </label>

        <label>
          初始资金 ($)
          <input
            type="number"
            min={0}
            step={100}
            value={params.initialInvestment}
            onChange={(e) =>
              onChange({ initialInvestment: Number(e.target.value) })
            }
          />
        </label>
      </div>

      {params.mode === 'rolling' && (
        <p className="config-hint">
          在扫描区间内按所选步长取起点，各模拟 {params.durationYears}{' '}
          年定投。步长越小越精确但计算量越大；大范围回测建议选「每月」。
        </p>
      )}
    </section>
  )
}