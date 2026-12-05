import { useEffect, useState } from 'react'
import { UserCheck, Truck, CheckCheck, Languages, Send, Siren, ShieldAlert, Users, CircleCheck } from 'lucide-react'
import { Button, Chip } from '../../components/ui'
import { store, TERMINAL } from '../../services/backend'
import S from '../../i18n/strings'
import { SELECTABLE, QUICK_MESSAGES, OUTCOMES, rosterById, LANG_NAME } from '../../data/staff'
import { useStaff, Select, whoLabel } from './shared'

/** Staff action controls for one request. Every button calls store.staffAct, which validates the transition. */
export default function RequestActions({ r }) {
  const { responder, state } = useStaff()
  const em = r.kind === 'emergency'
  const by = rosterById[responder]?.label ?? 'Staff'
  const [assignee, setAssignee] = useState(responder)
  const [eta, setEta] = useState('2')
  const [outcome, setOutcome] = useState('')
  const [sent, setSent] = useState(null)
  useEffect(() => { setAssignee(r.assignee && rosterById[r.assignee] && !rosterById[r.assignee].hidden ? r.assignee : responder) }, [r.id, responder, r.assignee])
  useEffect(() => { setOutcome('') }, [r.id])
  const act = (a, p = {}) => store.staffAct(r.id, a, { by, ...p })
  const dead = TERMINAL.includes(r.status)
  const fresh = ['received', 'alerted'].includes(r.status)
  const accepted = !fresh && !dead
  const roster = <>{SELECTABLE.map((x) => { const off = state.staffDuty[x.id] === false && x.id !== r.assignee; return <option key={x.id} value={x.id} disabled={off}>{x.label}{state.staffDuty[x.id] === false ? ' (off duty)' : ''}</option> })}</>
  const langIdx = { en: 0, hi: 1, mr: 2 }[r.language] ?? 0

  if (dead) return <div className="flex items-center gap-2 rounded-2xl bg-okay-100 px-4 py-3 text-[14px] font-semibold text-okay-700"><CircleCheck size={18} />{r.status === 'resolved' ? 'Resolved. The visitor app shows the request as closed.' : 'Cancelled by the visitor.'}</div>

  return (
    <div className="flex flex-col gap-4">
      {fresh && (
        <div className="flex flex-col gap-2.5 rounded-2xl bg-mist p-3.5">
          <div className="text-[12px] font-bold uppercase tracking-[.07em] text-muted">{em ? 'Acknowledge and take over' : 'Accept and assign'}</div>
          <Select label="Assign to" value={assignee} onChange={setAssignee}>{roster}</Select>
          <Button variant={em ? 'danger' : 'primary'} size="md" icon={em ? ShieldAlert : UserCheck} onClick={() => act('accept', { assignee })}>{em ? 'Acknowledge & take over' : 'Accept & assign'}</Button>
        </div>
      )}
      {accepted && (
        <>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex gap-2">
              <Select label="ETA" value={eta} onChange={setEta} className="w-[104px] shrink-0"><option value="1">1 min</option><option value="2">2 min</option><option value="5">5 min</option><option value="10">10 min</option></Select>
              <Button variant="secondary" size="md" icon={Truck} className="flex-1" disabled={r.status === 'here'} onClick={() => act('enroute', { etaMin: +eta })}>On the way</Button>
            </div>
            <Button variant="secondary" size="md" icon={Users} disabled={r.status === 'here'} onClick={() => act('here')}>{em ? 'On scene with visitor' : 'Arrived with visitor'}</Button>
          </div>
          <div className="flex items-center gap-2"><span className="text-[12.5px] font-bold text-muted">Assigned</span><Select label="Reassign" value={assignee} onChange={(v) => { setAssignee(v); act('reassign', { assignee: v }) }} className="flex-1">{roster}</Select></div>
        </>
      )}
      {accepted && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line p-3.5">
          <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.07em] text-muted"><Languages size={14} />Quick reply, shown in {LANG_NAME[r.language]}</div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_MESSAGES.map((m) => <button key={m.key} onClick={() => { act('message', { key: m.key, label: m.label }); setSent(m.key) }} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-teal-50 px-3 text-[13px] font-bold text-teal-800 hover:bg-teal-100"><Send size={13} />{m.label}</button>)}
          </div>
          <p className="rounded-xl bg-mist px-3 py-2 text-[13px] font-medium text-navy-800">{sent ? <><span className="font-bold text-teal-700">Sent: </span>{S[sent][langIdx]}</> : <span className="text-muted">Preview of what the visitor reads appears here after you send. Quick replies are fixed phrases, so they cannot become medical advice.</span>}</p>
        </div>
      )}
      {em && accepted && <Button variant="secondary" size="md" icon={Siren} onClick={() => act('security')}>Alert security desk (simulated)</Button>}
      {accepted && (
        <div className="flex flex-col gap-2.5 rounded-2xl bg-mist p-3.5">
          <div className="text-[12px] font-bold uppercase tracking-[.07em] text-muted">Resolve</div>
          <Select label="Outcome" value={outcome} onChange={setOutcome}><option value="">Choose outcome…</option>{OUTCOMES[em ? 'emergency' : 'help'].map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</Select>
          <Button size="md" icon={CheckCheck} disabled={!outcome} onClick={() => act('resolve', { outcome })}>Resolve and notify visitor</Button>
        </div>
      )}
      {!accepted && <p className="text-[12.5px] font-medium text-muted">Resolve, quick replies and ETA unlock once the request is {em ? 'acknowledged' : 'accepted'}.</p>}
    </div>
  )
}

export function Timeline({ items }) {
  return (
    <ol className="relative flex flex-col gap-3.5 border-l-2 border-line pl-5">
      {[...items].reverse().map((e, i) => (
        <li key={i} className="relative">
          <i className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-teal-600 ring-2 ring-teal-100" />
          <div className="text-[13.5px] font-semibold text-navy-800">{e.note}</div>
          <div className="text-[12px] font-medium text-muted">{new Date(e.t).toLocaleTimeString('en-GB')} · {e.by === 'visitor' ? 'Visitor' : e.by === 'system' ? 'System' : e.by}</div>
        </li>
      ))}
    </ol>
  )
}
