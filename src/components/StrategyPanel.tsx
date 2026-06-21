import type { StrategyConfig, StrategyType } from '../types'

const STRATEGY_META: Record<
  StrategyType,
  { label: string; description: string }
> = {
  'fixed-amount': {
    label: '固定金额定投',
    description: '每个周期投入固定美元金额',
  },
  'fixed-shares': {
    label: '固定股数定投',
    description: '每个周期买入固定股数',
  },
  'dip-buy': {
    label: '逢低加码',
    description: '价格从近期高点回撤超过阈值时加倍投入',
  },
  'value-averaging': {
    label: '价值平均策略',
    description: '使组合市值按目标节奏增长，低买高减',
  },
  'lump-sum': {
    label: '一次性投入',
    description: '起始日一次性全额买入，作为对比基准',
  },
}

interface StrategyPanelProps {
  strategies: StrategyConfig[]
  onChange: (strategies: StrategyConfig[]) => void
}

export function StrategyPanel({ strategies, onChange }: StrategyPanelProps) {
  const update = (id: string, patch: Partial<StrategyConfig>) => {
    onChange(strategies.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  return (
    <section className="panel strategy-panel">
      <h2>定投策略</h2>
      <p className="panel-desc">勾选并配置策略，模拟结束后可在图表中对比收益</p>
      <div className="strategy-list">
        {strategies.map((strategy) => {
          const meta = STRATEGY_META[strategy.type]
          return (
            <article
              key={strategy.id}
              className={`strategy-card ${strategy.enabled ? 'enabled' : ''}`}
            >
              <header className="strategy-header">
                <label className="strategy-toggle">
                  <input
                    type="checkbox"
                    checked={strategy.enabled}
                    onChange={(e) => update(strategy.id, { enabled: e.target.checked })}
                  />
                  <span>{meta.label}</span>
                </label>
              </header>
              <p className="strategy-desc">{meta.description}</p>

              {strategy.enabled && (
                <div
                  className={`strategy-fields${strategy.type === 'dip-buy' ? ' strategy-fields--grid' : ''}`}
                >
                  {(strategy.type === 'fixed-amount' ||
                    strategy.type === 'dip-buy' ||
                    strategy.type === 'lump-sum') && (
                    <label
                      className={
                        strategy.type === 'dip-buy' ? 'strategy-field-full' : undefined
                      }
                    >
                      {strategy.type === 'lump-sum' ? '投入金额 ($)' : '每期金额 ($)'}
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={strategy.amount}
                        onChange={(e) =>
                          update(strategy.id, { amount: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}

                  {strategy.type === 'fixed-shares' && (
                    <label>
                      每期股数
                      <input
                        type="number"
                        min={0.01}
                        step={0.1}
                        value={strategy.shares ?? 1}
                        onChange={(e) =>
                          update(strategy.id, { shares: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}

                  {strategy.type === 'dip-buy' && (
                    <>
                      <label>
                        回撤阈值 (%)
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={strategy.dipThreshold ?? 5}
                          onChange={(e) =>
                            update(strategy.id, {
                              dipThreshold: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label>
                        加码倍数
                        <input
                          type="number"
                          min={1}
                          max={5}
                          step={0.5}
                          value={strategy.dipMultiplier ?? 2}
                          onChange={(e) =>
                            update(strategy.id, {
                              dipMultiplier: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                    </>
                  )}

                  {strategy.type === 'value-averaging' && (
                    <label>
                      目标增长 ($/期)
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={strategy.targetGrowth ?? strategy.amount}
                        onChange={(e) =>
                          update(strategy.id, {
                            targetGrowth: Number(e.target.value),
                            amount: Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  )}
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}