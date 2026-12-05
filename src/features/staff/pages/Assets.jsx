import { useState } from 'react'
import { Building2, ShieldCheck, Activity, RefreshCw, CircleCheck, Info, WifiOff, Wifi } from 'lucide-react'
import { Button, Chip } from '../../../components/ui'
import { store } from '../../../services/backend'
import { ASSET_DEFS, assetByEdge } from '../../../data/hospital'
import { findRoutes, verifyRoute, FRESH_MS } from '../../../engine/routing'
import { SELECTABLE, rosterById } from '../../../data/staff'
import { useStaff, Panel, Select, Segmented, Field, assetName, ago, clock, StatusChip, SimChip, isActive } from '../shared'

const SL = { open: 'Open', out: 'Out of service', closed: 'Closed', restricted: 'Restricted' }
const REASON_OPTS = ['Maintenance', 'Cleaning', 'Overcrowding', 'Equipment fault', 'Staff-only use', 'Other']

/** Which active journeys would lose their verified route if `assetId` became `status`, and which can be rerouted. */
export function impact(journeys, conditions, assetId, status) {
  const next = { ...conditions, [assetId]: { ...conditions[assetId], status, lastVerifiedAt: Date.now() } }
  let rerouted = 0, stuck = 0
  journeys.filter((j) => j.route && !['arrived', 'emergency', 'assistance'].includes(j.status)).forEach((j) => {
    const i = Math.max(0, j.route.nodes.indexOf(j.node))
    const rem = { from: j.node, to: j.route.to, nodes: j.route.nodes.slice(i), edgeIds: j.route.edgeIds.slice(i) }
    if (rem.nodes.length < 2 || verifyRoute(rem, j.needs, next).verified) return
    const alt = findRoutes({ from: j.node, to: j.route.to, needs: j.needs, conditions: next }).find((r) => verifyRoute(r, j.needs, next).verified)
    alt ? rerouted++ : stuck++
  })
  return { rerouted, stuck }
}

export default function Assets() {
  const { state, now, responder } = useStaff()
  const { conditions, journeys, stale } = state
  const by = rosterById[responder]?.label
  const [asset, setAsset] = useState('lift1')
  const [status, setStatus] = useState('out')
  const [reason, setReason] = useState(REASON_OPTS[0])
  const [note, setNote] = useState('')
  const [back, setBack] = useState('')
  const [done, setDone] = useState('')
  const im = status === conditions[asset].status ? null : impact(journeys, conditions, asset, status)
  const canEdit = state.config.access.staffUpdateAssets
  const apply = () => {
    store.setAssetStatus(asset, status, { source: 'staff', by, note: [status === 'open' ? '' : reason, note].filter(Boolean).join(': '), expectedBack: back })
    setDone(`${assetName(asset)} set to ${SL[status].toLowerCase()}. Visitor maps and routes update now.`); setNote('')
  }
  const affected = (a) => journeys.filter((j) => j.route?.edgeIds.includes(a.edgeId) && j.status !== 'arrived').length
  return (
    <div className="flex flex-col gap-5">
      <Panel title="Lifts & corridors" icon={Building2} pad={false} action={<Chip tone="neutral" className="!text-[11.5px]">Status feed: simulated</Chip>}>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-[13.5px]">
          <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Asset</th><th>Status</th><th>Since</th><th>Last verified</th><th>Source</th><th>Journeys on it</th><th /></tr></thead>
          <tbody>{ASSET_DEFS.map((a) => { const c = conditions[a.id]; const age = now - c.lastVerifiedAt; const fresh = age <= FRESH_MS; return (
            <tr key={a.id} className="border-b border-line/70 align-top">
              <td className="px-5 py-3 font-bold text-navy-800">{assetName(a.id)}<div className="text-[12px] font-medium capitalize text-muted">{a.kind}{c.note && ` · ${c.note}`}{c.expectedBack && ` · back ~${c.expectedBack}`}</div></td>
              <td className="py-3"><Chip tone={c.status === 'open' ? 'ok' : 'alert'} className="!px-2.5 !py-0.5 !text-[12px]">{SL[c.status]}</Chip></td>
              <td className="py-3 font-medium">{clock(c.since)}</td>
              <td className="py-3"><span className={fresh ? 'font-semibold text-okay-700' : 'font-bold text-terra-700'}>{ago(c.lastVerifiedAt, now)}</span><div className="text-[11.5px] font-medium text-muted">{fresh ? 'Fresh: usable in routes' : 'Stale: routes using it are not verified'}</div></td>
              <td className="py-3 font-medium">{c.source === 'admin' ? 'Administrator' : c.source === 'staff' ? `Staff${c.by ? ` (${c.by})` : ''}` : 'Simulated feed'}</td>
              <td className="py-3 font-semibold">{affected(a)}</td>
              <td className="py-3 pr-5 text-right"><Button size="sm" variant="secondary" icon={ShieldCheck} onClick={() => store.confirmAsset(a.id, by)}>Confirm on site</Button></td>
            </tr>) })}
            {[['Stairs A', 'Not step-free. Never offered to visitors who need step-free routes.'], ['Radiology to Casualty staff corridor', 'Staff only, not an approved public route. Never used for visitors.']].map(([n, t]) => <tr key={n} className="border-b border-line/70 last:border-0 bg-mist/60"><td className="px-5 py-3 font-bold text-navy-800">{n}</td><td colSpan={6} className="py-3 pr-5 font-medium text-muted"><Info size={14} className="mr-1.5 inline" />{t}</td></tr>)}
          </tbody>
        </table></div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Report a change" icon={Activity}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Asset"><Select label="Asset" value={asset} onChange={(v) => { setAsset(v); setDone('') }}>{ASSET_DEFS.map((a) => <option key={a.id} value={a.id}>{assetName(a.id)}</option>)}</Select></Field>
            <Field label="Reason"><Select label="Reason" value={reason} onChange={setReason}>{REASON_OPTS.map((r) => <option key={r}>{r}</option>)}</Select></Field>
            <Field label="New status" className="sm:col-span-2"><Segmented label="New status" value={status} onChange={(v) => { setStatus(v); setDone('') }} options={Object.entries(SL)} /></Field>
            <Field label="Note (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Short note for the team" className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line px-3 text-[14px] font-medium outline-none focus:border-teal-600" /></Field>
            <Field label="Expected back (optional)"><input value={back} onChange={(e) => setBack(e.target.value)} placeholder="e.g. 16:30" className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line px-3 text-[14px] font-medium outline-none focus:border-teal-600" /></Field>
          </div>
          <div className="mt-4 rounded-2xl bg-mist p-4 text-[13.5px] font-medium">
            <div className="mb-1 text-[11.5px] font-bold uppercase tracking-[.07em] text-muted">Impact preview</div>
            {!im ? 'This asset already has that status.' : status === 'open' ? 'Reopening makes the asset available to the planner again. Visitors are not moved automatically.' : <>{im.rerouted} active {im.rerouted === 1 ? 'journey' : 'journeys'} would be rerouted on a verified alternative. {im.stuck ? <b className="text-terra-700">{im.stuck} would have no verified route and are handed to staff.</b> : 'None would be left without a verified route.'}</>}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><Button icon={RefreshCw} size="md" onClick={apply} disabled={!im || !canEdit}>Apply to live status</Button>{!canEdit && <span className="text-[13px] font-semibold text-terra-700">Administration has turned off staff status changes. You can still confirm on site.</span>}{done && <span role="status" className="flex items-center gap-1.5 text-[13.5px] font-semibold text-okay-700"><CircleCheck size={17} />{done}</span>}</div>
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel title="Status feed health" icon={stale ? WifiOff : Wifi}>
            <p className="text-[13.5px] font-medium text-muted">Simulated feed. {stale ? 'Frozen: lift data stopped refreshing, so the Verifier refuses every route that depends on a lift or closable corridor until it is restored.' : 'Healthy: each asset is re-stamped about every 10 seconds. Routes need a stamp under 90 seconds old.'}</p>
            <div className="mt-3 flex flex-wrap gap-2"><Button size="md" variant={stale ? 'primary' : 'secondary'} icon={stale ? Wifi : WifiOff} onClick={() => store.setStale(!stale)}>{stale ? 'Restore feed' : 'Simulate feed outage'}</Button><Button size="md" variant="ghost" onClick={() => store.reopenAll()}>Reopen everything</Button></div>
          </Panel>
          <Panel title="Recent changes" icon={Activity} pad={false}>
            <ul className="max-h-[220px] divide-y divide-line overflow-y-auto">{state.events.filter((e) => e.type === 'asset' || e.type === 'feed').slice(0, 8).map((e, i) => <li key={i} className="flex gap-3 px-5 py-2.5 text-[13px] font-medium"><span className="text-muted">{clock(e.t)}</span>{e.type === 'feed' ? (e.stale ? 'Feed frozen' : 'Feed restored') : e.id === 'all' ? 'All reopened' : `${assetName(e.id)}: ${SL[e.status]}${e.note ? ` (${e.note})` : ''}`}</li>)}{!state.events.some((e) => e.type === 'asset' || e.type === 'feed') && <li className="px-5 py-5 text-center text-[13px] text-muted">No changes yet.</li>}</ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}
