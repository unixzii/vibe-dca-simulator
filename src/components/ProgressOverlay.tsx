import type { RollingProgress } from '../simulator/rollingBacktest'

interface ProgressOverlayProps {
  progress: RollingProgress
  onCancel: () => void
}

export function ProgressOverlay({ progress, onCancel }: ProgressOverlayProps) {
  return (
    <div className="progress-overlay">
      <div className="progress-card">
        <h3>滚动回测计算中</h3>
        <p className="progress-strategy">
          正在计算策略：{progress.currentStrategy}
        </p>
        <div className="progress-bar-track">
          <div
            className="progress-bar-fill"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <p className="progress-detail">
          {progress.completed} / {progress.total} 次模拟（{progress.percent}%）
        </p>
        <button type="button" className="progress-cancel" onClick={onCancel}>
          取消
        </button>
      </div>
    </div>
  )
}