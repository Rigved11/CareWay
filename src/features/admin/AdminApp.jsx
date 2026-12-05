import { useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, Activity, MapPinned, Route as RouteIcon, Headset, ShieldCheck, Settings as Cog, FlaskConical, Siren, Route as Logo, Smartphone, Stethoscope, UserCog } from 'lucide-react'
import { useStore, useTick } from '../../hooks/useStore'
import { store } from '../../services/backend'
import { sim } from '../../services/simulation'
import { Button, cx } from '../../components/ui'
import { AdminCtx } from './shared'
import Executive from './pages/Executive'
import Operations from './pages/Operations'
import Directory from './pages/Directory'
import RoutesAccess from './pages/RoutesAccess'
import StaffAssist from './pages/StaffAssist'
import Privacy from './pages/Privacy'
import Settings from './pages/Settings'

const PAGES = [
  ['executive', 'Executive dashboard', LayoutDashboard], ['operations', 'Operations', Activity], ['directory', 'Directory', MapPinned],
  ['routes', 'Routes & access', RouteIcon], ['staff', 'Staff & assistance', Headset], ['privacy', 'Privacy & audit', ShieldCheck], ['settings', 'Settings', Cog],
]
const VIEW = { executive: Executive, operations: Operations, directory: Directory, routes: RoutesAccess, staff: StaffAssist, privacy: Privacy, settings: Settings }

export default function AdminApp({ onSwitchRole }) {
  useTick(1000)
  const state = useStore()
  const [page, setPage] = useState('executive')
  const now = Date.now()
  // Same simulated visitor traffic as the staff console, so operations and analytics have something to show. Labelled Simulated everywhere.
  useEffect(() => { store.setSetting('autoStaff', false); sim.start(); return () => { sim.stop(); store.setSetting('autoStaff', true) } }, [])
  const alerted = state.requests.filter((r) => r.kind === 'emergency' && r.status === 'alerted')
  const openInStaff = (id) => { store.setSetting('staffFocus', id); onSwitchRole('staff') }
  const ctx = useMemo(() => ({ state, now, go: setPage, page, switchRole: onSwitchRole, openInStaff }), [state, now, page]) // eslint-disable-line
  const View = VIEW[page]
  const title = PAGES.find((p) => p[0] === page)[1]
  return (
    <AdminCtx.Provider value={ctx}>
      <div className="flex min-h-dvh bg-mist text-ink">
        <aside aria-label="Administration navigation" className="sticky top-0 flex h-dvh w-[76px] shrink-0 flex-col gap-1 bg-navy-900 px-3 py-4 text-white lg:w-[256px]">
          <div className="mb-4 flex items-center gap-2.5 px-1.5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15"><Logo size={21} strokeWidth={2.3} /></span><div className="hidden leading-tight lg:block"><div className="text-[17px] font-extrabold tracking-tight">CareWay</div><div className="max-w-[170px] truncate text-[11.5px] font-medium text-navy-100">Administration{state.config.hospital.name ? ` · ${state.config.hospital.name}` : ''}</div></div></div>
          {PAGES.map(([id, label, I]) => (
            <button key={id} onClick={() => setPage(id)} aria-current={page === id ? 'page' : undefined} title={label} className={cx('flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[14.5px] font-semibold transition', page === id ? 'bg-white text-navy-900 shadow' : 'text-navy-100 hover:bg-white/10')}>
              <I size={20} className="shrink-0" aria-hidden /><span className="hidden lg:inline">{label}</span>
            </button>
          ))}
          <div className="mt-auto hidden rounded-2xl bg-white/10 p-3 text-[12px] font-medium leading-snug text-navy-100 lg:block"><FlaskConical size={15} className="mb-1" />Prototype. Statistics marked Simulated are sample data. Today's figures come from this browser session.</div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 bg-amberx-100 px-5 py-1.5 text-[12.5px] font-bold text-amberx-700"><FlaskConical size={14} />Prototype: simulated history, lift feed and visitor traffic. Nothing here is live hospital data.</div>
          <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-line bg-white/90 px-5 py-3 backdrop-blur">
            <h1 className="text-[20px] font-extrabold tracking-tight text-navy-800">{title}</h1>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-100 px-3 py-1.5 text-[12.5px] font-bold text-navy-800"><UserCog size={15} />Administrator (simulated sign-in)</span>
              <Button size="sm" variant="secondary" icon={Stethoscope} onClick={() => onSwitchRole('staff')}>Staff console</Button>
              <Button size="sm" variant="secondary" icon={Smartphone} onClick={() => onSwitchRole('patient')}>Visitor app</Button>
            </div>
          </header>
          {alerted.length > 0 && <div role="alert" className="flex flex-wrap items-center gap-3 bg-terra-500 px-5 py-3 text-white"><Siren size={22} className="animate-blink" aria-hidden /><div className="font-bold">{alerted.length === 1 ? `Emergency ${alerted[0].id} not yet acknowledged` : `${alerted.length} emergencies not yet acknowledged`}<span className="ml-2 font-medium opacity-90">Staff handle emergencies. Administration monitors the handover.</span></div><Button size="sm" variant="secondary" className="ml-auto !border-white !text-terra-700" onClick={() => openInStaff(alerted[0].id)}>Open in staff console</Button></div>}
          <main className="min-w-0 flex-1 p-5 lg:p-6"><View key={page} /></main>
        </div>
      </div>
    </AdminCtx.Provider>
  )
}
