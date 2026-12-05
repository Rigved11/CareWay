import { useMemo, useState } from 'react'
import { Route as RouteIcon, ShieldCheck, ShieldX, Check, X, Grid3x3, Wrench, Info } from 'lucide-react'
import FloorMap from '../../../components/FloorMap'
import { Chip, cx } from '../../../components/ui'
import { EDGES, DESTINATIONS, START_NODES, assetByEdge, nodeById, edgeById } from '../../../data/hospital'
import { findRoutes, verifyRoute } from '../../../engine/routing'
import S from '../../../i18n/strings'
import { Panel, Tabs, Select, Field, Empty, nodeName, assetName, floorName, en } from '../../staff/shared'
import { AssetCard, assetIds, SL, useAdmin } from '../shared'

const PROFILES = [['std', 'Standard', {}], ['step', 'Step-free', { stepFree: true }], ['wheel', 'Wheelchair', { stepFree: true, wheelchair: true }], ['walker', 'Walker + rest', { stepFree: true, walker: true, rest: true }]]
const KIND = { corridor: 'Corridor', lift: 'Lift', stairs: 'Stairs' }

export default function RoutesAccess() {
  const { state } = useAdmin()
  const { conditions } = state
  const [tab, setTab] = useState('all')
  const [start, setStart] = useState('ent')
  const [cell, setCell] = useState(null) // {dest, prof}
  const status = (e) => { const a = assetByEdge[e.id]; return a ? conditions[a.id].status : 'open' }
  const segs = EDGES.filter((e) => tab === 'all' || (tab === 'approved' && e.approved) || (tab === 'staff' && !e.approved) || (tab === 'lifts' && e.kind === 'lift') || (tab === 'down' && status(e) !== 'open'))
  const dests = DESTINATIONS.filter((d) => d.enabled !== false)

  // Verification matrix: for every visible destination and mobility profile, does a route exist that passes ALL Verifier checks right now?
  const matrix = useMemo(() => dests.map((d) => ({ d, cols: PROFILES.map(([id, , needs]) => {
    if (d.node === start) return { id, here: true }
    const cands = findRoutes({ from: start, to: d.node, needs, conditions })
    const checked = cands.map((r) => ({ r, v: verifyRoute(r, needs, conditions) }))
    const good = checked.find((x) => x.v.verified)
    return { id, needs, good, first: checked[0] }
  }) })), [conditions, start, dests.length]) // eslint-disable-line
  const picked = cell && matrix.find((m) => m.d.id === cell.dest)?.cols.find((c) => c.id === cell.prof)
  const shown = picked && (picked.good ?? picked.first)
  const unv = matrix.reduce((n, m) => n + m.cols.filter((c) => !c.here && !c.good).length, 0)

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Approved route segments" icon={RouteIcon} pad={false} action={<Tabs value={tab} onChange={setTab} options={[['all', 'All', EDGES.length], ['approved', 'Approved'], ['staff', 'Not for visitors'], ['lifts', 'Lifts'], ['down', 'Unavailable']]} />}>
          {segs.length === 0 ? <Empty icon={ShieldCheck}>Nothing in this view. No segment is currently unavailable.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-[13.5px]">
              <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Segment</th><th>Type</th><th>Length · width</th><th>Step-free</th><th>Approval</th><th>Live status</th></tr></thead>
              <tbody>{segs.map((e) => { const st = status(e); return (
                <tr key={e.id} className={cx('border-b border-line/70 align-top', !e.approved && 'bg-mist/70')}>
                  <td className="px-5 py-3 font-bold text-navy-800">{en(e.nameKey)}<div className="text-[12px] font-medium text-muted">{nodeName(e.a)} → {nodeName(e.b)} · {floorName(e.a)}{floorName(e.a) !== floorName(e.b) ? ` to ${floorName(e.b)}` : ''}</div></td>
                  <td className="py-3 font-medium">{KIND[e.kind]}{e.seating && <div className="text-[12px] text-muted">Seating on route</div>}</td>
                  <td className="py-3 font-medium tabular-nums">{e.length} m · {e.width} cm</td>
                  <td className="py-3">{e.stepFree ? <Chip tone="ok" className="!px-2 !py-0.5 !text-[11.5px]">Step-free</Chip> : <Chip tone="alert" className="!px-2 !py-0.5 !text-[11.5px]">Has steps</Chip>}</td>
                  <td className="py-3">{e.approved ? <Chip tone="teal" icon={Check} className="!px-2 !py-0.5 !text-[11.5px]">Approved public route</Chip> : <Chip tone="neutral" className="!px-2 !py-0.5 !text-[11.5px]">Staff only, never used</Chip>}</td>
                  <td className="py-3 pr-3">{assetByEdge[e.id] ? <Chip tone={st === 'open' ? 'ok' : 'alert'} className="!px-2 !py-0.5 !text-[11.5px]">{SL[st]}</Chip> : <span className="text-[12px] font-medium text-muted">Fixed (no live feed)</span>}</td>
                </tr>) })}</tbody>
            </table></div>
          )}
        </Panel>
        <Panel title="Blocked corridors & lift restrictions" icon={Wrench} action={<Chip tone="neutral" className="!text-[11.5px]">Simulated feed</Chip>}>
          <div className="flex flex-col gap-3">{assetIds.map((id) => <AssetCard key={id} id={id} />)}</div>
        </Panel>
      </div>

      <Panel title="Route verification inspector" icon={Grid3x3} action={<div className="flex items-center gap-2"><span className="text-[12.5px] font-bold text-muted">Start at</span><Select label="Start point" value={start} onChange={(v) => { setStart(v); setCell(null) }} className="w-[210px]">{START_NODES.map((n) => <option key={n} value={n}>{nodeName(n)}</option>)}</Select></div>}>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] font-medium text-muted">{unv === 0 ? <Chip tone="ok" icon={ShieldCheck}>Every visible destination has a verified route for every profile</Chip> : <Chip tone="amber" icon={ShieldX}>{unv} combination{unv === 1 ? '' : 's'} with no verified route. Visitors are told so and offered staff help.</Chip>}<span>Select a cell to inspect it. Only verified routes are ever shown to visitors as usable.</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-[13.5px]">
          <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="py-2.5 pr-3">Destination</th>{PROFILES.map(([id, l]) => <th key={id}>{l}</th>)}</tr></thead>
          <tbody>{matrix.map((m) => (
            <tr key={m.d.id} className="border-b border-line/70"><td className="py-2.5 pr-3 font-bold text-navy-800">{S[m.d.nameKey][0]}<div className="text-[12px] font-medium text-muted">{floorName(m.d.node)}</div></td>
              {m.cols.map((c) => <td key={c.id} className="py-2 pr-2">{c.here ? <span className="text-[12px] text-muted">You are here</span> : (
                <button onClick={() => setCell({ dest: m.d.id, prof: c.id })} aria-pressed={cell?.dest === m.d.id && cell?.prof === c.id} className={cx('inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-bold ring-1 transition', c.good ? 'bg-okay-100 text-okay-700 ring-okay-500/30 hover:ring-okay-500' : 'bg-terra-100 text-terra-700 ring-terra-500/30 hover:ring-terra-500', cell?.dest === m.d.id && cell?.prof === c.id && 'ring-2 ring-navy-800')}>{c.good ? <><ShieldCheck size={15} />Verified · {c.good.r.minutes} min</> : <><ShieldX size={15} />Not verified</>}</button>)}</td>)}
            </tr>))}</tbody>
        </table></div>
        {picked && !shown && <p className="mt-4 rounded-2xl bg-mist px-4 py-3 text-[13px] font-semibold text-terra-700">The planner found no candidate route at all for this combination. Visitors would be told so and offered staff help.</p>}
        {shown && (
          <div className="mt-4 grid gap-4 rounded-2xl bg-mist p-4 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <div className="flex items-center gap-2 text-[14.5px] font-bold text-navy-800">{S[matrix.find((m) => m.d.id === cell.dest).d.nameKey][0]} · {PROFILES.find((p) => p[0] === cell.prof)[1]}{picked.good ? <Chip tone="ok" icon={ShieldCheck} className="!px-2 !py-0.5 !text-[11.5px]">Verified</Chip> : <Chip tone="alert" icon={ShieldX} className="!px-2 !py-0.5 !text-[11.5px]">Not verified</Chip>}</div>
              <ul className="mt-3 flex flex-col gap-1.5">{shown.v.checks.map((c) => <li key={c.id} className={cx('flex items-start gap-2 text-[13px] font-semibold', c.ok ? 'text-navy-800' : 'text-terra-700')}>{c.ok ? <Check size={15} className="mt-0.5 shrink-0 text-okay-500" /> : <X size={15} className="mt-0.5 shrink-0" />}<span>{S[c.id][0]}{!c.ok && c.bad.length ? ` (${[...new Set(c.bad.map((id) => (assetByEdge[id] ? assetName(assetByEdge[id].id) : en(edgeById[id].nameKey))))].join(', ')})` : ''}</span></li>)}</ul>
              {!picked.good && <p className="mt-3 flex gap-2 rounded-xl bg-white px-3 py-2 text-[12.5px] font-medium text-muted"><Info size={15} className="mt-0.5 shrink-0" />{shown ? 'This is the best candidate the planner found, shown only so you can see why it fails. It is never offered to visitors.' : 'The planner found no candidate route at all.'}</p>}
            </div>
            <FloorMap compact showTabs={false} conditions={conditions} route={shown.r} you={start} dest={shown.r.to} focusFloor={nodeById[start].floor} variant={picked.good ? 'route' : 'alert'} className="!rounded-xl" />
          </div>
        )}
      </Panel>
    </div>
  )
}
