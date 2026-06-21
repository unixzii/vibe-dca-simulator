export function formatMoney(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)
}

interface TooltipEntry {
  color?: string
  name?: string | number
  value?: number | string
  dataKey?: string | number
  payload?: Record<string, number | string>
}

export interface ChartTooltipProps {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string | number
  tickerLabel: string
  priceKey?: string
  endPriceKey?: string
  formatEntry?: (value: number, name: string) => string
  dateLabel?: string
}

export function ChartTooltip({
  active,
  payload,
  label,
  tickerLabel,
  priceKey = 'price',
  endPriceKey,
  formatEntry,
  dateLabel = '日期',
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null

  const row = payload[0]?.payload
  const price = row?.[priceKey]
  const endPrice = endPriceKey ? row?.[endPriceKey] : undefined

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-date">
        {dateLabel}: {String(label ?? '')}
      </p>

      {typeof price === 'number' && (
        <p className="chart-tooltip-price">
          {tickerLabel} 收盘价: {formatMoney(price)}
        </p>
      )}

      {typeof endPrice === 'number' && (
        <p className="chart-tooltip-price chart-tooltip-price-secondary">
          期末收盘价: {formatMoney(endPrice)}
        </p>
      )}

      <ul className="chart-tooltip-entries">
        {payload
          .filter((entry: TooltipEntry) => entry.dataKey !== priceKey)
          .map((entry: TooltipEntry) => {
            if (entry.value == null || entry.name == null) return null
            const formatted = formatEntry
              ? formatEntry(Number(entry.value), String(entry.name))
              : String(entry.value)

            return (
              <li
                key={String(entry.dataKey ?? entry.name)}
                style={{ color: entry.color }}
              >
                <span>{entry.name}</span>
                <strong>{formatted}</strong>
              </li>
            )
          })}
      </ul>
    </div>
  )
}