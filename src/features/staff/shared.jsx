// Shared helpers + small UI pieces for the Staff dashboard. Staff UI is English; visitor language is shown on cards.
import { createContext, useContext } from 'react'
import { ChevronDown } from 'lucide-react'
import S from '../../i18n/strings'
import { nodeById, assetById, destById } from '../../data/hospital'
import { rosterById, LANG_NAME, NEED_LABELS } from '../../data/staff'
import { Chip, cx } from '../../components/ui'
import { TERMINAL } from '../../services/backend'
import { verifyRoute } from '../../engine/routing'

export const StaffCtx = createContext(null)
export const useStaff = () => useContext(StaffCtx)

export const en = (key) => S[key]?.[0] ?? key
export const nodeName = (id) => (id && nodeById[id] ? en('n_' + id) : '—')
export const floorName = (id) => (id && nodeById[id] ? en('floor_' + nodeById[id].floor) : '')
export const destName = (id) => (id && destById[id] ? en(destById[id].nameKey) : '—')
export const assetName = (id) => (assetById[id] ? en(assetById[id].nameKey) : id)
export const whoLabel = (id) => rosterById[id]?.label ?? '—'
export { LANG_NAME, NEED_LABELS }

export const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const dur = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); if (s < 60) return `${s}s`; const m = Math.floor(s / 60); return m < 60 ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(m / 60)}h ${m % 60}m` }
export const ago = (t, now) => `${dur(now - t)} ago`
export const needsOf = (n = {}) => Object.keys(NEED_LABELS).filter((k) => n[k])
export const isActive = (r) => !TERMINAL.includes(r.status)

export const REQ_STATUS = {
  received: ['New', 'amber'], assigned: ['Assigned', 'teal'], on_way: ['On the way', 'teal'], here: ['With visitor', 'ok'],
  resolved: ['Resolved', 'ok'], cancelled: ['Cancelled', 'neutral'], alerted: ['Alert', 'alert'], acknowledged: ['Acknowledged', 'navy'],
}
export const JOURNEY_STATUS = {
  on_track: ['On track', 'ok'], replanning: ['Replanning', 'amber'], stuck: ['No verified route', 'alert'],
  assistance: ['Waiting for staff', 'amber'], emergency: ['Emergency', 'alert'], arrived: ['Arrived', 'teal'],
}
export const MARKER_TONE = { on_track: 'teal', replanning: 'navy', stuck: 'amber', assistance: 'amber', emergency: 'alert', arrived: 'ok' }

export const StatusChip = ({ status, map = REQ_STATUS }) => { const [l, t] = map[status] ?? [status, 'neutral']; return <Chip tone={t} className="!px-2.5 !py-0.5 !text-[12px]">{l}</Chip> }
export const SimChip = ({ simulated }) => <Chip tone={simulated ? 'neutral' : 'teal'} className="!px-2 !py-0.5 !text-[11px]">{simulated ? 'Simulated' : 'Live demo'}</Chip>
export const LangChip = ({ code }) => <Chip tone="navy" className="!px-2.5 !py-0.5 !text-[12px]">{LANG_NAME[code] ?? code}</Chip>
export const NeedChips = ({ needs }) => <span className="flex flex-wrap gap-1">{needsOf(needs).map((k) => <Chip key={k} tone="teal" className="!px-2 !py-0.5 !text-[11.5px]">{NEED_LABELS[k]}</Chip>)}</span>

export function Panel({ title, icon: I, action, children, className, pad = true }) {
  return (
    <section className={cx('rounded-3xl border border-line bg-white shadow-card', className)}>
      {(title || action) && (
        <header className="flex items-center gap-2.5 border-b border-line px-5 py-3.5">
          {I && <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-50 text-teal-700"><I size={17} aria-hidden /></span>}
          <h2 className="text-[15.5px] font-bold tracking-tight text-navy-800">{title}</h2>
          <div className="ml-auto flex items-center gap-2">{action}</div>
        </header>
      )}
      <div className={pad ? 'p-5' : ''}>{children}</div>
    </section>
  )
}
export const Empty = ({ icon: I, children }) => <div className="flex flex-col items-center gap-2 px-4 py-9 text-center text-[14px] font-medium text-muted">{I && <I size={26} className="text-teal-600/70" aria-hidden />}{children}</div>
export const Field = ({ label, children, className }) => <div className={className}><div className="text-[11.5px] font-bold uppercase tracking-[.07em] text-muted">{label}</div><div className="mt-1 text-[14px] font-semibold text-navy-800">{children}</div></div>

export function Select({ value, onChange, children, label, className }) {
  return (
    <label className={cx('relative block', className)}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="min-h-[42px] w-full appearance-none rounded-xl border-[1.5px] border-line bg-white py-2 pl-3 pr-9 text-[14px] font-semibold text-navy-800 outline-none focus:border-teal-600">{children}</select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
    </label>
  )
}
export function Segmented({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-0.5 rounded-xl bg-mist p-1">
      {options.map(([v, l]) => <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cx('min-h-[34px] rounded-lg px-3 text-[13px] font-bold transition', value === v ? 'bg-navy-800 text-white shadow' : 'text-muted hover:text-navy-800')}>{l}</button>)}
    </div>
  )
}
export function Tabs({ value, onChange, options }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1.5">
      {options.map(([v, l, n]) => <button key={v} role="tab" aria-selected={value === v} onClick={() => onChange(v)} className={cx('inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 text-[13.5px] font-bold transition', value === v ? 'bg-navy-800 text-white' : 'bg-white text-muted ring-1 ring-line hover:text-navy-800')}>{l}{n !== undefined && <span className={cx('rounded-full px-1.5 text-[11.5px]', value === v ? 'bg-white/20' : 'bg-mist')}>{n}</span>}</button>)}
    </div>
  )
}

/** Verification of the REMAINING part of a journey's route against live conditions (same Verifier checks the visitor app uses). */
export function remainingRoute(j) {
  if (!j?.route) return null
  const i = Math.max(0, j.route.nodes.indexOf(j.node))
  return { from: j.node, to: j.route.to, nodes: j.route.nodes.slice(i), edgeIds: j.route.edgeIds.slice(i) }
}
export function journeyVerify(j, conditions) {
  const r = remainingRoute(j)
  if (!r || r.nodes.length < 2) return { verified: true, checks: [] }
  return verifyRoute(r, j.needs, conditions)
}
export function progressOf(j) {
  const r = j.route; if (!r) return { done: new Set(), current: new Set() }
  const i = Math.max(0, r.nodes.indexOf(j.node))
  return { done: new Set(r.edgeIds.slice(0, i)), current: new Set(r.edgeIds.slice(i, i + 1)) }
}
export const markerOf = (j, selected) => ({ key: j.id, node: j.node, tone: MARKER_TONE[j.status] ?? 'teal', pulse: j.status === 'emergency', selected, label: `Visitor ${j.id}` })
