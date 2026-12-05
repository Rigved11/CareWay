import { Wrench, RotateCcw, WifiOff, UserCheck, Activity } from 'lucide-react'
import { useStore, useTick } from '../../hooks/useStore'
import { store } from '../../services/backend'
import { cx } from '../../components/ui'

const NAMES = { lift1: 'Lift 1', lift2: 'Lift 2', east: 'Corridor 1F East', south: 'Corridor 1F South' }
const STEPS = ['Start a journey: Main Entrance to Orthopaedic OPD, wheelchair.', 'On the route screen or mid-journey, set Lift 1 to Out of service. The route is re-planned and re-verified.', 'Also close Lift 2 to see the no-safe-route handover to staff.', 'Freeze the live feed to watch the Verifier refuse an out-of-date route.']

/** Prototype-only controls. The same store is what the Staff and Admin dashboards will drive in later phases. */
export default function DemoPanel({ embedded }) {
  useTick(1000)
  const { conditions, requests, events, stale } = useStore()
  const latest = requests.find((r) => !r.simulated && !['cancelled', 'here'].includes(r.status))
  const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return `${s}s ago` }
  return (
    <aside aria-label="Demo controls" className={cx('flex flex-col gap-4 text-[14px]', !embedded && 'w-[340px] rounded-3xl border border-line bg-white p-5 shadow-card')}>
      {!embedded && (
        <div>
          <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.1em] text-teal-700"><Wrench size={15} aria-hidden />Prototype controls</div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">These simulate hospital events. In production they come from the live status feed and the staff console.</p>
        </div>
      )}
      <div className="flex flex-col gap-2.5">
        {Object.keys(NAMES).map((id) => {
          const c = conditions[id]; const bad = c.status !== 'open'
          return (
            <div key={id} className="rounded-2xl border border-line p-3">
              <div className="flex items-center gap-2"><span className="font-bold text-navy-800">{NAMES[id]}</span><span className={cx('ml-auto rounded-full px-2.5 py-0.5 text-[11.5px] font-bold', bad ? 'bg-terra-100 text-terra-700' : 'bg-okay-100 text-okay-700')}>{bad ? (id.startsWith('lift') ? 'Out of service' : 'Closed') : 'Open'}</span></div>
              <div className="mt-0.5 text-[11.5px] text-muted">checked {ago(c.lastVerifiedAt)}</div>
              <div className="mt-2 flex gap-2">
                <button onClick={() => store.setAssetStatus(id, 'open')} className={cx('min-h-[40px] flex-1 rounded-xl text-[13px] font-bold', !bad ? 'bg-teal-700 text-white' : 'bg-mist text-navy-700')}>Open</button>
                <button onClick={() => store.setAssetStatus(id, id.startsWith('lift') ? 'out' : 'closed')} className={cx('min-h-[40px] flex-1 rounded-xl text-[13px] font-bold', bad ? 'bg-terra-500 text-white' : 'bg-mist text-navy-700')}>{id.startsWith('lift') ? 'Out of service' : 'Close'}</button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => store.reopenAll()} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-mist px-3.5 text-[13px] font-bold text-navy-800"><RotateCcw size={16} />Reopen all</button>
        <button onClick={() => store.setStale(!stale)} aria-pressed={stale} className={cx('inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-[13px] font-bold', stale ? 'bg-amberx-100 text-amberx-700' : 'bg-mist text-navy-800')}><WifiOff size={16} />{stale ? 'Feed frozen. Restore' : 'Freeze live feed'}</button>
        <button disabled={!latest} onClick={() => store.updateRequest(latest.id, { status: latest.kind === 'emergency' ? 'acknowledged' : 'here' })} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-mist px-3.5 text-[13px] font-bold text-navy-800 disabled:opacity-40"><UserCheck size={16} />{latest?.kind === 'emergency' ? 'Staff acknowledge emergency' : 'Staff arrives'}</button>
      </div>
      {!embedded && (
        <>
          <div>
            <p className="mb-1.5 text-[12px] font-bold uppercase tracking-[.1em] text-muted">Try this</p>
            <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-[13px] leading-snug text-navy-800">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
          </div>
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.1em] text-muted"><Activity size={14} />Event log</p>
            <ul className="flex max-h-32 flex-col gap-1 overflow-auto text-[12px] text-muted">{events.slice(0, 6).map((e, i) => <li key={i}><b className="text-navy-700">{e.type}</b> {e.id ?? ''} {e.status ?? (e.stale !== undefined ? (e.stale ? 'frozen' : 'live') : '')} · {ago(e.t)}</li>)}{!events.length && <li>No events yet.</li>}</ul>
          </div>
        </>
      )}
    </aside>
  )
}
