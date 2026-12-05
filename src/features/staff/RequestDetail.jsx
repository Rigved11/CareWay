import { MapPin, Flag, ShieldCheck, TriangleAlert, Siren, Headset, Footprints } from 'lucide-react'
import FloorMap from '../../components/FloorMap'
import { Chip } from '../../components/ui'
import { destById, nodeById } from '../../data/hospital'
import { REASONS, outcomeLabel } from '../../data/staff'
import { useStaff, Panel, Field, StatusChip, LangChip, NeedChips, SimChip, JOURNEY_STATUS, nodeName, floorName, destName, whoLabel, clock, ago, journeyVerify, progressOf } from './shared'
import RequestActions, { Timeline } from './actions'

/** Full detail view of one request: anonymous journey, consent, map, state, timeline and action controls. */
export default function RequestDetail({ r, command }) {
  const { state, now } = useStaff()
  const em = r.kind === 'emergency'
  const j = state.journeys.find((x) => x.id === r.journey)
  const v = j && j.route && !['arrived', 'emergency'].includes(j.status) ? journeyVerify(j, state.conditions) : null
  const dest = r.destination && destById[r.destination]?.node
  const pct = j?.totalSteps ? Math.min(100, Math.round((j.step / j.totalSteps) * 100)) : null
  const loc = j?.node ?? r.location
  return (
    <div className="flex flex-col gap-4">
      <Panel pad={false}>
        <div className="flex flex-wrap items-center gap-2.5 px-5 py-4">
          <span className={`grid h-10 w-10 place-items-center rounded-xl ${em ? 'bg-terra-100 text-terra-500' : 'bg-amberx-100 text-amberx-700'}`}>{em ? <Siren size={20} /> : <Headset size={20} />}</span>
          <div><div className="text-[17px] font-extrabold tracking-tight text-navy-800">{r.id}</div><div className="text-[12.5px] font-medium text-muted">Visitor {r.journey} · opened {clock(r.createdAt)} · {ago(r.createdAt, now)}</div></div>
          <div className="ml-auto flex items-center gap-2"><SimChip simulated={r.simulated} /><StatusChip status={r.status} /></div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-4 border-t border-line px-5 py-4">
          <Field label="Reason">{REASONS[r.reason] ?? r.reason}</Field>
          <Field label="Last known location">{nodeName(loc)} <span className="font-medium text-muted">· {floorName(loc)}</span></Field>
          <Field label="Destination">{em ? 'Not applicable' : destName(r.destination)}</Field>
          <Field label="Mobility needs">{Object.values(r.needs || {}).some(Boolean) ? <NeedChips needs={r.needs} /> : <span className="text-muted">None stated</span>}</Field>
          <Field label="Visitor language"><LangChip code={r.language} /></Field>
          <Field label="Consent">{em ? <span className="font-medium">Sent directly. Emergencies need no consent step.</span> : r.consent ? <span className="font-medium">Visitor agreed to share location and needs at {clock(r.createdAt)}</span> : <span className="text-terra-700">No consent on record</span>}</Field>
          {r.assignee && <Field label="Assigned to">{whoLabel(r.assignee)}</Field>}
          {r.etaMin && r.status === 'on_way' && <Field label="ETA">about {r.etaMin} min</Field>}
          {r.outcome && <Field label="Outcome">{outcomeLabel(r.outcome)}</Field>}
        </div>
      </Panel>

      <div className={command ? 'grid gap-4 xl:grid-cols-2' : 'flex flex-col gap-4'}>
        <Panel title="Where the visitor is" icon={MapPin} pad={false}>
          <div className="p-4">
            <FloorMap conditions={state.conditions} you={loc} dest={dest} route={j?.route} progress={j ? progressOf(j) : undefined} focusFloor={nodeById[loc]?.floor} variant={em ? 'alert' : 'route'} tabHint={false} className="!rounded-2xl" />
            <p className="mt-2 text-[12px] font-medium text-muted">Last known checkpoint, not a live GPS position. Anonymous visitor ID only.</p>
          </div>
        </Panel>
        <Panel title="Journey state" icon={Footprints}>
          {j ? (
            <div className="flex flex-col gap-3 text-[14px]">
              <div className="flex flex-wrap items-center gap-2"><StatusChip status={j.status} map={JOURNEY_STATUS} />
                {v && (v.verified ? <Chip tone="ok" icon={ShieldCheck} className="!px-2.5 !py-0.5 !text-[12px]">Remaining route verified</Chip> : <Chip tone="alert" icon={TriangleAlert} className="!px-2.5 !py-0.5 !text-[12px]">Route not verified</Chip>)}</div>
              {pct !== null && <div><div className="mb-1 flex justify-between text-[12.5px] font-semibold text-muted"><span>Step {Math.min(j.step + 1, j.totalSteps)} of {j.totalSteps}</span><span>{pct}%</span></div><div className="h-2 overflow-hidden rounded-full bg-teal-100"><div className="h-full rounded-full bg-teal-600" style={{ width: `${pct}%` }} /></div></div>}
              <div className="grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-mist p-2"><div className="text-[18px] font-extrabold text-navy-800">{j.replans ?? 0}</div><div className="text-[11.5px] font-semibold text-muted">Reroutes</div></div><div className="rounded-xl bg-mist p-2"><div className="text-[18px] font-extrabold text-navy-800">{j.wrong ?? 0}</div><div className="text-[11.5px] font-semibold text-muted">Missed turns</div></div><div className="rounded-xl bg-mist p-2"><div className="text-[18px] font-extrabold text-navy-800">{r.completedSteps ?? 0}</div><div className="text-[11.5px] font-semibold text-muted">Steps at request</div></div></div>
              {j.note && <p className="rounded-xl bg-mist px-3 py-2 text-[13px] font-medium">{j.note}</p>}
              {em && <p className="rounded-xl bg-terra-100 px-3 py-2 text-[13px] font-semibold text-terra-700">Normal navigation is stopped on the visitor's phone. Staff have the handover.</p>}
            </div>
          ) : <p className="text-[13.5px] font-medium text-muted">The visitor's journey has ended or is not being shared. Last known location: {nodeName(r.location)}. Completed steps at request time: {r.completedSteps ?? 0}.</p>}
        </Panel>
      </div>

      <Panel title={em ? 'Response controls' : 'Actions'} icon={Headset}><RequestActions r={r} /></Panel>
      <Panel title="Timeline" icon={Footprints}><Timeline items={r.timeline || []} /></Panel>
    </div>
  )
}
