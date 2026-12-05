import { useMemo, useState } from 'react'
import { MapPinned, Plus, Search, Pencil, Eye, EyeOff, Trash2, X, Check, ShieldCheck, TriangleAlert, Footprints, Armchair, Accessibility, Bath, Lock } from 'lucide-react'
import FloorMap from '../../../components/FloorMap'
import { Button, Chip, cx } from '../../../components/ui'
import { DEST_ICONS } from '../../../components/destIcons'
import { NODES, nodeById } from '../../../data/hospital'
import { findRoutes, verifyRoute } from '../../../engine/routing'
import { store } from '../../../services/backend'
import S from '../../../i18n/strings'
import { Panel, Tabs, Select, Field, Empty, nodeName, floorName, en } from '../../staff/shared'
import { Toggle, Locked, useAdmin } from '../shared'

const CATS = ['Clinic', 'Diagnostics', 'Pharmacy', 'Services', 'Wards', 'Facilities', 'Emergency']
const ACC = [['stepFreeEntrance', 'Step-free entrance', Footprints], ['wheelchair', 'Wheelchair accessible', Accessibility], ['restroom', 'Accessible restroom nearby', Bath], ['seating', 'Seating nearby', Armchair]]
const PLACES = NODES.filter((n) => n.type !== 'lift')
const blank = () => ({ id: null, en: '', hi: '', mr: '', node: 'rad', icon: 'Building2', category: 'Clinic', access: { stepFreeEntrance: true, wheelchair: true, restroom: false, seating: false, note: '' } })

/** Is there a verified step-free route from the main entrance to this checkpoint right now? Same Planner + Verifier as the visitor app. */
function reach(node, conditions) {
  if (node === 'ent') return true
  const needs = { stepFree: true, wheelchair: true }
  return findRoutes({ from: 'ent', to: node, needs, conditions }).some((r) => verifyRoute(r, needs, conditions).verified)
}

export default function Directory() {
  const { state } = useAdmin()
  const { directory, journeys, requests, conditions, config } = state
  const can = config.access.adminEditDirectory
  const [floor, setFloor] = useState('all')
  const [q, setQ] = useState('')
  const [show, setShow] = useState('all')
  const [form, setForm] = useState(null)
  const [msg, setMsg] = useState('')
  const rows = directory.filter((d) => (floor === 'all' || String(d.floor) === floor) && (show === 'all' || (show === 'on' ? d.enabled : !d.enabled)) && (!q || S[d.nameKey].join(' ').toLowerCase().includes(q.toLowerCase()) || d.category.toLowerCase().includes(q.toLowerCase())))
  const use = (d) => ({ j: journeys.filter((j) => j.dest === d.id && j.status !== 'arrived').length, r: requests.filter((r) => r.destination === d.id && !['resolved', 'cancelled'].includes(r.status)).length })
  const edit = (d) => setForm({ id: d.id, en: S[d.nameKey][0], hi: S[d.nameKey][1], mr: S[d.nameKey][2], node: d.node, icon: d.icon, category: d.category, access: { ...d.access }, custom: d.custom })
  const valid = form && form.en.trim() && form.node
  const save = () => {
    const names = { en: form.en, hi: form.hi, mr: form.mr }
    if (form.id) { store.directoryAct('update', { id: form.id, names, node: form.node, icon: form.icon, category: form.category, access: form.access }); setMsg(`${form.en} updated. The visitor app shows the change now.`) }
    else { store.directoryAct('add', { names, node: form.node, icon: form.icon, category: form.category, access: form.access }); setMsg(`${form.en} added. Visitors can search for it now.`) }
    setForm(null)
  }
  const preview = form && reach(form.node, conditions)
  const counts = useMemo(() => ({ on: directory.filter((d) => d.enabled).length, off: directory.filter((d) => !d.enabled).length }), [directory])
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={floor} onChange={setFloor} options={[['all', 'All floors', directory.length], ['0', 'Ground', directory.filter((d) => d.floor === 0).length], ['1', 'Floor 1', directory.filter((d) => d.floor === 1).length]]} />
        <Select label="Status filter" value={show} onChange={setShow} className="w-[150px]"><option value="all">All statuses</option><option value="on">Enabled ({counts.on})</option><option value="off">Disabled ({counts.off})</option></Select>
        <label className="relative block w-full max-w-[260px]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search directory" placeholder="Search locations" className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line bg-white pl-9 pr-3 text-[14px] font-medium outline-none focus:border-teal-600" /></label>
        <Button className="ml-auto" size="md" icon={Plus} disabled={!can} onClick={() => { setMsg(''); setForm(blank()) }}>Add location</Button>
      </div>
      {!can && <div className="flex items-center gap-2 rounded-2xl bg-amberx-100 px-4 py-2.5 text-[13.5px] font-semibold text-amberx-700"><Lock size={15} />Directory editing is switched off (Privacy &amp; audit, Access control).</div>}
      {msg && <div role="status" className="flex items-center gap-2 rounded-2xl bg-okay-100 px-4 py-2.5 text-[13.5px] font-semibold text-okay-700"><Check size={16} />{msg}</div>}

      <div className={cx('grid grid-cols-[minmax(0,1fr)] gap-5', form && 'xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]')}>
        <Panel title="Departments & destinations" icon={MapPinned} pad={false} action={<span className="text-[12.5px] font-semibold text-muted">{rows.length} shown · what visitors can choose</span>}>
          {rows.length === 0 ? <Empty icon={MapPinned}>No locations match.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-[13.5px]">
              <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Location</th><th>Floor · checkpoint</th><th>Accessibility</th><th>In use</th><th>Status</th><th className="pr-5 text-right">Actions</th></tr></thead>
              <tbody>{rows.map((d) => { const I = DEST_ICONS[d.icon] ?? DEST_ICONS.Building2, u = use(d); return (
                <tr key={d.id} className={cx('border-b border-line/70 align-top', !d.enabled && 'bg-mist/70 text-muted')}>
                  <td className="px-5 py-3"><div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><I size={18} /></span><div><div className="font-bold text-navy-800">{S[d.nameKey][0]}{d.custom && <Chip tone="navy" className="ml-2 !px-2 !py-0 !text-[10.5px]">Added</Chip>}</div><div className="text-[12px] font-medium text-muted">{S[d.nameKey][1]} · {S[d.nameKey][2]}</div><div className="text-[11.5px] font-semibold text-muted">{d.category}</div></div></div></td>
                  <td className="py-3 font-medium">{floorName(d.node)}<div className="text-[12px] text-muted">{nodeName(d.node)}</div></td>
                  <td className="py-3 pr-2"><div className="flex max-w-[230px] flex-wrap gap-1">{ACC.filter(([k]) => d.access[k]).map(([k, l]) => <Chip key={k} tone="ok" className="!px-2 !py-0.5 !text-[11px]">{l}</Chip>)}{!ACC.some(([k]) => d.access[k]) && <span className="text-[12px]">None recorded</span>}</div>{d.access.note && <div className="mt-1 max-w-[230px] text-[11.5px] font-medium text-muted">{d.access.note}</div>}</td>
                  <td className="py-3 text-[12.5px] font-semibold">{u.j} journey{u.j === 1 ? '' : 's'}<div className="font-medium text-muted">{u.r} open request{u.r === 1 ? '' : 's'}</div></td>
                  <td className="py-3">{d.locked ? <Locked>Always on</Locked> : <label className="flex items-center gap-2 text-[12.5px] font-bold"><Toggle on={d.enabled} disabled={!can} label={`${S[d.nameKey][0]} visible to visitors`} onChange={() => store.directoryAct('toggle', { id: d.id })} />{d.enabled ? 'Enabled' : 'Disabled'}</label>}</td>
                  <td className="py-3 pr-5"><div className="flex justify-end gap-1.5"><Button size="sm" variant="secondary" icon={Pencil} disabled={!can} onClick={() => { setMsg(''); edit(d) }} aria-label={`Edit ${S[d.nameKey][0]}`}>Edit</Button>{d.custom && <Button size="sm" variant="ghost" icon={Trash2} disabled={!can || u.j > 0} title={u.j ? 'Active journeys are heading here. Disable it instead.' : 'Remove'} aria-label={`Remove ${S[d.nameKey][0]}`} onClick={() => { store.directoryAct('remove', { id: d.id }); setMsg(`${S[d.nameKey][0]} removed.`) }} />}</div></td>
                </tr>) })}</tbody>
            </table></div>
          )}
        </Panel>

        {form && (
          <Panel title={form.id ? 'Edit location' : 'Add location'} icon={Pencil} action={<button aria-label="Close form" onClick={() => setForm(null)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-mist"><X size={17} /></button>}>
            <form onSubmit={(e) => { e.preventDefault(); if (valid) save() }} className="flex flex-col gap-4">
              <Field label="Name (English) *"><input value={form.en} onChange={(e) => setForm({ ...form, en: e.target.value })} aria-label="Name in English" required className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line px-3 text-[14px] font-medium outline-none focus:border-teal-600" /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name (हिन्दी)"><input lang="hi" value={form.hi} onChange={(e) => setForm({ ...form, hi: e.target.value })} aria-label="Name in Hindi" className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line px-3 text-[14px] font-medium outline-none focus:border-teal-600" /></Field>
                <Field label="Name (मराठी)"><input lang="mr" value={form.mr} onChange={(e) => setForm({ ...form, mr: e.target.value })} aria-label="Name in Marathi" className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line px-3 text-[14px] font-medium outline-none focus:border-teal-600" /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Category"><Select label="Category" value={form.category} onChange={(v) => setForm({ ...form, category: v })}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                <Field label="Floor-plan checkpoint"><Select label="Checkpoint" value={form.node} onChange={(v) => setForm({ ...form, node: v })}>{PLACES.map((n) => <option key={n.id} value={n.id}>{en('floor_' + n.floor)} · {en('n_' + n.id)}</option>)}</Select></Field>
              </div>
              <Field label="Icon"><div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Icon">{Object.entries(DEST_ICONS).map(([k, I]) => <button type="button" key={k} role="radio" aria-checked={form.icon === k} aria-label={k} onClick={() => setForm({ ...form, icon: k })} className={cx('grid h-10 w-10 place-items-center rounded-xl border-[1.5px]', form.icon === k ? 'border-teal-700 bg-teal-50 text-teal-800' : 'border-line text-muted hover:border-teal-200')}><I size={18} /></button>)}</div></Field>
              <Field label="Accessibility information (shown to visitors as chips)"><div className="grid gap-2 sm:grid-cols-2">{ACC.map(([k, l, I]) => <label key={k} className={cx('flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] px-3 text-[13.5px] font-semibold', form.access[k] ? 'border-teal-700 bg-teal-50' : 'border-line')}><input type="checkbox" className="h-4 w-4 accent-teal-700" checked={!!form.access[k]} onChange={(e) => setForm({ ...form, access: { ...form.access, [k]: e.target.checked } })} /><I size={16} />{l}</label>)}</div></Field>
              <Field label="Staff note (not shown to visitors)"><textarea value={form.access.note} onChange={(e) => setForm({ ...form, access: { ...form.access, note: e.target.value } })} rows={2} aria-label="Accessibility note" placeholder="e.g. Lowered counter, ramp on the left" className="w-full rounded-xl border-[1.5px] border-line px-3 py-2 text-[14px] font-medium outline-none focus:border-teal-600" /></Field>
              <div className="flex flex-col gap-2 rounded-2xl bg-mist p-3.5">
                <div className="flex items-center gap-2 text-[12.5px] font-bold text-navy-800">{preview ? <Chip tone="ok" icon={ShieldCheck} className="!px-2.5 !py-0.5 !text-[12px]">Step-free route verified</Chip> : <Chip tone="alert" icon={TriangleAlert} className="!px-2.5 !py-0.5 !text-[12px]">No verified step-free route right now</Chip>}<span className="font-medium text-muted">from the main entrance</span></div>
                <FloorMap compact showTabs={false} conditions={conditions} dest={form.node} focusFloor={nodeById[form.node].floor} className="!rounded-xl" />
                <p className="text-[12px] font-medium text-muted">Locations attach to an existing checkpoint on the approved floor plan. Routes to them use only approved, verified corridors and lifts.</p>
              </div>
              <div className="flex gap-2"><Button size="md" icon={Check} type="submit" disabled={!valid}>{form.id ? 'Save changes' : 'Add location'}</Button><Button size="md" variant="secondary" type="button" onClick={() => setForm(null)}>Cancel</Button></div>
            </form>
          </Panel>
        )}
      </div>

      <Panel title="Floor-plan checkpoints" icon={MapPinned} pad={false} action={<span className="text-[12.5px] font-semibold text-muted">Read-only. The approved floor plan is not edited here.</span>}>
        <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">{[0, 1].flatMap((f) => PLACES.filter((n) => n.floor === f).map((n) => { const at = directory.filter((d) => d.node === n.id); return <div key={n.id} className="bg-white px-5 py-3"><div className="text-[13.5px] font-bold text-navy-800">{nodeName(n.id)}</div><div className="text-[12px] font-medium text-muted">{floorName(n.id)} · {at.length} location{at.length === 1 ? '' : 's'}{at.length ? `: ${at.map((d) => S[d.nameKey][0]).join(', ')}` : ''}</div></div> }))}</div>
      </Panel>
    </div>
  )
}
