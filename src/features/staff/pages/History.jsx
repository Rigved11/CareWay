import { useState } from 'react'
import { History as HIcon, Inbox } from 'lucide-react'
import { Tabs, Panel, Empty, StatusChip, LangChip, SimChip, useStaff, isActive, nodeName, destName, whoLabel, dur, clock } from '../shared'
import { REASONS, outcomeLabel } from '../../../data/staff'

export default function History() {
  const { state, query } = useStaff()
  const [tab, setTab] = useState('all')
  if (!state.config.access.staffViewHistory) return <Panel><Empty icon={HIcon}>Request history is switched off for staff by Administration (Privacy &amp; access).</Empty></Panel>
  const q = query.trim().toLowerCase()
  const done = state.requests.filter((r) => !isActive(r))
  const rows = done.filter((r) => (tab === 'all' || (tab === 'emergency' ? r.kind === 'emergency' : tab === 'cancelled' ? r.status === 'cancelled' : r.kind === 'help' && r.status === 'resolved')) && (!q || r.journey.includes(q) || r.id.toLowerCase().includes(q))).sort((a, b) => (b.resolvedAt ?? b.updatedAt) - (a.resolvedAt ?? a.updatedAt))
  const resolved = done.filter((r) => r.status === 'resolved' && r.resolvedAt)
  const avg = resolved.length ? resolved.reduce((s, r) => s + (r.resolvedAt - r.createdAt), 0) / resolved.length : 0
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {[['Closed requests', done.length], ['Average time to resolve', avg ? dur(avg) : '—'], ['Emergencies handled', done.filter((r) => r.kind === 'emergency').length]].map(([l, v]) => <div key={l} className="rounded-3xl border border-line bg-white p-5 shadow-card"><div className="text-[30px] font-extrabold leading-none text-navy-800">{v}</div><div className="mt-1.5 text-[13px] font-bold text-muted">{l}</div></div>)}
      </div>
      <Tabs value={tab} onChange={setTab} options={[['all', 'All', done.length], ['help', 'Help resolved'], ['emergency', 'Emergencies'], ['cancelled', 'Cancelled']]} />
      <Panel title="Request history" icon={HIcon} pad={false} action={<span className="text-[12.5px] font-semibold text-muted">Anonymous IDs only. Seeded rows are simulated.</span>}>
        {rows.length === 0 ? <Empty icon={Inbox}>No closed requests match.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-[13.5px]">
            <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-5 py-2.5">Ref</th><th>Visitor</th><th>Type / reason</th><th>Language</th><th>Location → Destination</th><th>Duration</th><th>Handled by</th><th>Outcome</th><th>Status</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="border-b border-line/70 align-top last:border-0">
                <td className="px-5 py-3 font-bold text-navy-800">{r.id}<div className="text-[11.5px] font-medium text-muted">{clock(r.createdAt)}</div></td>
                <td className="py-3"><div className="font-semibold">{r.journey}</div><SimChip simulated={r.simulated} /></td>
                <td className="py-3 font-medium">{r.kind === 'emergency' ? 'Emergency' : REASONS[r.reason]}</td>
                <td className="py-3"><LangChip code={r.language} /></td>
                <td className="py-3 font-medium">{nodeName(r.location)}{r.destination && <div className="text-[12px] text-muted">→ {destName(r.destination)}</div>}</td>
                <td className="py-3 font-semibold tabular-nums">{dur((r.resolvedAt ?? r.updatedAt) - r.createdAt)}</td>
                <td className="py-3 pr-2 font-medium">{whoLabel(r.assignee)}</td>
                <td className="py-3 pr-2 font-medium">{r.outcome ? outcomeLabel(r.outcome) : '—'}</td>
                <td className="py-3 pr-4"><StatusChip status={r.status} /></td>
              </tr>))}</tbody>
          </table></div>
        )}
      </Panel>
    </div>
  )
}
