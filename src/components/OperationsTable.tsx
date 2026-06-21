import type { BacktestResult } from "../types";

interface Props {
  result: BacktestResult;
  strategyName: string;
}

// 操作明细表：展示某次回测的每期操作
export function OperationsTable({ result, strategyName }: Props) {
  const { operations, startDate, endDate } = result;
  return (
    <div className="ops-table-wrap">
      <div className="ops-header">
        <span>
          <strong>{strategyName}</strong> 操作明细
        </span>
        <span className="ops-range">
          {startDate} ~ {endDate}（共 {operations.length} 期）
        </span>
      </div>
      <div className="table-scroll">
        <table className="ops-table">
          <thead>
            <tr>
              <th>日期</th>
              <th>价格</th>
              <th>动作</th>
              <th>本期金额</th>
              <th>交易份额</th>
              <th>累计份额</th>
              <th>累计成本</th>
              <th>当时市值</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            {operations.map((op, i) => (
              <tr key={i} className={op.action}>
                <td>{op.date}</td>
                <td>{op.price.toFixed(2)}</td>
                <td>
                  <span className={`action-tag ${op.action}`}>
                    {op.action === "buy" ? "买入" : "卖出"}
                  </span>
                </td>
                <td className={op.amount >= 0 ? "pos" : "neg"}>
                  {op.amount >= 0 ? "+" : ""}
                  {Math.abs(op.amount).toFixed(0)}
                </td>
                <td className={op.shares >= 0 ? "pos" : "neg"}>
                  {op.shares >= 0 ? "+" : ""}
                  {op.shares.toFixed(3)}
                </td>
                <td>{op.sharesHeld.toFixed(3)}</td>
                <td>{Math.round(op.costBasis).toLocaleString()}</td>
                <td>{Math.round(op.marketValue).toLocaleString()}</td>
                <td className="note-cell">{op.note ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
