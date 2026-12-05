import { useMemo, useState } from 'react'
import { ShieldCheck, FileText, ClipboardList, Clock3, KeyRound, EyeOff, Trash2, Search, Check, Lock, Handshake } from 'lucide-react'
import { Button, Chip, cx } from '../../../components/ui'
import { store } from '../../../services/backend'
import { NEED_LABELS, LANG_NAME } from '../../../data/staff'
import { Panel, Tabs, Select, Empty, Field, LangChip, SimChip, NeedChips, StatusChip, REQ_STATUS, destName, clock, nodeName } from '../../staff/shared'
import { Toggle, Locked, Kpi, useAdmin } from '../shared'

const NOT_COLLECTED = ['Name', 'Phone number', 'Address or ID number', 'Diagnosis or medical history', 'Photos or voice recordings', 'Exact GPS position (only the last floor-plan checkpoint)', 'Device or account identifiers']
const OUTCOME = { arrived: ['Arrived', 'ok'], abandoned: ['Left the app', 'neutral'], emergency: ['Emergency handover', 'alert'] }
const CAT = { all: 'All activity', lift: 'Lifts & corridors', request: 'Requests', emergency: 'Emergencies', directory: 'Directory', config: 'Settings', privacy: 'Privacy' }

function Records() {
  const { state } = useAdmin()
  const [q, setQ] = useState('')
  const live = state.journeys.map((j) => ({ id: j.id, language: j.language, needs: j.needs, dest: j.dest, simulated: j.simulated, status: j.status, minutes: null, replans: j.replans || 0, live: true }))
  const done = state.journeyLog.map((j) => ({ ...j, status: j.outcome, live: false }))
  const all = [...live, ...done].filter((r) => !q || r.id.includes(q.toLowerCase()))
  if (!state.config.access.adminViewRecords) return <Panel><Empty icon={Lock}>Viewing anonymous journey records is switched off for Administrators (Access control tab).</Empty></Panel>
  return (
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <Panel title="Anonymous journey records" icon={FileText} pad={false} action={<label className="relative block w-[220px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search records" placeholder="Search anonymous ID" className="min-h-[38px] w-full rounded-xl border-[1.5px] border-line bg-mist pl-9 pr-3 text-[13.5px] font-medium outline-none focus:border-teal-600" /></label>}>
        {all.length === 0 ? <Empty icon={FileText}>No records yet. Journeys appear here as visitors use the app or the simulator runs.</Empty> : (
          <div className="max-h-[520px] overflow-auto"><table className="w-full min-w-[640px] text-left text-[13.5px]">
            <thead className="sticky top-0 bg-white"><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Anonymous ID</th><th>Language</th><th>Needs</th><th>Destination</th><th>State</th><th>Assistance</th></tr></thead>
            <tbody>{all.map((r) => <tr key={r.id + r.live} className="border-b border-line/70 align-top"><td className="px-5 py-2.5 font-bold text-navy-800"><span className="flex items-center gap-2">{r.id}<SimChip simulated={r.simulated} /></span></td><td><LangChip code={r.language} /></td><td className="pr-2"><NeedChips needs={r.needs} /></td><td className="font-medium">{destName(r.dest)}</td><td>{r.live ? <Chip tone="teal" className="!px-2 !py-0.5 !text-[11.5px]">In progress</Chip> : <Chip tone={OUTCOME[r.status]?.[1] ?? 'neutral'} className="!px-2 !py-0.5 !text-[11.5px]">{OUTCOME[r.status]?.[0] ?? r.status}</Chip>}</td><td className="text-[12.5px] font-medium">{r.emergency ? 'Emergency' : r.helped ? 'Help requested' : '—'}</td></tr>)}</tbody>
          </table></div>
        )}
      </Panel>
      <Panel title="Data minimisation" icon={EyeOff}>
        <p className="text-[13.5px] font-medium text-muted">Journey records hold only a random per-session ID, language, mobility needs, destination and route progress. CareWay does not collect or store:</p>
        <ul className="mt-3 flex flex-col gap-2">{NOT_COLLECTED.map((n) => <li key={n} className="flex items-start gap-2.5 text-[13.5px] font-semibold text-navy-800"><EyeOff size={16} className="mt-0.5 shrink-0 text-teal-700" />{n}</li>)}</ul>
        <p className="mt-4 rounded-xl bg-mist px-3 py-2 text-[12.5px] font-medium text-muted">A new ID is generated for every journey. Records cannot be linked to a person.</p>
      </Panel>
    </div>
  )
}

function Consent() {
  const { state } = useAdmin()
  const help = state.requests.filter((r) => r.kind === 'help'), emg = state.requests.filter((r) => r.kind === 'emergency')
  const withConsent = help.filter((r) => r.consent).length
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi icon={Handshake} label="Help requests with consent" value={`${withConsent}/${help.length}`} sub="Consent is required before any request is sent" />
        <Kpi icon={ShieldCheck} tone="alert" label="Emergency alerts" value={emg.length} sub="Sent directly to staff, no consent step" />
        <Kpi icon={EyeOff} label="Requests carrying names or medical data" value="0" sub="Not collected by design" />
      </div>
      <Panel title="Consent indicator per request" icon={Handshake} pad={false}>
        <div className="max-h-[440px] overflow-auto"><table className="w-full min-w-[640px] text-left text-[13.5px]"><thead className="sticky top-0 bg-white"><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Ref</th><th>Anonymous ID</th><th>Type</th><th>Time</th><th>Consent</th><th>Status</th></tr></thead>
          <tbody>{state.requests.map((r) => <tr key={r.id} className="border-b border-line/70"><td className="px-5 py-2.5 font-bold text-navy-800">{r.id}</td><td className="font-semibold">{r.journey} <SimChip simulated={r.simulated} /></td><td className="font-medium">{r.kind === 'emergency' ? 'Emergency' : 'Help'}</td><td className="font-medium">{clock(r.createdAt)}</td><td>{r.kind === 'emergency' ? <Chip tone="navy" className="!px-2.5 !py-0.5 !text-[12px]">Sent directly</Chip> : r.consent ? <Chip tone="ok" icon={Check} className="!px-2.5 !py-0.5 !text-[12px]">Consent given</Chip> : <Chip tone="alert" className="!px-2.5 !py-0.5 !text-[12px]">No consent</Chip>}</td><td><StatusChip status={r.status} /></td></tr>)}</tbody></table></div>
      </Panel>
    </div>
  )
}

function Audit() {
  const { state } = useAdmin()
  const [cat, setCat] = useState('all'), [q, setQ] = useState('')
  const rows = state.audit.filter((a) => (cat === 'all' || a.cat === cat) && (!q || `${a.actor} ${a.action} ${a.detail}`.toLowerCase().includes(q.toLowerCase())))
  return (
    <Panel title="Audit log" icon={ClipboardList} pad={false} action={<><Select label="Category" value={cat} onChange={setCat} className="w-[190px]">{Object.entries(CAT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select><label className="relative block w-[200px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search audit log" placeholder="Search" className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line bg-mist pl-9 pr-3 text-[13.5px] font-medium outline-none focus:border-teal-600" /></label></>}>
      {rows.length === 0 ? <Empty icon={ClipboardList}>No audit entries match.</Empty> : (
        <div className="max-h-[560px] overflow-auto"><table className="w-full min-w-[760px] text-left text-[13.5px]"><thead className="sticky top-0 bg-white"><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Time</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead>
          <tbody>{rows.map((a, i) => <tr key={i} className="border-b border-line/70 align-top"><td className="whitespace-nowrap px-5 py-2.5 font-medium tabular-nums text-muted">{new Date(a.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} {clock(a.t)}</td><td className="py-2.5 font-semibold">{a.actor}{a.simulated && <Chip tone="neutral" className="ml-2 !px-2 !py-0 !text-[10.5px]">Simulated</Chip>}</td><td className="py-2.5 font-bold text-navy-800">{a.action}</td><td className="py-2.5 pr-5 font-medium text-muted">{a.detail}</td></tr>)}</tbody></table></div>
      )}
      <div className="border-t border-line px-5 py-3 text-[12.5px] font-medium text-muted">Entries record who did what and when, using anonymous visitor IDs only. Older rows marked Simulated are sample entries.</div>
    </Panel>
  )
}

function Retention() {
  const { state } = useAdmin()
  const r = state.config.retention
  const [res, setRes] = useState(null)
  const prev = store.purge(true)
  const Row = ({ k, label, opts, hint }) => <Field label={label}><Select label={label} value={String(r[k])} onChange={(v) => store.setConfig('retention', { [k]: +v })}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select><p className="mt-1 text-[12px] font-medium text-muted">{hint}</p></Field>
  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
      <Panel title="Data retention" icon={Clock3}>
        <div className="grid gap-5 sm:grid-cols-3">
          <Row k="journeys" label="Journey records & feedback" opts={[[7, '7 days'], [14, '14 days'], [30, '30 days']]} hint="Also limits the analytics window." />
          <Row k="requests" label="Closed requests" opts={[[1, '1 day'], [30, '30 days'], [90, '90 days'], [365, '1 year']]} hint="Open requests are never purged." />
          <Row k="audit" label="Audit log" opts={[[1, '1 day'], [30, '30 days'], [365, '1 year']]} hint="Keep longer than other records." />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-mist p-4 text-[13.5px] font-medium">
          <span className="flex-1">With these settings a purge would remove <b>{prev.journeys}</b> journey/feedback, <b>{prev.requests}</b> request and <b>{prev.audit}</b> audit record(s).</span>
          <Button size="sm" variant="danger" icon={Trash2} disabled={!prev.journeys && !prev.requests && !prev.audit} onClick={() => setRes(store.purge(false))}>Run purge now</Button>
        </div>
        {res && <p role="status" className="mt-3 flex items-center gap-2 text-[13.5px] font-semibold text-okay-700"><Check size={16} />Purge done: {res.journeys} journey/feedback, {res.requests} request and {res.audit} audit record(s) removed.</p>}
      </Panel>
      <Panel title="How retention works here" icon={ShieldCheck}>
        <ul className="flex flex-col gap-2.5 text-[13.5px] font-medium text-muted"><li>The purge is a simulation of the scheduled job a real backend will run. It acts on this browser's data.</li><li>The sample history of previous days is limited by the journey retention setting. Pick 7 days on the Executive dashboard to see it shrink.</li><li>Every purge and every change to retention is written to the audit log.</li></ul>
      </Panel>
    </div>
  )
}

function Access() {
  const { state } = useAdmin()
  const a = state.config.access
  const set = (k) => (v) => store.setConfig('access', { [k]: v })
  const Cell = ({ on, k, label }) => k ? <span className="flex items-center gap-2"><Toggle on={a[k]} onChange={set(k)} label={label} /><span className="text-[12px] font-bold">{a[k] ? 'Allowed' : 'Off'}</span></span> : on === null ? <span className="text-[12px] font-semibold text-muted">—</span> : <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold">{on ? <><Check size={14} className="text-okay-500" />Allowed</> : <><Lock size={13} className="text-muted" />Never</>}</span>
  const rows = [
    ['View anonymous journey records', false, true, 'adminViewRecords', 'Enforced: hides the Records tab', 'adminViewRecords'],
    ['Respond to assistance & emergency requests', false, true, false, 'Fixed: administrators monitor, staff respond'],
    ['Update lift & corridor status', false, 'staffUpdateAssets', 'adminEditAssets', 'Enforced in both consoles'],
    ['View request history', false, 'staffViewHistory', true, 'Enforced in the staff console'],
    ['Edit directory', false, false, 'adminEditDirectory', 'Enforced: locks Directory editing'],
    ['Record a hospital code activation', false, true, false, 'Fixed: authorised staff only, never the AI'],
  ]
  return (
    <Panel title="Role-based access control" icon={KeyRound} pad={false} action={<Chip tone="neutral" className="!text-[11.5px]">Simulated sign-in. Real authentication needs the backend.</Chip>}>
      <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-[13.5px]">
        <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Permission</th><th>Visitor</th><th>Hospital staff</th><th>Administrator</th><th>CareWay AI</th><th className="pr-5">Enforcement</th></tr></thead>
        <tbody>{rows.map(([label, vis, staff, admin, enf]) => (
          <tr key={label} className="border-b border-line/70"><td className="px-5 py-3 font-bold text-navy-800">{label}</td>
            <td><Cell on={vis} /></td>
            <td>{typeof staff === 'string' ? <Cell k={staff} label={`Staff: ${label}`} /> : <Cell on={staff} />}</td>
            <td>{typeof admin === 'string' ? <Cell k={admin} label={`Administrator: ${label}`} /> : <Cell on={admin} />}</td>
            <td><Cell on={false} /></td>
            <td className="pr-5 text-[12px] font-medium text-muted">{enf}</td></tr>))}</tbody>
      </table></div>
      <div className="border-t border-line px-5 py-3 text-[12.5px] font-medium text-muted">Toggles apply immediately in this prototype. Locked rows are safety rules and cannot be changed. The AI never records or triggers hospital codes.</div>
    </Panel>
  )
}

export default function Privacy() {
  const { state } = useAdmin()
  const [tab, setTab] = useState('records')
  const V = { records: Records, consent: Consent, audit: Audit, retention: Retention, access: Access }[tab]
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2.5 rounded-2xl bg-teal-50 px-4 py-3 text-[13.5px] font-semibold text-teal-900"><ShieldCheck size={18} className="shrink-0 text-teal-700" />Privacy first: no names, phone numbers, diagnoses or medical details are collected, shown or exported anywhere in CareWay.</div>
      <Tabs value={tab} onChange={setTab} options={[['records', 'Anonymous records'], ['consent', 'Consent'], ['audit', 'Audit log', state.audit.length], ['retention', 'Data retention'], ['access', 'Access control']]} />
      <V />
    </div>
  )
}
