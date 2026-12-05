import { useState } from 'react'
import { Map as MapIcon, ShieldCheck, TriangleAlert, Footprints, Building2 } from 'lucide-react'
import FloorMap from '../../../components/FloorMap'
import { Chip, ProgressBar, cx } from '../../../components/ui'
import { ASSET_DEFS, nodeById } from '../../../data/hospital'
import { useStaff, Panel, Tabs, Empty, StatusChip, SimChip, LangChip, NeedChips, JOURNEY_STATUS, assetName, destName, nodeName, journeyVerify, progressOf, markerOf } from '../shared'

export default function LiveMap() {
  const { state, selJourney, setSelJourney, openReq } = useStaff()
  const [filter, setFilter] = useState('all')
  const [showAll, setShowAll] = useState(true)
  const { journeys, conditions } = state
  const F = { all: () => true, attention: (j) => !['on_track', 'arrived'].includes(j.status), track: (j) => j.status === 'on_track' }
  const list = journeys.filter(F[filter])
  const sel = journeys.find((j) => j.id === selJourney)
  const v = sel?.route && !['arrived', 'emergency'].includes(sel.status) ? journeyVerify(sel, conditions) : null
  const markers = (showAll ? journeys : sel ? [sel] : []).filter((j) => j.node).map((j) => markerOf(j, j.id === selJourney))
  const loc = sel?.node
  return (
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div className="flex min-w-0 flex-col gap-4">
        <Panel title="Hospital floor map" icon={MapIcon} pad={false} action={<><Chip tone="neutral" className="!text-[11.5px]">Simulated traffic + live demo</Chip><label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold text-navy-800"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="h-4 w-4 accent-teal-700" />All visitors</label></>}>
          <div className="p-4"><FloorMap conditions={conditions} markers={markers} onMarker={(id) => setSelJourney(id)} route={sel?.route} progress={sel ? progressOf(sel) : undefined} dest={sel?.route?.to} focusFloor={loc ? nodeById[loc].floor : undefined} legendExtra={<><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-teal-700" />On track</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-amberx-700" />Needs attention</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-terra-500" />Emergency</span></>} className="!rounded-2xl" /></div>
        </Panel>
        <Panel title="Lifts & corridors on this map" icon={Building2} pad={false}>
          <ul className="grid gap-px bg-line sm:grid-cols-2">{ASSET_DEFS.map((a) => { const c = conditions[a.id]; const ok = c.status === 'open'; return (
            <li key={a.id} className="flex items-center gap-3 bg-white px-5 py-3"><i className={cx('h-2.5 w-2.5 rounded-full', ok ? 'bg-okay-500' : 'bg-terra-500')} /><div className="min-w-0 flex-1 text-[14px] font-bold text-navy-800">{assetName(a.id)}<div className="text-[12px] font-medium text-muted">{ok ? 'Available · verified route segment' : `${c.status === 'out' ? 'Out of service' : c.status === 'restricted' ? 'Restricted' : 'Closed'} · routes avoid it`}</div></div>
              <Chip tone={ok ? 'ok' : 'alert'} className="!px-2.5 !py-0.5 !text-[11.5px]">{ok ? 'Verified' : 'Unavailable'}</Chip></li>) })}</ul>
        </Panel>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <Tabs value={filter} onChange={setFilter} options={[['all', 'All', journeys.length], ['attention', 'Needs attention', journeys.filter(F.attention).length], ['track', 'On track', journeys.filter(F.track).length]]} />
        <Panel title="Active journeys" icon={Footprints} pad={false}>
          {list.length === 0 ? <Empty icon={Footprints}>No journeys match this filter.</Empty> : (
            <ul className="max-h-[300px] divide-y divide-line overflow-y-auto">{list.map((j) => (
              <li key={j.id}><button onClick={() => setSelJourney(j.id === selJourney ? null : j.id)} aria-pressed={j.id === selJourney} className={cx('flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-mist', j.id === selJourney && 'bg-teal-50/70')}>
                <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-[14px] font-bold text-navy-800">{j.id}<SimChip simulated={j.simulated} /></span><span className="block truncate text-[12.5px] font-medium text-muted">{nodeName(j.node)} → {destName(j.dest)}</span></span>
                <StatusChip status={j.status} map={JOURNEY_STATUS} /></button></li>))}</ul>
          )}
        </Panel>
        <Panel title={sel ? `Journey ${sel.id}` : 'Journey detail'} icon={ShieldCheck}>
          {!sel ? <p className="text-[13.5px] font-medium text-muted">Select a journey in the list or tap a marker on the map to see its active route and progress.</p> : (
            <div className="flex flex-col gap-3 text-[13.5px]">
              <div className="flex flex-wrap items-center gap-2"><StatusChip status={sel.status} map={JOURNEY_STATUS} /><LangChip code={sel.language} /><NeedChips needs={sel.needs} /></div>
              <ProgressBar value={sel.totalSteps ? Math.min(100, (sel.step / sel.totalSteps) * 100) : 0} label="Journey progress" />
              <div className="font-medium text-muted">Step {Math.min(sel.step + 1, sel.totalSteps)} of {sel.totalSteps} · {sel.replans ?? 0} reroutes · {sel.wrong ?? 0} missed turns</div>
              {v && (v.verified ? <Chip tone="ok" icon={ShieldCheck} className="self-start">Remaining route verified</Chip> : <div className="rounded-xl bg-terra-100 px-3 py-2 font-semibold text-terra-700"><TriangleAlert size={15} className="mr-1.5 inline" />Remaining route is not verified. {sel.status === 'on_track' ? 'The journey will be replanned.' : 'It is not shown to the visitor as safe.'}</div>)}
              {sel.note && <p className="rounded-xl bg-mist px-3 py-2 font-medium">{sel.note}</p>}
              {sel.requestId && <button onClick={() => openReq(sel.requestId)} className="self-start text-[13.5px] font-bold text-teal-700 underline">Open request {sel.requestId}</button>}
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}
