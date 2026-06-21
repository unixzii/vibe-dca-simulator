import { Line, YAxis } from 'recharts'

export const PRICE_COLOR = '#6366f1'

interface PriceYAxisProps {
  dataKey?: string
}

export function PriceYAxis({ dataKey: _dataKey = 'price' }: PriceYAxisProps) {
  return (
    <YAxis
      yAxisId="price"
      orientation="right"
      tickFormatter={(v) => `$${Number(v).toFixed(0)}`}
      stroke={PRICE_COLOR}
      fontSize={11}
      width={52}
      tickLine={false}
      axisLine={{ stroke: '#c7d2fe' }}
    />
  )
}

interface PriceLineProps {
  name: string
  dataKey?: string
}

export function PriceLine({ name, dataKey = 'price' }: PriceLineProps) {
  return (
    <Line
      yAxisId="price"
      type="monotone"
      dataKey={dataKey}
      name={name}
      stroke={PRICE_COLOR}
      strokeWidth={1.5}
      strokeDasharray="6 4"
      dot={false}
      legendType="line"
      activeDot={{ r: 3, fill: PRICE_COLOR }}
    />
  )
}