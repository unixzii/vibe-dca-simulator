import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";
import type { BacktestResult, StrategyId } from "../types";
import { STRATEGIES, STRATEGY_ORDER } from "../strategies";

interface Props {
  results: Partial<Record<StrategyId, BacktestResult>>;
  enabled: StrategyId[];
}

const COLORS: Record<StrategyId, string> = {
  dca: "#2563eb",
  ma: "#16a34a",
  value: "#db2777",
  rsi: "#ea580c",
};

// 单次回测市值曲线图：各策略市值 + 成本基准线
export function EquityChart({ results, enabled }: Props) {
  // 以最长 equityCurve 为时间轴对齐
  const allDates = new Set<string>();
  for (const id of enabled) {
    const r = results[id];
    if (r) r.equityCurve.forEach((e) => allDates.add(e.date));
  }
  const dates = Array.from(allDates).sort();

  const data = dates.map((date) => {
    const row: Record<string, number | string | null> = { date };
    for (const id of enabled) {
      const r = results[id];
      const pt = r?.equityCurve.find((e) => e.date === date);
      row[id] = pt ? Math.round(pt.value) : null;
    }
    // 用第一个启用策略的成本线作为投入成本基准
    const first = enabled[0];
    const costPt = results[first]?.equityCurve.find((e) => e.date === date);
    row.cost = costPt ? Math.round(costPt.cost) : null;
    return row;
  });

  return (
    <div className="chart-card">
      <h3>单次回测 · 累计市值 vs 投入成本</h3>
      <ResponsiveContainer width="100%" height={340}>
        <LineChart data={data} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="date" fontSize={11} tickMargin={8} />
          <YAxis
            fontSize={11}
            tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
            width={50}
          />
          <Tooltip
            formatter={(value: number, name: string) => {
              if (value == null) return ["-", name];
              return [`${value.toLocaleString()} 元`, name];
            }}
          />
          <Legend formatter={(v) => STRATEGIES[v as StrategyId]?.name ?? v} />
          {enabled.map((id) => (
            <Line
              key={id}
              type="monotone"
              dataKey={id}
              stroke={COLORS[id]}
              strokeWidth={2}
              dot={false}
              connectNulls
              name={id}
            />
          ))}
          <Line
            type="monotone"
            dataKey="cost"
            stroke="#9ca3af"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            dot={false}
            connectNulls
            name="投入成本(基准)"
          />
          <ReferenceLine y={0} stroke="#9ca3af" />
        </LineChart>
      </ResponsiveContainer>
      <div className="metric-summary">
        {enabled.map((id) => {
          const r = results[id];
          if (!r) return null;
          return (
            <div key={id} className="metric-chip" style={{ borderColor: COLORS[id] }}>
              <div className="metric-name">{STRATEGIES[id].name}</div>
              <div className="metric-row">
                <span>总收益</span>
                <strong className={r.totalReturnPct >= 0 ? "pos" : "neg"}>
                  {r.totalReturnPct.toFixed(1)}%
                </strong>
              </div>
              <div className="metric-row">
                <span>年化(XIRR)</span>
                <strong className={(r.xirr ?? 0) >= 0 ? "pos" : "neg"}>
                  {r.xirr != null ? `${r.xirr.toFixed(1)}%` : "—"}
                </strong>
              </div>
              <div className="metric-row">
                <span>最大回撤</span>
                <strong className="neg">{r.maxDrawdownPct.toFixed(1)}%</strong>
              </div>
              <div className="metric-row">
                <span>期末市值</span>
                <strong>{Math.round(r.finalValue).toLocaleString()}</strong>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { STRATEGY_ORDER };
