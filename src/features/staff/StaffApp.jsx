import { useEffect, useMemo, useRef, useState } from 'react'
import { LayoutDashboard, Headset, Map as MapIcon, Building2, Route as RouteIcon, Siren, History as HistoryIcon, Bell, Search, FlaskConical, Route as Logo, X, ChevronDown } from 'lucide-react'
import { useStore, useTick } from '../../hooks/useStore'
import { store, TERMINAL } from '../../services/backend'
import { sim } from '../../services/simulation'
import { SELECTABLE, rosterById } from '../../data/staff'
import { cx, Button } from '../../components/ui'
import { StaffCtx, isActive, assetName, clock } from './shared'
import Overview from './pages/Overview'
import Requests from './pages/Requests'
import LiveMap from './pages/LiveMap'
import Assets from './pages/Assets'
import Routes from './pages/Routes'
import Emergency from './pages/Emergency'
import History from './pages/History'

const PAGES = [
  ['overview', 'Overview', LayoutDashboard], ['requests', 'Requests', Headset], ['map', 'Live map', MapIcon],
  ['assets', 'Lifts & corridors', Building2], ['routes', 'Routes', RouteIcon], ['emergency', 'Emergency', Siren], ['history', 'History', HistoryIcon],
]
const VIEW = { overview: Overview, requests: Requests, map: LiveMap, assets: Assets, routes: Routes, emergency: Emergency, history: History }

function eventText(e) {
  if (e.type === 'request') return `${e.id}: ${e.note && !e.status ? e.note : (e.status || '').replace('_', ' ')}${e.by && e.by !== 'visitor' ? ` (${e.by})` : ''}`
  if (e.type === 'asset') return e.id === 'all' ? 'All lifts and corridors reopened' : `${assetName(e.id)} set to ${e.status}${e.source === 'staff' ? ' by staff' : ''}`
  if (e.type === 'feed') return e.stale ? 'Lift feed frozen (simulated outage)' : 'Lift feed restored'
  return e.type
}
export const eventLine = eventText

export default function StaffApp() {
  useTick(1000)
  const state = useStore()
  const [page, setPage] = useState('overview')
  const [responder, setResponder] = useState('support1')
  const [selReq, setSelReq] = useState(null)
  const [selJourney, setSelJourney] = useState(null)
  const [query, setQuery] = useState('')
  const [bell, setBell] = useState(false)
  const [seen, setSeen] = useState(Date.now())
  const [toast, setToast] = useState(null)
  const now = Date.now()

  useEffect(() => { store.setSetting('autoStaff', false); sim.start(); return () => { sim.stop(); store.setSetting('autoStaff', true) } }, [])

  const requests = state.requests
  const emergencies = requests.filter((r) => r.kind === 'emergency' && isActive(r))
  const alerted = emergencies.filter((r) => r.status === 'alerted')
  const openHelp = requests.filter((r) => r.kind === 'help' && isActive(r))
  const newHelp = openHelp.filter((r) => r.status === 'received')

  // announce brand-new visitor requests (live demo ones, not seeded)
  const known = useRef(new Set(requests.map((r) => r.id)))
  useEffect(() => {
    requests.forEach((r) => { if (!known.current.has(r.id)) { known.current.add(r.id); if (!r.simulated) setToast(r) } })
  }, [requests])
  useEffect(() => { if (!toast) return; const h = setTimeout(() => setToast(null), 6000); return () => clearTimeout(h) }, [toast])

  const go = (p) => { setPage(p); setBell(false) }
  const openReq = (id) => { const r = requests.find((x) => x.id === id); setSelReq(id); go(r?.kind === 'emergency' ? 'emergency' : 'requests') }
  useEffect(() => { const id = state.settings.staffFocus; if (id) { store.setSetting('staffFocus', null); openReq(id) } }, [state.settings.staffFocus]) // eslint-disable-line
  const unread = state.events.filter((e) => e.t > seen).length
  const ctx = useMemo(() => ({ state, now, responder, setResponder, page, go, selReq, setSelReq, openReq, selJourney, setSelJourney, query, setQuery }), [state, now, responder, page, selReq, selJourney, query]) // eslint-disable-line
  const View = VIEW[page]
  const badge = { requests: newHelp.length, emergency: emergencies.length }

  return (
    <StaffCtx.Provider value={ctx}>
      <div className="flex min-h-dvh bg-mist text-ink">
        <aside aria-label="Staff navigation" className="sticky top-0 flex h-dvh w-[76px] shrink-0 flex-col gap-1 bg-teal-900 px-3 py-4 text-white lg:w-[248px]">
          <div className="mb-4 flex items-center gap-2.5 px-1.5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15"><Logo size={21} strokeWidth={2.3} /></span><div className="hidden leading-tight lg:block"><div className="text-[17px] font-extrabold tracking-tight">CareWay</div><div className="max-w-[150px] truncate text-[11.5px] font-medium text-teal-200">Staff console{state.config.hospital.name ? ` · ${state.config.hospital.name}` : ''}</div></div></div>
          {PAGES.map(([id, label, I]) => (
            <button key={id} onClick={() => go(id)} aria-current={page === id ? 'page' : undefined} title={label}
              className={cx('relative flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[14.5px] font-semibold transition', page === id ? 'bg-white text-teal-900 shadow' : 'text-teal-100 hover:bg-white/10')}>
              <I size={20} className="shrink-0" aria-hidden /><span className="hidden lg:inline">{label}</span>
              {badge[id] > 0 && <span className={cx('absolute right-2 top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full px-1 text-[11px] font-extrabold lg:static lg:ml-auto', id === 'emergency' ? 'bg-terra-500 text-white' : 'bg-amberx-100 text-amberx-700')}>{badge[id]}</span>}
            </button>
          ))}
          <div className="mt-auto hidden rounded-2xl bg-white/10 p-3 text-[12px] font-medium leading-snug text-teal-100 lg:block"><FlaskConical size={15} className="mb-1" />Prototype. Lift status and visitor traffic marked Simulated are generated locally, not hospital data.</div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 bg-amberx-100 px-5 py-1.5 text-[12.5px] font-bold text-amberx-700"><FlaskConical size={14} />Prototype: simulated lift feed and visitor traffic. Nothing here is live hospital data.</div>
          <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-line bg-white/90 px-5 py-3 backdrop-blur">
            <h1 className="text-[20px] font-extrabold tracking-tight text-navy-800">{PAGES.find((p) => p[0] === page)[1]}</h1>
            <label className="relative ml-auto block w-full max-w-[290px] md:ml-4">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input value={query} onChange={(e) => { setQuery(e.target.value); if (e.target.value && page !== 'requests') go('requests') }} placeholder="Search journey ID or ref" aria-label="Search journey ID" className="min-h-[42px] w-full rounded-xl border-[1.5px] border-line bg-mist pl-9 pr-8 text-[14px] font-medium outline-none focus:border-teal-600" />
              {query && <button aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted"><X size={16} /></button>}
            </label>
            <div className="relative">
              <button aria-label="Notifications" aria-expanded={bell} onClick={() => { setBell(!bell); setSeen(Date.now()) }} className="relative grid h-[42px] w-[42px] place-items-center rounded-xl border border-line bg-white"><Bell size={19} />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-terra-500 px-1 text-[11px] font-bold text-white">{Math.min(unread, 99)}</span>}</button>
              {bell && (
                <div className="absolute right-0 top-12 z-40 w-[340px] animate-rise rounded-2xl border border-line bg-white p-2 shadow-2xl" role="menu">
                  <div className="px-3 py-2 text-[12px] font-bold uppercase tracking-[.07em] text-muted">Recent activity</div>
                  <ul className="max-h-[360px] overflow-y-auto">
                    {state.events.slice(0, 14).map((e, i) => <li key={i} className="flex gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-navy-800 hover:bg-mist"><span className="shrink-0 text-muted">{clock(e.t)}</span>{eventText(e)}</li>)}
                    {!state.events.length && <li className="px-3 py-4 text-center text-[13px] text-muted">Nothing yet.</li>}
                  </ul>
                </div>
              )}
            </div>
            <label className="flex items-center gap-2">
              <span className="hidden text-[12px] font-bold uppercase tracking-[.07em] text-muted xl:block">Responding as</span>
              <span className="relative block"><select aria-label="Responder identity" value={responder} onChange={(e) => setResponder(e.target.value)} className="min-h-[42px] appearance-none rounded-xl border-[1.5px] border-line bg-white py-2 pl-3 pr-9 text-[13.5px] font-semibold outline-none focus:border-teal-600">{SELECTABLE.map((r) => <option key={r.id} value={r.id}>{r.label}{state.staffDuty[r.id] === false ? ' (off duty)' : ''}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" /></span>
            </label>
          </header>

          {alerted.length > 0 && (
            <div role="alert" className="flex flex-wrap items-center gap-3 bg-terra-500 px-5 py-3 text-white">
              <Siren size={22} className="animate-blink" aria-hidden />
              <div className="font-bold">{alerted.length === 1 ? `Emergency alert ${alerted[0].id}` : `${alerted.length} emergency alerts`}<span className="ml-2 font-medium opacity-90">Visitor {alerted[0].journey} sent an emergency. Normal navigation has stopped on their phone.</span></div>
              <Button size="sm" variant="secondary" className="ml-auto !border-white !text-terra-700" onClick={() => openReq(alerted[0].id)}>Respond</Button>
            </div>
          )}

          {state.stale && state.config.notify.staleFeed && <div role="alert" className="flex items-center gap-2 bg-amberx-100 px-5 py-2 text-[13px] font-bold text-amberx-700"><FlaskConical size={15} />Lift feed is not refreshing (simulated). Routes that depend on lifts are not verified and are not offered to visitors.</div>}
          {state.config.notify.noRoute && state.journeys.some((j) => j.status === 'stuck') && <div role="alert" className="flex items-center gap-2 bg-amberx-100 px-5 py-2 text-[13px] font-bold text-amberx-700"><Headset size={15} />{state.journeys.filter((j) => j.status === 'stuck').length} visitor(s) have no verified route and may ask for help.</div>}
          <main className="min-w-0 flex-1 p-5 lg:p-6"><View key={page} /></main>
        </div>

        {toast && <div role="status" className="fixed bottom-6 right-6 z-50 flex max-w-sm animate-rise items-start gap-3 rounded-2xl bg-navy-900 px-4 py-3 text-white shadow-2xl"><Headset size={20} className="mt-0.5 shrink-0 text-teal-200" /><div className="text-[13.5px] font-semibold">New {toast.kind === 'emergency' ? 'emergency' : 'assistance request'} {toast.id} from visitor {toast.journey}<button onClick={() => { openReq(toast.id); setToast(null) }} className="ml-2 underline">Open</button></div><button aria-label="Dismiss" onClick={() => setToast(null)}><X size={16} /></button></div>}
      </div>
    </StaffCtx.Provider>
  )
}
