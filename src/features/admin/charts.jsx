// Small accessible SVG/HTML charts in the CareWay palette. Categorical order is fixed (teal, blue, amber); red is reserved for alerts.
// Every chart has an aria-label and, where it carries more than a few numbers, a table view.
import { useState } from 'react'
import { Table2, ChartLine } from 'lucide-react'
import { cx } from '../../components/ui'

export const CAT = ['#0B8F83', '#2F6FB5', '#B7791F'] // validated: lightness band, chroma, CVD separation
export const TEAL = CAT[0], BLUE = CAT[1], AMBER = CAT[2], ALERT = '#C4572B'
const INK = '#21404D', MUTED = '#5E747B', GRID = '#E3ECEA'

export function Sparkline({ values, color = TEAL, w = 90, h = 28 }) {
  const v = values.filter((x) => x != null); if (v.length < 2) return null
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1
  const pts = v.map((x, i) => `${(i / (v.length - 1)) * (w - 4) + 2},${h - 3 - ((x - lo) / span) * (h - 8)}`).join(' ')
  return <svg width={w} height={h} aria-hidden><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

/** Line chart with crosshair + tooltip, keyboard-focusable points and a table view. data: [{label, value|null, today?}] */
export function LineChart({ data, fmt = (v) => v, color = TEAL, title, height = 230, zeroBase = false }) {
  const [hover, setHover] = useState(null)
  const [table, setTable] = useState(false)
  const W = 720, H = height, L = 46, R = 14, T = 14, B = 30
  const vals = data.map((d) => d.value).filter((v) => v != null)
  let lo = zeroBase ? 0 : Math.min(...vals), hi = Math.max(...vals)
  if (!zeroBase) { const pad = (hi - lo || hi || 1) * 0.18; lo = Math.max(0, lo - pad); hi += pad } else hi = hi * 1.1 || 1
  const x = (i) => L + (i / Math.max(1, data.length - 1)) * (W - L - R)
  const y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B)
  const pts = data.map((d, i) => (d.value == null ? null : [x(i), y(d.value)]))
  const path = pts.filter(Boolean).map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ')
  const ticks = [0, 1, 2, 3].map((k) => lo + ((hi - lo) * k) / 3)
  const h = hover != null ? data[hover] : null
  return (
    <div>
      <div className="mb-1 flex items-center justify-end">
        <button onClick={() => setTable(!table)} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-bold text-teal-700 hover:bg-teal-50">{table ? <ChartLine size={14} /> : <Table2 size={14} />}{table ? 'Chart view' : 'Table view'}</button>
      </div>
      {table ? (
        <table className="w-full text-left text-[13px]"><thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="py-1.5">Day</th><th>{title}</th></tr></thead><tbody>{data.map((d) => <tr key={d.label} className="border-b border-line/60"><td className="py-1.5 font-medium">{d.label}{d.today ? ' (today, live)' : ''}</td><td className="font-bold tabular-nums">{d.value == null ? '—' : fmt(d.value)}</td></tr>)}</tbody></table>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`${title} by day`} onMouseLeave={() => setHover(null)}>
            {ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" /><text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill={MUTED}>{fmt(t).replace(' min', '')}</text></g>)}
            <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            {data.map((d, i) => pts[i] && (
              <g key={i}>
                {hover === i && <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="#8FA6C8" strokeDasharray="3 3" />}
                <circle cx={pts[i][0]} cy={pts[i][1]} r={hover === i || d.today ? 5.5 : 3.5} fill={d.today ? '#fff' : color} stroke={d.today ? color : '#fff'} strokeWidth="2.5" />
                <rect x={x(i) - (W - L - R) / data.length / 2} y={T} width={(W - L - R) / data.length} height={H - T - B} fill="transparent" tabIndex={0} role="img" aria-label={`${d.label}: ${fmt(d.value)}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
              </g>
            ))}
            {data.map((d, i) => (i % Math.ceil(data.length / 7) === 0 || i === data.length - 1) && <text key={'l' + i} x={x(i)} y={H - 9} textAnchor="middle" fontSize="11" fill={MUTED}>{d.label}</text>)}
          </svg>
          {h && h.value != null && <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-xl bg-navy-900 px-3 py-2 text-[12.5px] font-semibold text-white shadow-xl" style={{ left: `${(x(hover) / W) * 100}%`, top: 0 }}><div className="text-[11.5px] opacity-70">{h.label}{h.today ? ' · today (live)' : ''}</div>{fmt(h.value)}</div>}
        </div>
      )}
    </div>
  )
}

/** Horizontal bars with direct value labels. items: [{label, value, sub?, color?}] */
export function Bars({ items, fmt = (v) => v, color = TEAL, empty = 'No data yet' }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  if (!items.length || items.every((i) => !i.value)) return <p className="py-6 text-center text-[13px] font-medium text-muted">{empty}</p>
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((it) => (
        <li key={it.label} className="grid grid-cols-[minmax(110px,150px)_1fr_auto] items-center gap-3 text-[13px]" title={`${it.label}: ${fmt(it.value)}`}>
          <span className="truncate font-semibold text-navy-800">{it.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-mist"><span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${(it.value / max) * 100}%`, background: it.color ?? color }} /></span>
          <span className="min-w-[44px] text-right font-bold tabular-nums text-navy-800">{fmt(it.value)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Donut with centre total and a legend that always carries the numbers (never colour alone). */
export function Donut({ items, label }) {
  const [on, setOn] = useState(null)
  const total = items.reduce((s, i) => s + i.value, 0) || 1, R = 52, C = 2 * Math.PI * R
  let acc = 0
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <svg viewBox="0 0 140 140" className="h-[150px] w-[150px] shrink-0" role="img" aria-label={label}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#EDF3F2" strokeWidth="18" />
        {items.map((it, i) => { const len = (it.value / total) * C, off = -acc; acc += len; return <circle key={it.label} cx="70" cy="70" r={R} fill="none" stroke={it.color ?? CAT[i]} strokeWidth={on === i ? 22 : 18} strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={off} transform="rotate(-90 70 70)" onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} /> })}
        <text x="70" y="68" textAnchor="middle" fontSize="20" fontWeight="800" fill={INK}>{on != null ? Math.round((items[on].value / total) * 100) + '%' : total.toLocaleString()}</text>
        <text x="70" y="86" textAnchor="middle" fontSize="10.5" fontWeight="600" fill={MUTED}>{on != null ? items[on].label : 'total'}</text>
      </svg>
      <ul className="flex w-full flex-col gap-2 text-[13.5px]">
        {items.map((it, i) => <li key={it.label} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} className={cx('flex items-center gap-2.5 rounded-lg px-2 py-1', on === i && 'bg-mist')}><i className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: it.color ?? CAT[i] }} /><span className="font-semibold text-navy-800">{it.label}</span><span className="ml-auto font-bold tabular-nums">{it.value.toLocaleString()}</span><span className="w-11 text-right font-medium tabular-nums text-muted">{Math.round((it.value / total) * 100)}%</span></li>)}
      </ul>
    </div>
  )
}

/** Column chart for the 1-5 rating distribution. */
export function Columns({ values, labels, color = TEAL }) {
  const max = Math.max(1, ...values)
  return (
    <div className="flex h-[150px] items-end gap-3" role="img" aria-label={`Rating distribution: ${values.map((v, i) => `${labels[i]}: ${v}`).join(', ')}`}>
      {values.map((v, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${labels[i]}: ${v}`}>
          <span className="text-[12px] font-bold tabular-nums text-navy-800">{v.toLocaleString()}</span>
          <span className="w-full max-w-[44px] rounded-t-lg transition-[height] duration-500" style={{ height: `${Math.max(3, (v / max) * 100)}px`, background: color, opacity: 0.55 + 0.45 * (v / max) }} />
          <span className="text-[12px] font-semibold text-muted">{labels[i]}</span>
        </div>
      ))}
    </div>
  )
}
