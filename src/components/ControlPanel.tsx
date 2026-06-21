import type { StrategyId } from "../types";
import { STRATEGIES, STRATEGY_ORDER } from "../strategies";

export interface BacktestSettings {
  startDate: string;
  periods: number; // 投资期数（月）
  amountPerPeriod: number;
  enabledStrategies: StrategyId[];
  maWindow: number;
  maMultiplier: number;
  rsiWindow: number;
  valueGrowthRate: number;
}

interface Props {
  settings: BacktestSettings;
  onChange: (s: BacktestSettings) => void;
  dateRange: { min: string; max: string };
  maxPeriods: number; // 在当前起点下可选的最大期数
  startDateOptions: string[]; // 可选起始月份
}

export function ControlPanel({
  settings,
  onChange,
  maxPeriods,
  startDateOptions,
}: Props) {
  const update = <K extends keyof BacktestSettings>(
    key: K,
    value: BacktestSettings[K],
  ) => onChange({ ...settings, [key]: value });

  const toggleStrategy = (id: StrategyId) => {
    const set = new Set(settings.enabledStrategies);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    // 保持固定顺序
    const next = STRATEGY_ORDER.filter((s) => set.has(s));
    update("enabledStrategies", next);
  };

  return (
    <div className="control-panel">
      <div className="control-row">
        <label className="control-item">
          <span className="control-label">定投起始月份</span>
          <select
            value={settings.startDate}
            onChange={(e) => update("startDate", e.target.value)}
          >
            {startDateOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>

        <label className="control-item">
          <span className="control-label">
            投资时长（{settings.periods} 个月 /{" "}
            {(settings.periods / 12).toFixed(1)} 年）
          </span>
          <input
            type="range"
            min={6}
            max={Math.max(6, maxPeriods)}
            step={1}
            value={Math.min(settings.periods, maxPeriods)}
            onChange={(e) => update("periods", Number(e.target.value))}
          />
        </label>

        <label className="control-item">
          <span className="control-label">
            每期投入金额（{settings.amountPerPeriod} 元）
          </span>
          <input
            type="range"
            min={100}
            max={10000}
            step={100}
            value={settings.amountPerPeriod}
            onChange={(e) => update("amountPerPeriod", Number(e.target.value))}
          />
        </label>
      </div>

      <div className="control-row">
        <label className="control-item">
          <span className="control-label">均线窗口（{settings.maWindow}月）</span>
          <input
            type="range"
            min={3}
            max={24}
            step={1}
            value={settings.maWindow}
            onChange={(e) => update("maWindow", Number(e.target.value))}
          />
        </label>
        <label className="control-item">
          <span className="control-label">
            均线偏离放大系数（{settings.maMultiplier}）
          </span>
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.1}
            value={settings.maMultiplier}
            onChange={(e) => update("maMultiplier", Number(e.target.value))}
          />
        </label>
        <label className="control-item">
          <span className="control-label">RSI窗口（{settings.rsiWindow}月）</span>
          <input
            type="range"
            min={6}
            max={24}
            step={1}
            value={settings.rsiWindow}
            onChange={(e) => update("rsiWindow", Number(e.target.value))}
          />
        </label>
        <label className="control-item">
          <span className="control-label">
            价值平均目标月增（{settings.valueGrowthRate} 元）
          </span>
          <input
            type="range"
            min={100}
            max={10000}
            step={100}
            value={settings.valueGrowthRate}
            onChange={(e) => update("valueGrowthRate", Number(e.target.value))}
          />
        </label>
      </div>

      <div className="control-row strategy-toggles">
        <span className="control-label">启用策略：</span>
        {STRATEGY_ORDER.map((id) => (
          <label key={id} className="strategy-chip">
            <input
              type="checkbox"
              checked={settings.enabledStrategies.includes(id)}
              onChange={() => toggleStrategy(id)}
            />
            <span>
              <strong>{STRATEGIES[id].name}</strong>
              <small>{STRATEGIES[id].description}</small>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
