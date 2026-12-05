import { useMemo, useState } from 'react'
import { Route as RouteIcon, ShieldCheck, ShieldX, FlaskConical, Clock, Ruler, Check, X, Siren } from 'lucide-react'
import FloorMap from '../../../components/FloorMap'
import { Chip, cx } from '../../../components/ui'
import { NODES, DESTINATIONS, ASSET_DEFS, edgeById, assetByEdge } from '../../../data/hospital'
import { findRoutes, verifyRoute } from '../../../engine/routing'
import S from '../../../i18n/strings'
import { useStaff, Panel, Select, Segmented, Field, nodeName, destName, assetName, en } from '../shared'

const PROFILES = { std: {}, step: { stepFree: true }, wheel: { stepFree: true, wheelchair: true }, walker: { stepFree: true, walker: true, rest: true } }
const fmt = (r) => `${r.minutes} min · ${r.distance} m${r.lifts ? ` · ${r.lifts} lift` : ''}`
const via = (r) => r.edgeIds.map((id) => edgeById[id]).filter((e) => e.kind === 'lift' || e.nameKey === 'a_south' || e.nameKey === 'a_east').map((e) => en(e.nameKey)).join(', ') || 'Main corridor'

export default function Routes() {
  const { state } = useStaff()
  const live = state.conditions
  const [from, setFrom] = useState('ent')
  const [to, setTo] = useState('ortho')
  const [prof, setProf] = useState('wheel')
  const [what, setWhat] = useState({}) // what-if overrides: assetId -> status. Local only, never written to the live store.
  const [pick, setPick] = useState(0)
  const needs = PROFILES[prof]
  const dest = DESTINATIONS.find((d) => d.id === to).node
  const scenario = useMemo(() => Object.fromEntries(Object.entries(live).map(([k, c]) => [k, what[k] ? { ...c, status: what[k], lastVerifiedAt: Date.now() } : c])), [live, what])
  const whatCount = Object.keys(what).length
  const allOpen = useMemo(() => Object.fromEntries(Object.entries(live).map(([k, c]) => [k, { ...c, status: 'open', lastVerifiedAt: Date.now() }])), [live])

  const reference = findRoutes({ from, to: dest, needs, conditions: allOpen })[0]
  const refCheck = reference && verifyRoute(reference, needs, scenario)
  const candidates = findRoutes({ from, to: dest, needs, conditions: scenario, max: 4 })
  // Only routes that pass the independent Verifier are ever offered. Anything else is listed as not verified, with the reason.
  const verified = candidates.map((r) => ({ r, v: verifyRoute(r, needs, scenario) })).filter((x) => x.v.verified)
  const shown = verified[Math.min(pick, Math.max(0, verified.length - 1))]
  const blocked = refCheck && !refCheck.verified
  const failing = refCheck ? refCheck.checks.filter((c) => !c.ok) : []
  const blockers = [...new Set(failing.flatMap((c) => c.bad).map((id) => assetByEdge[id]).filter(Boolean).map((a) => assetName(a.id)))]
  const toggle = (id) => { setPick(0); setWhat((w) => { const n = { ...w }; if (n[id]) delete n[id]; else n[id] = 'closed'; return n }) }
  const progress = shown ? { done: new Set(), current: new Set() } : undefined

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
      <div className="flex min-w-0 flex-col gap-5">
        <Panel title="Route explorer" icon={RouteIcon}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From"><Select label="From" value={from} onChange={(v) => { setFrom(v); setPick(0) }}>{NODES.map((n) => <option key={n.id} value={n.id}>{nodeName(n.id)}</option>)}</Select></Field>
            <Field label="To"><Select label="To" value={to} onChange={(v) => { setTo(v); setPick(0) }}>{DESTINATIONS.map((d) => <option key={d.id} value={d.id}>{destName(d.id)}</option>)}</Select></Field>
            <Field label="Visitor needs" className="sm:col-span-2"><Segmented label="Visitor needs" value={prof} onChange={(v) => { setProf(v); setPick(0) }} options={[['std', 'Standard'], ['step', 'Step-free'], ['wheel', 'Wheelchair'], ['walker', 'Walker + rest']]} /></Field>
          </div>
        </Panel>

        <Panel title="What-if: simulate a closure" icon={FlaskConical} action={whatCount > 0 && <button onClick={() => { setWhat({}); setPick(0) }} className="text-[13px] font-bold text-teal-700">Clear what-if</button>}>
          <p className="mb-3 rounded-xl bg-amberx-100 px-3 py-2 text-[13px] font-semibold text-amberx-700">Preview only. Nothing here changes the live status or any visitor's route. To change live status, use Lifts &amp; corridors.</p>
          <ul className="flex flex-col gap-2">{ASSET_DEFS.map((a) => { const on = !!what[a.id]; const liveBad = live[a.id].status !== 'open'; return (
            <li key={a.id}><label className={cx('flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] px-3.5 py-2 text-[14px] font-semibold', on ? 'border-terra-500 bg-terra-100/50' : 'border-line')}>
              <input type="checkbox" checked={on} onChange={() => toggle(a.id)} className="h-4 w-4 accent-terra-500" />{assetName(a.id)}
              {liveBad && <Chip tone="alert" className="ml-auto !px-2 !py-0.5 !text-[11px]">Already unavailable (live)</Chip>}{on && !liveBad && <Chip tone="amber" className="ml-auto !px-2 !py-0.5 !text-[11px]">What-if closed</Chip>}</label></li>) })}</ul>
        </Panel>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <Panel title="Verification result" icon={ShieldCheck} action={<Chip tone="neutral" className="!text-[11.5px]">{whatCount ? 'What-if scenario' : 'Live conditions'}</Chip>}>
          {reference && (
            <div className={cx('mb-4 rounded-2xl border p-3.5', blocked ? 'border-terra-500/50 bg-terra-100/40' : 'border-line bg-mist')}>
              <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.07em] text-muted">Usual route</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px] font-bold text-navy-800">{via(reference)} <span className="font-medium text-muted">{fmt(reference)}</span>
                {blocked ? <Chip tone="alert" icon={ShieldX} className="ml-auto !px-2.5 !py-0.5 !text-[12px]">Not verified</Chip> : <Chip tone="ok" icon={ShieldCheck} className="ml-auto !px-2.5 !py-0.5 !text-[12px]">Verified</Chip>}</div>
              {blocked && <ul className="mt-2 flex flex-col gap-1 text-[13px] font-medium text-terra-700">{failing.map((c) => <li key={c.id}><X size={13} className="mr-1 inline" />{S[c.id][0]}{c.bad.length ? ` (${[...new Set(c.bad.map((id) => assetByEdge[id] ? assetName(assetByEdge[id].id) : en(edgeById[id].nameKey)))].join(', ')})` : ''}</li>)}</ul>}
            </div>
          )}
          {verified.length === 0 ? (
            <div role="alert" className="flex gap-3 rounded-2xl bg-terra-500 p-4 text-white"><Siren size={22} className="shrink-0" /><div className="text-[14px] font-semibold">No verified route for this visitor{blockers.length ? ` while ${blockers.join(' and ')} ${blockers.length > 1 ? 'are' : 'is'} unavailable` : ''}. CareWay would not show any route. The visitor is told so and offered staff help.</div></div>
          ) : (
            <>
              <div className="mb-2 text-[12px] font-bold uppercase tracking-[.07em] text-muted">{blocked ? 'Verified alternatives' : 'Verified routes'}</div>
              <ul className="flex flex-col gap-2" role="radiogroup" aria-label="Verified routes">{verified.map(({ r, v }, i) => (
                <li key={r.id}><button role="radio" aria-checked={shown?.r.id === r.id} onClick={() => setPick(i)} className={cx('flex w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-left', shown?.r.id === r.id ? 'border-teal-700 bg-teal-50' : 'border-line hover:border-teal-200')}>
                  <ShieldCheck size={20} className="shrink-0 text-okay-500" /><span className="min-w-0 flex-1"><span className="block text-[14px] font-bold text-navy-800">{i === 0 ? 'Fastest · ' : ''}{via(r)}</span><span className="flex items-center gap-3 text-[12.5px] font-medium text-muted"><Clock size={13} />{r.minutes} min<Ruler size={13} />{r.distance} m</span></span>
                  <Chip tone="ok" className="!px-2.5 !py-0.5 !text-[11.5px]">{v.checks.length}/{v.checks.length} checks</Chip></button></li>))}</ul>
              {shown && <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">{shown.v.checks.map((c) => <li key={c.id} className="flex items-start gap-2 text-[13px] font-medium"><Check size={15} className="mt-0.5 shrink-0 text-okay-500" />{S[c.id][0]}</li>)}</ul>}
            </>
          )}
          <p className="mt-4 text-[12px] font-medium text-muted">Only routes that pass all six Verifier checks are ever offered to visitors. A route that fails any check is never shown as safe.</p>
        </Panel>
        <Panel title="Map preview" icon={RouteIcon} pad={false}>
          <div className="p-4"><FloorMap conditions={scenario} route={shown?.r} progress={progress} you={from} dest={dest} tabHint={false} className="!rounded-2xl" /></div>
        </Panel>
      </div>
    </div>
  )
}
