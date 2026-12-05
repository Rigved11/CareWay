import { createContext, useContext, useState } from 'react'
import { Wrench, CircleCheck, Lock } from 'lucide-react'
import { Button, Chip, cx } from '../../components/ui'
import { store } from '../../services/backend'
import { ASSET_DEFS } from '../../data/hospital'
import { Segmented, Select, assetName, clock, ago } from '../staff/shared'
import { impact } from '../staff/pages/Assets'

export const AdminCtx = createContext(null)
export const useAdmin = () => useContext(AdminCtx)
export const SL = { open: 'Open', out: 'Out of service', closed: 'Closed', restricted: 'Restricted' }
export const REASONS = ['Maintenance', 'Cleaning', 'Overcrowding', 'Equipment fault', 'Safety inspection', 'Other']
export const Kpi = ({ icon: I, label, value, sub, tone, extra }) => (
  <div className={cx('flex flex-col gap-1 rounded-3xl border bg-white p-5 shadow-card', tone === 'alert' ? 'border-terra-500/50' : 'border-line')}>
    <div className="flex items-start justify-between"><span className={cx('grid h-10 w-10 place-items-center rounded-xl', tone === 'alert' ? 'bg-terra-100 text-terra-500' : tone === 'amber' ? 'bg-amberx-100 text-amberx-700' : 'bg-teal-50 text-teal-700')}><I size={21} /></span>{extra}</div>
    <span className="mt-1 text-[32px] font-extrabold leading-none tracking-tight text-navy-800">{value}</span>
    <span className="text-[13.5px] font-bold text-navy-800">{label}</span>
    <span className="text-[12.5px] font-medium text-muted">{sub}</span>
  </div>
)
export const Toggle = ({ on, onChange, label, disabled, id }) => (
  <button id={id} role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', on ? 'bg-teal-700' : 'bg-[#C5D3D0]', disabled && 'cursor-not-allowed opacity-60')}><i className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-6' : 'left-1')} /></button>
)
export const Locked = ({ children = 'Locked for safety' }) => <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-muted"><Lock size={12} />{children}</span>

/** Live lift / corridor control used on Operations and Routes. Admin changes go through the same store the visitor and staff apps read. */
export function AssetCard({ id }) {
  const { state, now } = useAdmin()
  const c = state.conditions[id], can = state.config.access.adminEditAssets
  const [status, setStatus] = useState(c.status === 'open' ? 'out' : c.status)
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  const [done, setDone] = useState('')
  const im = status === c.status ? null : impact(state.journeys, state.conditions, id, status)
  const apply = () => { store.setAssetStatus(id, status, { source: 'admin', by: 'Administrator', note: [status === 'open' ? '' : reason, note].filter(Boolean).join(': ') }); setDone(`${assetName(id)} is now ${SL[status].toLowerCase()}. Visitor and staff apps updated.`); setNote('') }
  const ok = c.status === 'open'
  return (
    <div className={cx('flex flex-col gap-3 rounded-2xl border p-4', ok ? 'border-line' : 'border-terra-500/50 bg-terra-100/30')}>
      <div className="flex items-center gap-2.5">
        <span className={cx('grid h-9 w-9 place-items-center rounded-xl', ok ? 'bg-teal-50 text-teal-700' : 'bg-terra-100 text-terra-500')}><Wrench size={18} /></span>
        <div className="min-w-0"><div className="text-[14.5px] font-bold text-navy-800">{assetName(id)}</div><div className="text-[12px] font-medium text-muted">{ok ? `Open · verified ${ago(c.lastVerifiedAt, now)}` : `${SL[c.status]} since ${clock(c.since)}${c.note ? ` · ${c.note}` : ''}`}</div></div>
        <Chip tone={ok ? 'ok' : 'alert'} className="ml-auto !px-2.5 !py-0.5 !text-[12px]">{SL[c.status]}</Chip>
      </div>
      <Segmented label={`${assetName(id)} new status`} value={status} onChange={(v) => { setStatus(v); setDone('') }} options={Object.entries(SL)} />
      {status !== 'open' && <div className="grid gap-2 sm:grid-cols-2"><Select label="Reason" value={reason} onChange={setReason}>{REASONS.map((r) => <option key={r}>{r}</option>)}</Select><input value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" placeholder="Note (optional)" className="min-h-[42px] rounded-xl border-[1.5px] border-line px-3 text-[14px] font-medium outline-none focus:border-teal-600" /></div>}
      <div className="rounded-xl bg-mist px-3 py-2 text-[12.5px] font-medium">{!im ? 'Already this status.' : status === 'open' ? 'Reopening makes it available to the planner again. Visitors are not moved automatically.' : <>{im.rerouted} active {im.rerouted === 1 ? 'journey' : 'journeys'} would be rerouted on a verified alternative. {im.stuck ? <b className="text-terra-700">{im.stuck} would have no verified route and would be handed to staff.</b> : 'None would be left without a verified route.'}</>}</div>
      <div className="flex flex-wrap items-center gap-3"><Button size="sm" disabled={!im || !can} onClick={apply}>Apply</Button>{!can && <Locked>Turned off in Privacy &amp; access</Locked>}{done && <span role="status" className="flex items-center gap-1.5 text-[12.5px] font-semibold text-okay-700"><CircleCheck size={15} />{done}</span>}</div>
    </div>
  )
}
export const assetIds = ASSET_DEFS.map((a) => a.id)
