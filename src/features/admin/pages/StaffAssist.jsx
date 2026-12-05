import { useState } from 'react'
import { Headset, Siren, Users, Timer, CircleCheck, ExternalLink, UserCheck, UserX, ShieldCheck } from 'lucide-react'
import { Chip, Button, cx } from '../../../components/ui'
import { store } from '../../../services/backend'
import { SELECTABLE, REASONS, outcomeLabel, rosterById } from '../../../data/staff'
import { Panel, Tabs, StatusChip, LangChip, SimChip, Empty, nodeName, destName, whoLabel, dur, clock, isActive } from '../../staff/shared'
import { Kpi, Toggle, Locked, useAdmin } from '../shared'
import { avg } from '../analytics'

export default function StaffAssist() {
  const { state, now, openInStaff } = useAdmin()
  const { requests, staffDuty } = state
  const [tab, setTab] = useState('requests')
  const [flt, setFlt] = useState('open')
  const help = requests.filter((r) => r.kind === 'help'), emg = requests.filter((r) => r.kind === 'emergency')
  const open = requests.filter(isActive)
  const ackMs = requests.filter((r) => r.acknowledgedAt).map((r) => r.acknowledgedAt - r.createdAt)
  const resMs = requests.filter((r) => r.resolvedAt).map((r) => r.resolvedAt - r.createdAt)
  const emgAck = emg.filter((r) => r.acknowledgedAt).map((r) => r.acknowledgedAt - r.createdAt)
  const resolved = requests.filter((r) => r.status === 'resolved').length
  const shown = requests.filter((r) => (flt === 'all' ? true : flt === 'open' ? isActive(r) : flt === 'help' ? r.kind === 'help' : flt === 'emergency' ? r.kind === 'emergency' : !isActive(r))).sort((a, b) => b.createdAt - a.createdAt)
  const load = (id) => open.filter((r) => r.assignee === id).length
  const done = (id) => requests.filter((r) => r.assignee === id && r.status === 'resolved').length
  const maxDone = Math.max(1, ...SELECTABLE.map((s) => done(s.id)))
  const onDuty = SELECTABLE.filter((s) => staffDuty[s.id] !== false).length
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Headset} tone="amber" label="Open requests" value={open.filter((r) => r.kind === 'help').length} sub={`${help.length} help requests in total`} />
        <Kpi icon={Timer} label="Average time to accept" value={ackMs.length ? dur(avg(ackMs)) : '—'} sub={`Average time to resolve ${resMs.length ? dur(avg(resMs)) : '—'}`} />
        <Kpi icon={Siren} tone={emg.some((r) => r.status === 'alerted') ? 'alert' : undefined} label="Emergencies" value={emg.filter(isActive).length} sub={`${emg.length} in total · avg acknowledge ${emgAck.length ? dur(avg(emgAck)) : '—'}`} />
        <Kpi icon={Users} label="Staff on duty" value={`${onDuty}/${SELECTABLE.length}`} sub={`${resolved} of ${requests.length} requests resolved`} />
      </div>
      <Tabs value={tab} onChange={setTab} options={[['requests', 'Assistance requests', requests.length], ['emergency', 'Emergency handover', emg.length], ['staff', 'Staff availability', SELECTABLE.length]]} />

      {tab === 'requests' && (
        <Panel title="Request status & resolution tracking" icon={Headset} pad={false} action={<Tabs value={flt} onChange={setFlt} options={[['open', 'Open'], ['help', 'Help'], ['emergency', 'Emergency'], ['closed', 'Closed'], ['all', 'All']]} />}>
          {shown.length === 0 ? <Empty icon={CircleCheck}>No requests in this view.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-[13.5px]">
              <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Ref</th><th>Visitor</th><th>Language</th><th>Location</th><th>Status</th><th>Assigned</th><th>Elapsed</th><th>Consent</th><th /></tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.id} className="border-b border-line/70 align-top">
                  <td className="px-5 py-3 font-bold text-navy-800">{r.id}<div className="text-[11.5px] font-medium text-muted">{r.kind === 'emergency' ? 'Emergency' : REASONS[r.reason]}</div></td>
                  <td className="py-3"><div className="font-semibold">{r.journey}</div><SimChip simulated={r.simulated} /></td>
                  <td className="py-3"><LangChip code={r.language} /></td>
                  <td className="py-3 font-medium">{nodeName(r.location)}{r.destination && <div className="text-[12px] text-muted">→ {destName(r.destination)}</div>}</td>
                  <td className="py-3"><StatusChip status={r.status} />{r.outcome && <div className="mt-1 text-[11.5px] font-medium text-muted">{outcomeLabel(r.outcome)}</div>}</td>
                  <td className="py-3 pr-2 font-medium">{whoLabel(r.assignee)}</td>
                  <td className="py-3 font-semibold tabular-nums">{dur((r.resolvedAt ?? now) - r.createdAt)}</td>
                  <td className="py-3 text-[12.5px] font-medium">{r.kind === 'emergency' ? 'Sent directly' : r.consent ? 'Given' : <span className="text-terra-700">None</span>}</td>
                  <td className="py-3 pr-5 text-right">{isActive(r) && <Button size="sm" variant="secondary" icon={ExternalLink} onClick={() => openInStaff(r.id)}>Open in staff console</Button>}</td>
                </tr>))}</tbody>
            </table></div>
          )}
        </Panel>
      )}

      {tab === 'emergency' && (
        <Panel title="Emergency handover monitoring" icon={Siren} pad={false}>
          <div className="flex gap-2.5 border-b border-line bg-navy-50 px-5 py-3 text-[13px] font-semibold text-navy-800"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-navy-700" />Staff take over every emergency. CareWay gives no medical advice and never activates hospital codes. Administration only watches the handover and does not respond.</div>
          {emg.length === 0 ? <Empty icon={ShieldCheck}>No emergencies recorded.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-[13.5px]">
              <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Ref</th><th>Visitor</th><th>Last known location</th><th>Alerted</th><th>Time to acknowledge</th><th>Status</th><th>Handled by</th><th>Outcome</th></tr></thead>
              <tbody>{emg.map((r) => { const ack = r.acknowledgedAt ? r.acknowledgedAt - r.createdAt : null, late = !ack && isActive(r) && now - r.createdAt > 60_000; return (
                <tr key={r.id} className={cx('border-b border-line/70 align-top', late && 'bg-terra-100/40')}>
                  <td className="px-5 py-3 font-bold text-navy-800">{r.id}</td>
                  <td className="py-3"><div className="font-semibold">{r.journey}</div><SimChip simulated={r.simulated} /></td>
                  <td className="py-3 font-medium">{nodeName(r.location)}</td>
                  <td className="py-3 font-medium">{clock(r.createdAt)}</td>
                  <td className={cx('py-3 font-bold tabular-nums', late && 'text-terra-700')}>{ack != null ? dur(ack) : isActive(r) ? <>{dur(now - r.createdAt)} <span className="text-[11.5px] font-bold">{late ? 'overdue' : 'waiting'}</span></> : '—'}</td>
                  <td className="py-3"><StatusChip status={r.status} /></td>
                  <td className="py-3 font-medium">{whoLabel(r.assignee)}</td>
                  <td className="py-3 pr-5 font-medium">{r.outcome ? outcomeLabel(r.outcome) : '—'}</td>
                </tr>) })}</tbody>
            </table></div>
          )}
        </Panel>
      )}

      {tab === 'staff' && (
        <Panel title="Staff availability & assignments" icon={Users} pad={false} action={<Chip tone="neutral" className="!text-[11.5px]">Roster is sample data</Chip>}>
          <ul className="divide-y divide-line">{SELECTABLE.map((s) => { const off = staffDuty[s.id] === false, n = load(s.id); return (
            <li key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <span className={cx('grid h-11 w-11 place-items-center rounded-xl text-[13px] font-extrabold', off ? 'bg-mist text-muted' : 'bg-teal-50 text-teal-800')}>{s.short}</span>
              <div className="min-w-[180px] flex-1"><div className="text-[14.5px] font-bold text-navy-800">{s.label}</div><div className="text-[12.5px] font-medium text-muted">{s.role} · {s.unit}</div></div>
              <div className="w-[200px]"><div className="flex justify-between text-[12px] font-semibold text-muted"><span>Resolved</span><span className="tabular-nums">{done(s.id)}</span></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-teal-600" style={{ width: `${(done(s.id) / maxDone) * 100}%` }} /></div></div>
              <div className="w-[120px] text-[13px] font-semibold">{n ? <Chip tone="amber" className="!px-2.5 !py-0.5 !text-[12px]">{n} active</Chip> : <span className="text-muted">No active request</span>}</div>
              <label className="flex items-center gap-2.5 text-[13px] font-bold">{off ? <UserX size={17} className="text-muted" /> : <UserCheck size={17} className="text-okay-500" />}<Toggle on={!off} label={`${s.label} on duty`} onChange={(v) => store.setDuty(s.id, v)} />{off ? 'Off duty' : 'On duty'}</label>
            </li>) })}</ul>
          <div className="border-t border-line px-5 py-3 text-[12.5px] font-medium text-muted">Off-duty staff cannot be chosen when requests are assigned in the staff console. Anyone already assigned keeps the request until it is reassigned.</div>
        </Panel>
      )}
    </div>
  )
}
