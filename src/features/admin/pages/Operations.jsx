import { useMemo, useState } from 'react'
import { Activity, Building2, Footprints, Radio, ShieldCheck, TriangleAlert, Route as RouteIcon, BellRing, Siren, WifiOff, Headset } from 'lucide-react'
import FloorMap from '../../../components/FloorMap'
import { Chip, cx } from '../../../components/ui'
import { Panel, Tabs, StatusChip, SimChip, Empty, JOURNEY_STATUS, destName, nodeName, assetName, journeyVerify, progressOf, markerOf, clock, ago, dur } from '../../staff/shared'
import { Kpi, AssetCard, assetIds, SL, useAdmin } from '../shared'

export default function Operations() {
  const { state, now, openInStaff, go } = useAdmin()
  const { journeys, conditions, requests, config } = state
  const [sel, setSel] = useState(null)
  const [filter, setFilter] = useState('all')
  const active = journeys.filter((j) => j.status !== 'arrived')
  const bad = Object.values(conditions).filter((c) => c.status !== 'open')
  const stuck = active.filter((j) => j.status === 'stuck')
  const replans = journeys.reduce((s, j) => s + (j.replans || 0), 0) + state.journeyLog.reduce((s, j) => s + j.replans, 0)
  const incidents = state.events.filter((e) => e.type === 'asset' && e.status && e.status !== 'open' && e.id !== 'all')
  const unverified = active.filter((j) => !['emergency'].includes(j.status) && !journeyVerify(j, conditions).verified)

  const alerts = useMemo(() => {
    const a = []
    bad.forEach((c) => a.push({ k: 'a' + c.id, tone: 'alert', icon: Building2, title: `${assetName(c.id)} ${SL[c.status].toLowerCase()}`, text: `Since ${clock(c.since)}${c.note ? ` · ${c.note}` : ''}. Routes using it are not offered to visitors.` }))
    if (state.stale) a.push({ k: 'stale', tone: 'amber', icon: WifiOff, title: 'Lift feed not refreshing (simulated)', text: 'Routes that depend on lifts cannot be verified until the feed is restored.' })
    stuck.forEach((j) => a.push({ k: 's' + j.id, tone: 'amber', icon: RouteIcon, title: `${j.id} has no verified route`, text: `Heading to ${destName(j.dest)}. Staff handover offered.` }))
    requests.filter((r) => r.kind === 'emergency' && r.status === 'alerted').forEach((r) => a.push({ k: r.id, tone: 'alert', icon: Siren, title: `${r.id} not acknowledged`, text: `Waiting ${dur(now - r.createdAt)}. Staff must take over.` }))
    requests.filter((r) => r.kind === 'help' && r.status === 'received' && now - r.createdAt > config.notify.waitWarnMin * 60000).forEach((r) => a.push({ k: r.id, tone: 'amber', icon: Headset, title: `${r.id} waiting over ${config.notify.waitWarnMin} min`, text: `Visitor ${r.journey} at ${nodeName(r.location)}.` }))
    return a
  }, [state, now]) // eslint-disable-line
  const list = active.filter((j) => (filter === 'all' ? true : filter === 'attention' ? j.status !== 'on_track' : j.status === 'on_track'))
  const s = journeys.find((j) => j.id === sel)
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Building2} label="Lifts & corridors open" value={`${Object.values(conditions).length - bad.length}/${Object.values(conditions).length}`} sub={bad.length ? `${bad.length} unavailable or restricted` : 'All available'} tone={bad.length ? 'alert' : undefined} />
        <Kpi icon={Footprints} label="Active journeys" value={active.length} sub={`${active.filter((j) => j.status === 'on_track').length} on track`} />
        <Kpi icon={RouteIcon} label="Reroutes this session" value={replans} sub={`${unverified.length} journey(s) on an unverified route now`} tone={unverified.length ? 'amber' : undefined} />
        <Kpi icon={BellRing} label="Accessibility alerts" value={alerts.length} sub={alerts.length ? 'Needs attention' : 'No open alerts'} tone={alerts.length ? 'amber' : undefined} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel title="Hospital floor map" icon={Radio} pad={false} action={<Chip tone="neutral" className="!text-[11.5px]">Simulated traffic + live demo</Chip>}>
            <div className="p-4"><FloorMap conditions={conditions} markers={active.filter((j) => j.node).map((j) => markerOf(j, j.id === sel))} onMarker={setSel} route={s?.route} progress={s ? progressOf(s) : undefined} dest={s?.route?.to} tabHint={false} className="!rounded-2xl" legendExtra={<span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-amberx-700" />Needs attention</span>} /></div>
          </Panel>
          <Panel title="Active journeys & route conditions" icon={Activity} pad={false} action={<Tabs value={filter} onChange={setFilter} options={[['all', 'All', active.length], ['attention', 'Attention'], ['track', 'On track']]} />}>
            {list.length === 0 ? <Empty icon={Footprints}>No journeys match.</Empty> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-[13.5px]"><thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Journey</th><th>Destination</th><th>Status</th><th>Route</th><th>Reroutes</th></tr></thead>
                <tbody>{list.map((j) => { const v = journeyVerify(j, conditions); return (
                  <tr key={j.id} onClick={() => setSel(j.id === sel ? null : j.id)} className={cx('cursor-pointer border-b border-line/70 hover:bg-mist', j.id === sel && 'bg-teal-50/70')}>
                    <td className="px-5 py-3 font-bold text-navy-800"><span className="flex items-center gap-2">{j.id}<SimChip simulated={j.simulated} /></span></td>
                    <td className="font-medium">{destName(j.dest)}<div className="text-[12px] text-muted">at {nodeName(j.node)}</div></td>
                    <td><StatusChip status={j.status} map={JOURNEY_STATUS} /></td>
                    <td>{j.status === 'emergency' ? <span className="text-muted">—</span> : v.verified ? <Chip tone="ok" icon={ShieldCheck} className="!px-2 !py-0.5 !text-[11.5px]">Verified</Chip> : <Chip tone="alert" icon={TriangleAlert} className="!px-2 !py-0.5 !text-[11.5px]">Not verified</Chip>}</td>
                    <td className="font-semibold tabular-nums">{j.replans ?? 0}</td>
                  </tr>) })}</tbody></table></div>
            )}
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Panel title="Accessibility alerts" icon={BellRing} pad={false}>
            {alerts.length === 0 ? <Empty icon={ShieldCheck}>No open alerts. All lifts and corridors are available and verified.</Empty> : (
              <ul className="divide-y divide-line">{alerts.map((a) => <li key={a.k} className="flex gap-3 px-5 py-3"><span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl', a.tone === 'alert' ? 'bg-terra-100 text-terra-500' : 'bg-amberx-100 text-amberx-700')}><a.icon size={18} /></span><div className="min-w-0"><div className="text-[14px] font-bold text-navy-800">{a.title}</div><div className="text-[12.5px] font-medium text-muted">{a.text}</div></div></li>)}</ul>
            )}
          </Panel>
          <Panel title="Update lifts & corridors" icon={Building2} action={<Chip tone="neutral" className="!text-[11.5px]">Simulated feed</Chip>}>
            <div className="flex flex-col gap-3">{assetIds.map((id) => <AssetCard key={id} id={id} />)}</div>
            <p className="mt-3 text-[12px] font-medium text-muted">Changes apply at once to the visitor app (routes and warnings) and the staff console (monitoring). Last {incidents.length} unavailable events this session.</p>
          </Panel>
        </div>
      </div>
    </div>
  )
}
