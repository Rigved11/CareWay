import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../hooks/useStore'
import { ArrowLeft, Route as RouteIcon, Type, FlaskConical, Check } from 'lucide-react'
import { LangSwitcher, Sheet, cx } from '../../components/ui'
import { useI18n } from '../../i18n'
import { useJourneyFlow } from './flow'
import { A11yCtx } from './common'
import { Welcome, Setup, Confirm, Planning } from './screens/Onboarding'
import { RouteScreen } from './screens/Route'
import { Navigate, Replanning, Replanned, NoRoute } from './screens/Navigate'
import { Help, HelpSent, Emergency } from './screens/Assist'
import { Arrived } from './screens/Arrival'
import DemoPanel from './DemoPanel'

const BACK = { setup: 'welcome', confirm: 'setup', route: 'setup' }
const SCREENS = { welcome: Welcome, setup: Setup, confirm: Confirm, planning: Planning, route: RouteScreen, navigate: Navigate, replanning: Replanning, replanned: Replanned, noRoute: NoRoute, help: Help, helpSent: HelpSent, emergency: Emergency, arrived: Arrived }

function Toggle({ on, onChange, label }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl bg-mist px-4 text-left text-[15px] font-semibold">
      <span className="flex-1">{label}</span>
      <span className={cx('relative h-7 w-12 rounded-full transition-colors', on ? 'bg-teal-700' : 'bg-[#C5D3D0]')}><i className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-6' : 'left-1')} /></span>
    </button>
  )
}

export default function PatientApp() {
  const { t, lang } = useI18n()
  const flow = useJourneyFlow(lang)
  const { s, act } = flow
  const { config } = useStore()
  const defaults = { large: config.a11y.large, hc: config.a11y.contrast, readAloud: config.a11y.readAloud }
  const [a11y, setA11y] = useState(defaults)
  // Hospital-wide accessibility defaults (Administration > Settings). Visitors can still change them for themselves.
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } setA11y(defaults) }, [defaults.large, defaults.hc, defaults.readAloud]) // eslint-disable-line
  const [sheet, setSheet] = useState(null)
  const Screen = SCREENS[s.screen]
  const back = BACK[s.screen]

  return (
    <A11yCtx.Provider value={a11y}>
      <div lang={lang} className={cx('relative mx-auto flex h-dvh w-full max-w-[440px] flex-col overflow-hidden bg-mist text-ink md:h-[820px] md:w-[390px] md:max-w-none md:rounded-[46px] md:border-[10px] md:border-navy-900 md:shadow-phone', a11y.hc && 'hc')}>
        <header className="flex shrink-0 items-center gap-2 px-[18px] pb-2 pt-[max(14px,env(safe-area-inset-top))]">
          {back ? (
            <button onClick={() => act.go(back)} aria-label={t('back')} className="-ml-2 grid h-11 w-11 place-items-center rounded-full hover:bg-white"><ArrowLeft size={24} /></button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-teal-600 to-navy-800 text-white"><RouteIcon size={18} strokeWidth={2.3} aria-hidden /></span>
              <span className="text-[17px] font-extrabold tracking-tight text-navy-800">{t('brand')}</span>
            </div>
          )}
          <div className="ml-auto flex items-center gap-1.5">
            <button onClick={() => setSheet('a11y')} aria-label={t('a11y')} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-navy-700"><Type size={18} /></button>
            <button onClick={() => setSheet('demo')} aria-label={t('demo')} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-navy-700 lg:hidden"><FlaskConical size={18} /></button>
            <LangSwitcher />
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col" style={a11y.large ? { zoom: 1.12 } : undefined}>
          <Screen key={s.screen} flow={flow} />
        </div>

        {s.toast && <div role="status" className="pointer-events-none absolute inset-x-6 bottom-28 z-40 animate-rise rounded-2xl bg-navy-900 px-4 py-3 text-center text-[13.5px] font-semibold text-white shadow-2xl">{t(s.toast)}</div>}

        <Sheet open={sheet === 'a11y'} onClose={() => setSheet(null)} title={t('a11y')}>
          <div className="flex flex-col gap-3">
            <div role="radiogroup" aria-label={t('textSize')} className="rounded-2xl bg-mist p-3">
              <p className="mb-2 text-[13px] font-bold text-muted">{t('textSize')}</p>
              <div className="flex gap-2">
                {[[false, t('normal'), 'text-[15px]'], [true, t('large'), 'text-[19px]']].map(([v, l, c]) => <button key={l} role="radio" aria-checked={a11y.large === v} onClick={() => setA11y({ ...a11y, large: v })} className={cx('min-h-[50px] flex-1 rounded-xl font-bold', c, a11y.large === v ? 'bg-teal-700 text-white' : 'bg-white')}>{l}</button>)}
              </div>
            </div>
            <Toggle on={a11y.hc} onChange={(v) => setA11y({ ...a11y, hc: v })} label={t('highContrast')} />
            <Toggle on={a11y.readAloud} onChange={(v) => setA11y({ ...a11y, readAloud: v })} label={t('readAloud')} />
          </div>
        </Sheet>
        <Sheet open={sheet === 'demo'} onClose={() => setSheet(null)} title={t('demo')}><DemoPanel embedded /></Sheet>
      </div>
    </A11yCtx.Provider>
  )
}
