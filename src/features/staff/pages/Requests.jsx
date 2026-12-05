import { useEffect, useMemo, useState } from 'react'
import { Headset, Inbox, Siren } from 'lucide-react'
import { Tabs, Panel, Empty, StatusChip, LangChip, NeedChips, SimChip, useStaff, isActive, nodeName, destName, whoLabel, dur, REQ_STATUS } from '../shared'
import { cx } from '../../../components/ui'
import { REASONS } from '../../../data/staff'
import RequestDetail from '../RequestDetail'

export default function Requests() {
  const { state, now, selReq, setSelReq, query } = useStaff()
  const [tab, setTab] = useState('open')
  const all = state.requests.filter((r) => r.kind === 'help')
  const FILTERS = {
    open: (r) => isActive(r), new: (r) => r.status === 'received', progress: (r) => ['assigned', 'on_way', 'here'].includes(r.status), done: (r) => !isActive(r),
  }
  const q = query.trim().toLowerCase()
  const rows = useMemo(() => all.filter((r) => (tab === 'all' || FILTERS[tab](r)) && (!q || r.journey.toLowerCase().includes(q) || r.id.toLowerCase().includes(q))).sort((a, b) => (isActive(b) - isActive(a)) || a.createdAt - b.createdAt), [state.requests, tab, q]) // eslint-disable-line
  const sel = state.requests.find((r) => r.id === selReq && r.kind === 'help')
  useEffect(() => { if (!sel && rows[0]) setSelReq(rows[0].id) }, [sel, rows.length]) // eslint-disable-line
  const cnt = (k) => all.filter(FILTERS[k]).length

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={tab} onChange={setTab} options={[['open', 'Open', cnt('open')], ['new', 'New', cnt('new')], ['progress', 'In progress', cnt('progress')], ['done', 'Closed', cnt('done')], ['all', 'All', all.length]]} />
      <div className="grid gap-5 2xl:grid-cols-[1.25fr_1fr] xl:grid-cols-[1.1fr_1fr]">
        <Panel title="Assistance requests" icon={Headset} pad={false} action={<span className="text-[12.5px] font-semibold text-muted">{rows.length} shown{q && ` for "${query}"`}</span>}>
          {rows.length === 0 ? <Empty icon={Inbox}>{q ? 'No request matches that journey ID.' : 'Nothing here. Visitor help requests appear the moment they are sent from the Patient app.'}</Empty> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-[13.5px]">
              <thead><tr className="border-b border-line text-[11.5px] uppercase tracking-[.07em] text-muted"><th className="px-4 py-2.5">Ref</th><th>Visitor</th><th>Needs</th><th>Language</th><th>Location → Destination</th><th>Waiting</th><th>Status</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} onClick={() => setSelReq(r.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSelReq(r.id)} aria-selected={selReq === r.id} className={cx('cursor-pointer border-b border-line/70 align-top hover:bg-mist', selReq === r.id && 'bg-teal-50/70')}>
                  <td className="px-4 py-3"><div className="font-bold text-navy-800">{r.id}</div><div className="mt-0.5 text-[11.5px] font-medium text-muted">{REASONS[r.reason]}</div></td>
                  <td className="py-3"><div className="font-semibold">{r.journey}</div><SimChip simulated={r.simulated} /></td>
                  <td className="py-3 pr-2"><NeedChips needs={r.needs} /></td>
                  <td className="py-3"><LangChip code={r.language} /></td>
                  <td className="py-3 pr-2 font-medium">{nodeName(r.location)}<div className="text-[12px] text-muted">→ {destName(r.destination)}</div></td>
                  <td className={cx('py-3 font-semibold tabular-nums', isActive(r) && r.status === 'received' && now - r.createdAt > state.config.notify.waitWarnMin * 60000 && 'text-terra-700')}>{dur((r.resolvedAt ?? now) - r.createdAt)}{isActive(r) && r.status === 'received' && now - r.createdAt > state.config.notify.waitWarnMin * 60000 && <span className="block text-[11px] font-bold">Over {state.config.notify.waitWarnMin} min</span>}</td>
                  <td className="py-3 pr-4"><StatusChip status={r.status} />{r.assignee && <div className="mt-1 max-w-[130px] truncate text-[11.5px] font-medium text-muted">{whoLabel(r.assignee)}</div>}</td>
                </tr>))}</tbody>
            </table></div>
          )}
        </Panel>
        <div>{sel ? <RequestDetail r={sel} /> : <Panel><Empty icon={Headset}>Select a request to see the visitor's journey and respond.</Empty></Panel>}</div>
      </div>
    </div>
  )
}
