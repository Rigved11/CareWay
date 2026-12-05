import { useState } from 'react'
import { Footprints, Headset, Siren, Building2, ChevronRight, Activity, ShieldCheck, TriangleAlert, Radio } from 'lucide-react'
import FloorMap from '../../../components/FloorMap'
import { ProgressBar, Chip, cx } from '../../../components/ui'
import { ASSET_DEFS } from '../../../data/hospital'
import { useStaff, Panel, StatusChip, SimChip, JOURNEY_STATUS, REQ_STATUS, isActive, assetName, destName, nodeName, ago, journeyVerify, markerOf, Empty, clock } from '../shared'
import { eventLine } from '../StaffApp'

const Kpi = ({ icon: I, label, value, sub, tone, onClick }) => (
  <button onClick={onClick} className={cx('group relative flex flex-col gap-1 rounded-3xl border bg-white p-5 text-left shadow-card transition hover:-translate-y-0.5', tone === 'alert' && value > 0 ? 'border-terra-500/60' : 'border-line')}>
    <span className={cx('grid h-10 w-10 place-items-center rounded-xl', tone === 'alert' ? 'bg-terra-100 text-terra-500' : tone === 'amber' ? 'bg-amberx-100 text-amberx-700' : 'bg-teal-50 text-teal-700')}><I size={21} /></span>
    <span className="mt-1 text-[34px] font-extrabold leading-none tracking-tight text-navy-800">{value}</span>
    <span className="text-[13.5px] font-bold text-navy-800">{label}</span>
    <span className="text-[12.5px] font-medium text-muted">{sub}</span>
    <ChevronRight size={18} className="absolute bottom-5 right-4 text-muted transition group-hover:translate-x-0.5" aria-hidden />
  </button>
)

export default function Overview() {
  const { state, now, go, openReq, setSelJourney } = useStaff()
  const [floor, setFloor] = useState(0)
  const { journeys, requests, conditions } = state
  const active = journeys.filter((j) => j.status !== 'arrived')
  const help = requests.filter((r) => r.kind === 'help' && isActive(r))
  const emg = requests.filter((r) => r.kind === 'emergency' && isActive(r))
  const assets = Object.values(conditions)
  const okAssets = assets.filter((a) => a.status === 'open').length
  const queue = [...emg, ...help].sort((a, b) => (b.kind === 'emergency') - (a.kind === 'emergency') || a.createdAt - b.createdAt).slice(0, 5)
  const inMap = (j) => journeys.length
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Footprints} label="Active journeys" value={active.length} sub={`${active.filter((j) => j.status === 'on_track').length} on track · ${active.filter((j) => !['on_track', 'arrived'].includes(j.status)).length} need attention`} onClick={() => go('map')} />
        <Kpi icon={Headset} tone="amber" label="Pending requests" value={help.filter((r) => r.status === 'received').length} sub={`${help.length} open in total`} onClick={() => go('requests')} />
        <Kpi icon={Siren} tone="alert" label="Emergency alerts" value={emg.length} sub={emg.length ? `${emg.filter((r) => r.status === 'alerted').length} not yet acknowledged` : 'None active'} onClick={() => go('emergency')} />
        <Kpi icon={Building2} label="Lifts & corridors open" value={`${okAssets}/${assets.length}`} sub={okAssets === assets.length ? 'All available' : `${assets.length - okAssets} unavailable or restricted`} onClick={() => go('assets')} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Panel title="Live hospital map" icon={Radio} action={<Chip tone="neutral" className="!text-[11.5px]">Simulated traffic + live demo</Chip>} pad={false}>
          <div className="p-4"><FloorMap conditions={conditions} tabHint={false} focusFloor={floor} markers={journeys.filter((j) => j.node).map((j) => markerOf(j))} onMarker={(id) => { setSelJourney(id); go('map') }} legendExtra={<span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-amberx-700" />Needs attention</span>} className="!rounded-2xl" /></div>
        </Panel>
        <Panel title="Needs attention" icon={Headset} action={<button onClick={() => go('requests')} className="text-[13px] font-bold text-teal-700">View all</button>} pad={false}>
          {queue.length === 0 ? <Empty icon={ShieldCheck}>No open requests. Visitor help requests appear here the moment they are sent.</Empty> : (
            <ul className="divide-y divide-line">
              {queue.map((r) => (
                <li key={r.id}><button onClick={() => openReq(r.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-mist">
                  <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', r.kind === 'emergency' ? 'bg-terra-100 text-terra-500' : 'bg-amberx-100 text-amberx-700')}>{r.kind === 'emergency' ? <Siren size={18} /> : <Headset size={18} />}</span>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-[14px] font-bold text-navy-800">{r.id}<StatusChip status={r.status} /></span><span className="block truncate text-[12.5px] font-medium text-muted">{r.journey} · {nodeName(r.location)} · waiting {ago(r.createdAt, now).replace(' ago', '')}</span></span>
                  <ChevronRight size={17} className="text-muted" />
                </button></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Live journey status" icon={Activity} className="xl:col-span-2" pad={false}>
          {active.length === 0 ? <Empty icon={Footprints}>No active journeys.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-[13.5px]">
              <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Journey</th><th>Destination</th><th className="w-[170px]">Progress</th><th>Status</th><th>Route</th></tr></thead>
              <tbody>{active.map((j) => { const v = journeyVerify(j, conditions); const pct = j.totalSteps ? Math.min(100, Math.round((j.step / j.totalSteps) * 100)) : 0; return (
                <tr key={j.id} onClick={() => { setSelJourney(j.id); go('map') }} className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-mist">
                  <td className="px-5 py-3 font-bold text-navy-800"><span className="flex items-center gap-2">{j.id}<SimChip simulated={j.simulated} /></span></td>
                  <td className="font-medium">{destName(j.dest)}</td>
                  <td className="pr-4"><ProgressBar value={pct} label={`${j.id} progress`} /><span className="text-[11.5px] font-medium text-muted">Step {Math.min(j.step + 1, j.totalSteps)} of {j.totalSteps}</span></td>
                  <td><StatusChip status={j.status} map={JOURNEY_STATUS} /></td>
                  <td>{['arrived', 'emergency'].includes(j.status) ? <span className="text-muted">—</span> : v.verified ? <Chip tone="ok" icon={ShieldCheck} className="!px-2 !py-0.5 !text-[11.5px]">Verified</Chip> : <Chip tone="alert" icon={TriangleAlert} className="!px-2 !py-0.5 !text-[11.5px]">Not verified</Chip>}</td>
                </tr>) })}</tbody>
            </table></div>
          )}
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel title="Lifts & corridors" icon={Building2} action={<button onClick={() => go('assets')} className="text-[13px] font-bold text-teal-700">Manage</button>}>
            <ul className="flex flex-col gap-2.5">{ASSET_DEFS.map((a) => { const c = conditions[a.id]; const ok = c.status === 'open'; return (
              <li key={a.id} className="flex items-center gap-2.5 text-[14px] font-semibold"><i className={cx('h-2.5 w-2.5 rounded-full', ok ? 'bg-okay-500' : 'bg-terra-500')} />{assetName(a.id)}<span className={cx('ml-auto rounded-full px-2.5 py-0.5 text-[12px] font-bold', ok ? 'bg-okay-100 text-okay-700' : 'bg-terra-100 text-terra-700')}>{ok ? 'Open' : c.status === 'out' ? 'Out of service' : c.status === 'restricted' ? 'Restricted' : 'Closed'}</span></li>) })}</ul>
          </Panel>
          <Panel title="Activity" icon={Activity} pad={false}>
            <ul className="max-h-[210px] divide-y divide-line overflow-y-auto">{state.events.slice(0, 8).map((e, i) => <li key={i} className="flex gap-3 px-5 py-2.5 text-[13px] font-medium"><span className="shrink-0 text-muted">{clock(e.t)}</span>{eventLine(e)}</li>)}{!state.events.length && <li className="px-5 py-5 text-center text-[13px] text-muted">No activity yet.</li>}</ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}
