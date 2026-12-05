import { useEffect, useState } from 'react'
import { Route as RouteIcon, Smartphone, Stethoscope, ShieldCheck, Hourglass, Check, Columns2 } from 'lucide-react'
import PatientApp from './features/patient/PatientApp'
import DemoPanel from './features/patient/DemoPanel'
import StaffApp from './features/staff/StaffApp'
import AdminApp from './features/admin/AdminApp'
import { cx } from './components/ui'

const ROLES = [
  { id: 'patient', label: 'Patient / Visitor', icon: Smartphone },
  { id: 'staff', label: 'Hospital Staff', icon: Stethoscope },
  { id: 'demo', label: 'Live demo (both)', icon: Columns2 },
  { id: 'admin', label: 'Administration', icon: ShieldCheck },
]
const PLANNED = { admin: { phase: 'Phase 3', title: 'Hospital Administration console', items: ['Journey statistics and agent monitor', 'Hospital directory and floor configuration', 'Accessibility and approved-route management', 'Multilingual content settings (English, Hindi, Marathi)', 'Anonymous analytics and privacy controls'] } }
const fromHash = () => { const h = window.location.hash.replace('#', ''); return ROLES.some((r) => r.id === h) ? h : 'patient' }

export default function App() {
  const [role, setRoleState] = useState(fromHash)
  const setRole = (r) => { setRoleState(r); try { window.history.replaceState(null, '', '#' + r) } catch { /* sandboxed preview */ } }
  useEffect(() => { const f = () => setRoleState(fromHash()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])

  const nav = (
    <nav aria-label="Role" className={cx('items-center gap-4 border-b border-line bg-white/85 px-4 py-2.5 backdrop-blur md:px-8', role === 'patient' ? 'hidden md:flex' : 'flex flex-wrap')}>
      <div className="flex items-center gap-2.5"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-teal-600 to-navy-800 text-white"><RouteIcon size={20} strokeWidth={2.3} /></span><div className="leading-tight"><div className="text-[17px] font-extrabold tracking-tight text-navy-800">CareWay</div><div className="hidden text-[11.5px] font-semibold text-muted sm:block">Accessible Hospital Journey Agent</div></div></div>
      <div role="tablist" className="mx-auto flex flex-wrap gap-1 rounded-2xl bg-mist p-1">
        {ROLES.map((r) => (
          <button key={r.id} role="tab" aria-selected={role === r.id} onClick={() => setRole(r.id)} className={cx('flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-[14px] font-bold transition', role === r.id ? 'bg-navy-800 text-white shadow' : 'text-muted hover:text-navy-800')}><r.icon size={17} /><span>{r.label}</span>{r.badge && <span className="rounded-full bg-white/25 px-2 py-px text-[10.5px]">{r.badge}</span>}</button>
        ))}
      </div>
      <span className="hidden rounded-full bg-teal-100 px-3 py-1 text-[12px] font-bold text-teal-800 xl:block">Prototype · simulated data</span>
    </nav>
  )

  return (
    <div className="min-h-dvh bg-[#E6EFEE] md:bg-gradient-to-br md:from-[#DCEEEA] md:via-[#EEF5F4] md:to-[#F3EEE9]">
      {nav}
      {/* One PatientApp instance stays mounted for the whole session, so a visitor's journey survives switching roles. */}
      <div className={role === 'patient' ? 'flex justify-center gap-10 md:px-8 md:py-8' : role === 'demo' ? 'flex items-start gap-4 p-4' : 'hidden'}>
        <div className={role === 'demo' ? 'sticky top-4 hidden shrink-0 md:block' : 'contents'}><PatientApp /></div>
        {role === 'patient' && <div className="hidden lg:block"><DemoPanel /></div>}
        {role === 'demo' && <div className="min-w-0 flex-1 overflow-hidden rounded-3xl border border-line bg-white shadow-card" style={{ zoom: 0.8 }}><StaffApp /></div>}
      </div>
      {role === 'staff' && <StaffApp />}
      {role === 'admin' && <AdminApp onSwitchRole={setRole} />}
    </div>
  )
}
