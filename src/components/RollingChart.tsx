import {
  Bar,
  CartesianGrid,
  Legend,
  Line,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RollingResult, StrategyId } from "../types";
import { STRATEGIES, STRATEGY_ORDER } from "../strategies";

interface Props {
  results: Partial<Record<StrategyId, RollingResult>>;
  enabled: StrategyId[];
}

const COLORS: Record<StrategyId, string> = {
  dca: "#2563eb",
  ma: "#16a34a",
  value: "#db2777",
  rsi: "#ea580c",
};

// 滚动回测图：固定投资时长下，各策略在不同起点的总收益率%。
// 用柱状展示 DCA 的各起点收益（基准），叠加其他策略折线对比；
// 标注每个策略的 max/min 起点。
export function RollingChart({ results, enabled }: Props) {
  // 以 DCA（或第一个启用策略）的起点为横轴
  const baseId = enabled.find((id) => results[id]) ?? enabled[0];
  const base = results[baseId];
  if (!base) return null;

  const data = base.startDates.map((date, i) => {
    const row: Record<string, number | string | null> = { date };
    for (const id of enabled) {
      const r = results[id];
      row[id] = r ? Number(r.totalReturnPcts[i]?.toFixed(1)) : null;
    }
    return row;
  });

  return (
    <div className="chart-card">
      <h3>
        滚动回测 · 固定投资时长下不同起点的总收益率%
        <small>
          （{enabled.length} 个策略，共 {base.startDates.length} 个起点）
        </small>
      </h3>
      <ResponsiveContainer width="100%" height={340}>
        <ComposedChart data={data} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="date" fontSize={10} tickMargin={8} interval="preserveStartEnd" />
          <YAxis
            fontSize={11}
            tickFormatter={(v) => `${v}%`}
            width={50}
          />
          <Tooltip
            formatter={(value: number, name: string) => [`${value}%`, STRATEGIES[name as StrategyId]?.name ?? name]}
            labelFormatter={(l) => `起点: ${l}`}
          />
          <Legend formatter={(v) => STRATEGIES[v as StrategyId]?.name ?? v} />
          <ReferenceLine y={0} stroke="#6b7280" />

          {/* 基准策略用柱状 */}
          <Bar dataKey={baseId} fill={COLORS[baseId]} opacity={0.35} name={baseId} />
          {/* 其他策略用折线 */}
          {enabled
            .filter((id) => id !== baseId)
            .map((id) => (
              <Line
                key={id}
                type="monotone"
                dataKey={id}
                stroke={COLORS[id]}
                strokeWidth={2}
                dot={false}
                name={id}
              />
            ))}
        </ComposedChart>
      </ResponsiveContainer>

      <div className="rolling-summary">
        {enabled.map((id) => {
          const r = results[id];
          if (!r) return null;
          return (
            <div key={id} className="metric-chip" style={{ borderColor: COLORS[id] }}>
              <div className="metric-name">{STRATEGIES[id].name}</div>
              <div className="metric-row">
                <span>最高收益</span>
                <strong className="pos">
                  {r.maxReturn.toFixed(1)}%
                  <small> @ {r.startDates[r.maxIndex]}</small>
                </strong>
              </div>
              <div className="metric-row">
                <span>最低收益</span>
                <strong className="neg">
                  {r.minReturn.toFixed(1)}%
                  <small> @ {r.startDates[r.minIndex]}</small>
                </strong>
              </div>
              <div className="metric-row">
                <span>中位数</span>
                <strong>{r.medianReturn.toFixed(1)}%</strong>
              </div>
            </div>
          );
        })}
      </div>
      <p className="chart-hint">
        💡 柱状为基准策略（{STRATEGIES[baseId].name}）各起点收益，折线为其余策略对比。
        最高/最低收益点已在下方摘要标注对应起点，可在操作明细 Tab 中选择该起点查看具体操作。
      </p>
    </div>
  );
}

export { STRATEGY_ORDER };
