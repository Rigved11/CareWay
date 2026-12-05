import { useEffect, useState } from 'react'
import { Siren, ShieldAlert, Phone, ShieldCheck, Timer } from 'lucide-react'
import { Button, cx } from '../../../components/ui'
import { store } from '../../../services/backend'
import { HOSPITAL_CODES, CODE_LINE, rosterById } from '../../../data/staff'
import { useStaff, Panel, Empty, StatusChip, SimChip, Tabs, isActive, nodeName, dur, clock } from '../shared'
import RequestDetail from '../RequestDetail'

function CodePanel({ r }) {
  const { responder } = useStaff()
  const [code, setCode] = useState(HOSPITAL_CODES[0])
  const [ok, setOk] = useState(false)
  useEffect(() => setOk(false), [r.id])
  const dead = !isActive(r)
  return (
    <Panel title="Hospital codes" icon={Phone}>
      <div className="mb-3 flex gap-2.5 rounded-2xl bg-navy-50 p-3.5 text-[13.5px] font-semibold text-navy-800"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-navy-700" />CareWay never activates a hospital code and the AI cannot. Authorised staff activate codes on the hospital line {CODE_LINE}. This panel only records that you did.</div>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Code type">{HOSPITAL_CODES.map((c) => <button key={c} role="radio" aria-checked={code === c} onClick={() => setCode(c)} className={cx('min-h-[38px] rounded-xl px-3.5 text-[13.5px] font-bold ring-1 transition', code === c ? 'bg-navy-800 text-white ring-navy-800' : 'bg-white text-muted ring-line hover:text-navy-800')}>{c}</button>)}</div>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13.5px] font-semibold"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 h-4 w-4 accent-teal-700" />I am authorised staff and I have activated {code} on line {CODE_LINE}.</label>
      <Button variant="navy" size="md" className="mt-3" disabled={!ok || dead} onClick={() => { store.staffAct(r.id, 'code', { code, line: CODE_LINE, by: rosterById[responder]?.label }); setOk(false) }}>Log activation</Button>
      {(r.codeLog || []).length > 0 && <ul className="mt-3 flex flex-col gap-1.5 text-[13px] font-medium">{r.codeLog.map((c, i) => <li key={i} className="rounded-xl bg-mist px-3 py-2"><b>{c.code}</b> logged at {clock(c.t)} by {c.by}</li>)}</ul>}
    </Panel>
  )
}

export default function Emergency() {
  const { state, now, selReq, setSelReq } = useStaff()
  const [tab, setTab] = useState('active')
  const all = state.requests.filter((r) => r.kind === 'emergency')
  const rows = all.filter((r) => (tab === 'active' ? isActive(r) : !isActive(r))).sort((a, b) => (a.status === 'alerted' ? -1 : 0) - (b.status === 'alerted' ? -1 : 0) || b.createdAt - a.createdAt)
  const sel = all.find((r) => r.id === selReq)
  useEffect(() => { if (!sel && rows[0]) setSelReq(rows[0].id) }, [sel, rows.length]) // eslint-disable-line
  const step = (r) => r.status === 'alerted' ? 0 : r.status === 'acknowledged' ? 1 : r.status === 'on_way' ? 2 : r.status === 'here' ? 3 : 4
  const CHECK = ['Acknowledge and take over', 'Send responder', 'On scene with visitor', 'Resolve with outcome']
  return (
    <div className="flex flex-col gap-4">
      <Tabs value={tab} onChange={setTab} options={[['active', 'Active', all.filter(isActive).length], ['closed', 'Closed', all.filter((r) => !isActive(r)).length]]} />
      <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
        <Panel title="Emergency alerts" icon={Siren} pad={false}>
          {rows.length === 0 ? <Empty icon={ShieldCheck}>{tab === 'active' ? 'No active emergencies. An alert appears here and as a banner the moment a visitor taps Emergency.' : 'No closed emergencies yet.'}</Empty> : (
            <ul className="divide-y divide-line">{rows.map((r) => (
              <li key={r.id}><button onClick={() => setSelReq(r.id)} aria-selected={selReq === r.id} className={cx('flex w-full flex-col gap-1 px-5 py-3.5 text-left hover:bg-mist', selReq === r.id && 'bg-terra-100/50')}>
                <span className="flex items-center gap-2 text-[14.5px] font-bold text-navy-800">{r.id}<StatusChip status={r.status} /><SimChip simulated={r.simulated} /></span>
                <span className="text-[12.5px] font-medium text-muted">Visitor {r.journey} · {nodeName(r.location)}</span>
                <span className="flex items-center gap-1 text-[12.5px] font-bold tabular-nums text-terra-700"><Timer size={13} />{dur((r.resolvedAt ?? now) - r.createdAt)}</span>
              </button></li>))}</ul>
          )}
        </Panel>
        {sel ? (
          <div className="flex min-w-0 flex-col gap-4">
            <Panel pad={false}>
              <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div><div className="text-[11.5px] font-bold uppercase tracking-[.07em] text-muted">Elapsed since alert</div><div className="text-[34px] font-extrabold leading-none tabular-nums text-terra-700">{dur((sel.resolvedAt ?? now) - sel.createdAt)}</div></div>
                <ol className="ml-auto flex flex-wrap gap-2" aria-label="Response checklist">{CHECK.map((c, i) => <li key={c} className={cx('flex items-center gap-2 rounded-xl px-3 py-1.5 text-[12.5px] font-bold', step(sel) > i ? 'bg-okay-100 text-okay-700' : step(sel) === i ? 'bg-terra-500 text-white' : 'bg-mist text-muted')}><span className="grid h-5 w-5 place-items-center rounded-full bg-white/30 text-[11px]">{i + 1}</span>{c}</li>)}</ol>
              </div>
            </Panel>
            <RequestDetail r={sel} command />
            <CodePanel r={sel} />
          </div>
        ) : <Panel><Empty icon={ShieldAlert}>Select an emergency to take over.</Empty></Panel>}
      </div>
    </div>
  )
}
