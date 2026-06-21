import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ControlPanel, type BacktestSettings } from "./components/ControlPanel";
import { EquityChart } from "./components/EquityChart";
import { RollingChart } from "./components/RollingChart";
import { OperationsTable } from "./components/OperationsTable";
import { NASDAQ_MONTHLY, getPriceSeries } from "./data/nasdaq";
import { STRATEGIES, STRATEGY_ORDER } from "./strategies";
import { singleBacktest } from "./backtest/single";
import { rollingBacktest } from "./backtest/rolling";
import type { BacktestResult, RollingResult, StrategyId } from "./types";
import "./styles.css";

const DATE_RANGE = {
  min: NASDAQ_MONTHLY[0].date,
  max: NASDAQ_MONTHLY[NASDAQ_MONTHLY.length - 1].date,
};

const DEFAULT_SETTINGS: BacktestSettings = {
  startDate: "2010-01",
  periods: 60, // 5 年
  amountPerPeriod: 1000,
  enabledStrategies: ["dca", "ma", "value", "rsi"],
  maWindow: 12,
  maMultiplier: 1.5,
  rsiWindow: 12,
  valueGrowthRate: 1000,
};

const COLORS: Record<StrategyId, string> = {
  dca: "#2563eb",
  ma: "#16a34a",
  value: "#db2777",
  rsi: "#ea580c",
};

export default function App() {
  const [settings, setSettings] = useState<BacktestSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<StrategyId>("dca");
  // 滚动模式下，每个策略当前选中的起点索引
  const [rollingSelection, setRollingSelection] = useState<
    Record<StrategyId, number>
  >({ dca: 0, ma: 0, value: 0, rsi: 0 });

  // 可选起始月份：所有能容纳 periods 期的起点
  const startDateOptions = useMemo(() => {
    const max = NASDAQ_MONTHLY.length - settings.periods;
    return NASDAQ_MONTHLY.slice(0, Math.max(0, max + 1)).map((p) => p.date);
  }, [settings.periods]);

  // 当前起始月份对应的索引
  const startIndex = useMemo(() => {
    const idx = NASDAQ_MONTHLY.findIndex((p) => p.date === settings.startDate);
    return idx < 0 ? 0 : idx;
  }, [settings.startDate]);

  const maxPeriods = NASDAQ_MONTHLY.length - startIndex;

  // 有效期数：不超过到数据末尾的剩余期数
  const effectivePeriods = Math.min(settings.periods, maxPeriods);

  // 单次回测结果（所有启用策略）
  const singleResults = useMemo(() => {
    const out: Partial<Record<StrategyId, BacktestResult>> = {};
    for (const id of settings.enabledStrategies) {
      out[id] = singleBacktest(NASDAQ_MONTHLY, startIndex, effectivePeriods, id, {
        amountPerPeriod: settings.amountPerPeriod,
        periods: effectivePeriods,
        maWindow: settings.maWindow,
        maMultiplier: settings.maMultiplier,
        rsiWindow: settings.rsiWindow,
        valueGrowthRate: settings.valueGrowthRate,
      });
    }
    return out;
  }, [settings, startIndex, effectivePeriods]);

  // 滚动回测结果（所有启用策略）—— 固定 effectivePeriods 期，所有合法起点滑动
  const rollingResults = useMemo(() => {
    // 滚动用全集价格，不受单次起点限制
    const prices = getPriceSeries();
    const out: Partial<Record<StrategyId, RollingResult>> = {};
    for (const id of settings.enabledStrategies) {
      out[id] = rollingBacktest(prices, effectivePeriods, id, {
        amountPerPeriod: settings.amountPerPeriod,
        periods: effectivePeriods,
        maWindow: settings.maWindow,
        maMultiplier: settings.maMultiplier,
        rsiWindow: settings.rsiWindow,
        valueGrowthRate: settings.valueGrowthRate,
      });
    }
    return out;
  }, [settings, effectivePeriods]);

  // 当前 Tab 策略的滚动选中结果
  const activeRolling = rollingResults[activeTab];
  const activeRollingIdx =
    rollingSelection[activeTab] ?? activeRolling?.maxIndex ?? 0;
  const activeRollingResult = activeRolling?.results[activeRollingIdx];

  // 确保活动 tab 是启用策略
  const safeActiveTab = settings.enabledStrategies.includes(activeTab)
    ? activeTab
    : settings.enabledStrategies[0] ?? "dca";

  return (
    <div className="app">
      <header className="app-header">
        <h1>📈 美股纳指定投模拟器</h1>
        <p>
          基于 NASDAQ 综合指数（IXIC）{DATE_RANGE.min} ~ {DATE_RANGE.max} 月线数据，
          回测 4 种定投策略 · 支持单次回测与滚动回测对比不同起点的收益极值
        </p>
      </header>

      <ControlPanel
        settings={settings}
        onChange={setSettings}
        dateRange={DATE_RANGE}
        maxPeriods={maxPeriods}
        startDateOptions={startDateOptions}
      />

      <div className="charts-grid">
        <EquityChart results={singleResults} enabled={settings.enabledStrategies} />
        <RollingChart results={rollingResults} enabled={settings.enabledStrategies} />
      </div>

      {/* 滚动回测：各策略不同起点收益分布的小图 */}
      <div className="chart-card">
        <h3>各策略滚动回测收益分布（按起点）</h3>
        <div className="dist-grid">
          {settings.enabledStrategies.map((id) => {
            const r = rollingResults[id];
            if (!r) return null;
            const data = r.startDates.map((d, i) => ({
              date: d,
              ret: Number(r.totalReturnPcts[i].toFixed(1)),
            }));
            return (
              <div key={id} className="dist-item">
                <div className="dist-title" style={{ color: COLORS[id] }}>
                  {STRATEGIES[id].name}
                </div>
                <ResponsiveContainer width="100%" height={160}>
                  <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                    <XAxis dataKey="date" fontSize={9} interval="preserveStartEnd" />
                    <YAxis fontSize={9} tickFormatter={(v) => `${v}%`} width={38} />
                    <Tooltip formatter={(v: number) => [`${v}%`, "总收益率"]} labelFormatter={(l) => `起点 ${l}`} />
                    <ReferenceLine y={0} stroke="#9ca3af" />
                    <Line type="monotone" dataKey="ret" stroke={COLORS[id]} strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
                <div className="dist-stats">
                  <span className="pos">↑{r.maxReturn.toFixed(0)}%</span>
                  <span className="neg">↓{r.minReturn.toFixed(0)}%</span>
                  <span>中位 {r.medianReturn.toFixed(0)}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 操作明细 Tab */}
      <div className="chart-card">
        <h3>历史操作明细</h3>
        <div className="tabs">
          {STRATEGY_ORDER.filter((id) =>
            settings.enabledStrategies.includes(id),
          ).map((id) => (
            <button
              key={id}
              className={`tab ${safeActiveTab === id ? "active" : ""}`}
              onClick={() => setActiveTab(id)}
              style={safeActiveTab === id ? { borderColor: COLORS[id] } : {}}
            >
              {STRATEGIES[id].name}
            </button>
          ))}
        </div>

        {/* 滚动模式：选择起始时间 */}
        {activeRolling && (
          <div className="rolling-selector">
            <label>
              选择滚动起点查看操作明细：
              <select
                value={activeRollingIdx}
                onChange={(e) =>
                  setRollingSelection((prev) => ({
                    ...prev,
                    [safeActiveTab]: Number(e.target.value),
                  }))
                }
              >
                {activeRolling.startDates.map((d, i) => {
                  const ret = activeRolling.totalReturnPcts[i];
                  const tag =
                    i === activeRolling.maxIndex
                      ? " 🏆最高"
                      : i === activeRolling.minIndex
                        ? " 📉最低"
                        : "";
                  return (
                    <option key={d} value={i}>
                      {d} ~ {activeRolling.results[i].endDate}（{ret.toFixed(1)}%）{tag}
                    </option>
                  );
                })}
              </select>
            </label>
            <span className="rolling-hint">
              共 {activeRolling.startDates.length} 个起点 · 🏆=最高收益 📉=最低收益
            </span>
          </div>
        )}

        {activeRollingResult ? (
          <OperationsTable
            result={activeRollingResult}
            strategyName={STRATEGIES[safeActiveTab].name}
          />
        ) : (
          singleResults[safeActiveTab] && (
            <OperationsTable
              result={singleResults[safeActiveTab]!}
              strategyName={STRATEGIES[safeActiveTab].name}
            />
          )
        )}
      </div>

      <footer className="app-footer">
        <p>
          数据为 NASDAQ 综合指数月线收盘价，用于策略对比演示。
          XIRR 用牛顿迭代法计算；滚动回测固定投资时长下逐月滑动起点。
        </p>
      </footer>
    </div>
  );
}
