import { useEffect, useState } from 'react'
import { ArrowUp, Footprints, Check, CircleCheck, TriangleAlert, Eye, Armchair, ChevronDown, Compass, ArrowRight, RefreshCw, LifeBuoy, Siren, BadgeCheck, Clock, ShieldCheck, TriangleAlert as Warn } from 'lucide-react'
import { Button, Card, Chip, Banner, ProgressBar, Sheet, AgentLine, cx } from '../../../components/ui'
import FloorMap from '../../../components/FloorMap'
import { Frame, SafetyBar, stepText, stepLandmark, viaLabel, useA11y } from '../common'
import { useI18n } from '../../../i18n'
import { useSpeech, useTick } from '../../../hooks/useStore'
import { NODES, nodeById, edgeById, assetByEdge } from '../../../data/hospital'
import { remaining } from '../flow'

export function Navigate({ flow }) {
  const { t, lang, speech } = useI18n()
  useTick(1000)
  const { s, act, conditions } = flow
  const { readAloud } = useA11y()
  const j = s.journey
  const step = j.steps[j.stepIndex]
  const [sheet, setSheet] = useState(false)
  const sp = useSpeech(speech)
  const text = stepText(step, t)
  const lm = stepLandmark(step, t)
  useEffect(() => { if (readAloud) sp.speak(`${t('stepOf', { n: j.stepIndex + 1, total: j.steps.length })}. ${text}. ${lm}`) /* eslint-disable-next-line */ }, [j.stepIndex, lang, readAloud, j.route.id])

  const total = j.steps.length, pct = (j.stepIndex / total) * 100
  const done = new Set(j.steps.slice(0, j.stepIndex).flatMap((x) => x.edgeIds))
  const cur = new Set(step.edgeIds)
  const toGo = j.steps.slice(j.stepIndex).reduce((a, x) => a + x.meters, 0)
  const liftsAhead = j.steps.slice(j.stepIndex).filter((x) => x.kind === 'lift')
  const cue = j.stepIndex === 0 ? t('started') : j.stepIndex === total - 1 ? t('almost') : pct >= 45 ? t('halfway') : null
  const age = (id) => Math.max(0, Math.round((Date.now() - (conditions[id]?.lastVerifiedAt ?? 0)) / 1000))
  const Icon = step.kind === 'lift' ? ArrowUp : Footprints
  const speakNow = () => (sp.speaking ? sp.stop() : sp.speak(`${text}. ${lm}`))

  return (
    <Frame footer={<>
      <Button className="!min-h-[58px] w-full !text-[17.5px]" icon={Check} onClick={act.completeStep}>{j.stepIndex === total - 1 ? t('imHere') : t('doneStep')}</Button>
      <SafetyBar onHelp={() => act.openHelp('navigate')} onEmergency={act.triggerEmergency} onListen={speakNow} speaking={sp.speaking} canListen={sp.supported} />
    </>}>
      <div className="flex items-center gap-2">
        <span className="text-[14px] font-bold text-teal-800">{t('stepOf', { n: j.stepIndex + 1, total })}</span>
        <span className="ml-auto text-[12.5px] font-semibold text-muted">{toGo} {t('dist')}</span>
        <Chip tone="ok" icon={BadgeCheck}>{t('verified')}</Chip>
      </div>
      <ProgressBar value={Math.max(6, pct)} label={t('stepOf', { n: j.stepIndex + 1, total })} />

      <section aria-live="polite" className="rounded-[26px] border-2 border-teal-200 bg-gradient-to-b from-white to-teal-50 p-4 shadow-card">
        <div className="flex items-start gap-4">
          <span className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-[20px] bg-teal-700 text-white"><Icon size={36} strokeWidth={2.3} aria-hidden /></span>
          <p className="text-[21px] font-bold leading-snug tracking-tight text-navy-800">{text}</p>
        </div>
        <div className="mt-3.5 flex flex-wrap gap-2">
          <Chip tone="neutral" icon={Eye}>{lm}</Chip>
          {s.sel.needs.rest && step.seating && <Chip tone="teal" icon={Armchair}>{t('benchTip')}</Chip>}
        </div>
      </section>
      {cue && <p className="-my-1 px-1 text-[13.5px] font-semibold text-teal-800" role="status">{cue}</p>}

      <FloorMap route={j.route} progress={{ done, current: cur }} conditions={conditions} you={j.node} dest={j.route.to} focusFloor={nodeById[j.node].floor} />

      {liftsAhead.map((x) => {
        const a = assetByEdge[x.edgeIds[0]]; const bad = conditions[a.id]?.status !== 'open'
        return <Banner key={a.id} tone={bad ? 'alert' : 'ok'} icon={bad ? TriangleAlert : CircleCheck} role="status">{t('liveOk', { lift: t(a.nameKey), s: age(a.id) })}</Banner>
      })}

      <button onClick={() => setSheet(true)} className="flex min-h-[50px] items-center gap-2.5 rounded-2xl bg-white px-4 text-left text-[14.5px] font-semibold text-navy-700 shadow-card card-b border border-line"><Compass size={19} aria-hidden />{t('notWhere')}</button>

      <details className="group rounded-2xl border border-line bg-white card-b">
        <summary className="flex min-h-[48px] cursor-pointer list-none items-center gap-2 px-4 text-[14px] font-bold text-navy-800">{t('stepOf', { n: '1–' + total, total })}<ChevronDown size={18} className="ml-auto transition group-open:rotate-180" aria-hidden /></summary>
        <ol className="flex flex-col gap-2.5 px-4 pb-3.5">
          {j.steps.map((x, i) => (
            <li key={i} className={cx('flex items-start gap-2.5 text-[13.5px] leading-snug', i < j.stepIndex && 'text-muted line-through decoration-1', i === j.stepIndex && 'font-bold text-teal-800')}>
              {i < j.stepIndex ? <CircleCheck size={17} className="mt-px shrink-0 text-okay-500" aria-hidden /> : <span className={cx('mt-px grid h-[17px] w-[17px] shrink-0 place-items-center rounded-full text-[10px] font-bold', i === j.stepIndex ? 'bg-teal-700 text-white' : 'border border-line text-muted')}>{i + 1}</span>}
              {stepText(x, t)}
            </li>
          ))}
        </ol>
      </details>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={t('whereNow')}>
        <div className="flex flex-col gap-2">
          {NODES.map((n) => (
            <button key={n.id} onClick={() => { setSheet(false); act.reportDeviation(n.id) }} className="flex min-h-[56px] items-center gap-3 rounded-2xl border-[1.5px] border-line bg-white px-3.5 py-2 text-left">
              <Eye size={20} className="shrink-0 text-teal-700" aria-hidden />
              <span className="flex flex-col leading-tight"><span className="text-[14.5px] font-semibold">{t(`n_${n.id}`)} <span className="font-medium text-muted">· {t(`floor_${n.floor}s`)}</span></span><span className="text-[12.5px] text-muted">{t('lookFor', { lm: t(`lm_n_${n.id}`) })}</span></span>
            </button>
          ))}
        </div>
      </Sheet>
    </Frame>
  )
}

export function Replanning({ flow }) {
  const { t } = useI18n()
  const { s, act, conditions } = flow
  const { replan: r, journey: j } = s
  const asset = r.assetKey ? t(r.assetKey) : ''
  const title = r.reason === 'blocked' ? t('rp_blockedT', { asset }) : r.reason === 'stale' ? t('rp_staleT') : t('rp_devT')
  const sub = r.reason === 'blocked' ? t('rp_blockedS') : r.reason === 'stale' ? t('rp_staleS') : t('rp_devS')
  const mon = r.reason === 'blocked' ? t('ag_monBlocked', { asset }) : r.reason === 'stale' ? t('ag_monStale') : t('ag_monDev')
  return (
    <Frame footer={<SafetyBar onHelp={() => act.openHelp('replanning')} onEmergency={act.triggerEmergency} canListen={false} />}>
      <section className="rounded-3xl bg-terra-500 p-4 text-white shadow-card" role="alert">
        <div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/20"><TriangleAlert size={26} aria-hidden /></span><h2 className="text-[21px] font-extrabold leading-tight">{title}</h2></div>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-white/95">{sub}</p>
      </section>
      <FloorMap variant="alert" route={j.route} conditions={conditions} you={j.node} dest={j.route.to} focusFloor={nodeById[j.node].floor} />
      <Card className="flex flex-col gap-3.5 !p-4">
        <AgentLine state="done">{mon}</AgentLine>
        <AgentLine state={r.phase >= 2 ? 'done' : r.phase === 1 ? 'run' : 'wait'}>{r.phase >= 2 ? t('ag_planDone', { n: r.found }) : t('ag_planRun')}</AgentLine>
        <AgentLine state={r.phase >= 4 ? (r.next ? 'done' : 'fail') : r.phase === 2 || r.phase === 3 ? 'run' : 'wait'}>{r.phase >= 4 ? (r.next ? t('ag_verDone') : t('ag_verFail')) : r.phase >= 2 ? t('ag_verRun') : t('ag_verWait')}</AgentLine>
      </Card>
    </Frame>
  )
}

export function Replanned({ flow }) {
  const { t } = useI18n()
  const { s, act, conditions } = flow
  const { replan: r, journey: j } = s
  const next = r.next.route
  const d = next.minutes - r.prevMinutes
  const Row = ({ icon: I, tone, children }) => <div className="flex items-start gap-3 text-[14.5px] font-semibold leading-snug"><I size={20} className={cx('mt-px shrink-0', tone)} aria-hidden />{children}</div>
  return (
    <Frame footer={<>
      <Button iconRight={ArrowRight} className="w-full" onClick={act.acceptReplan}>{t('cont')}</Button>
      <SafetyBar onHelp={() => act.openHelp('replanned')} onEmergency={act.triggerEmergency} canListen={false} />
    </>}>
      <div className="flex flex-wrap gap-2"><Chip tone="ok" icon={BadgeCheck}>{t('newReady')}</Chip><Chip tone="neutral" icon={RefreshCw}>{j.replans + 1}</Chip></div>
      <p className="-mt-1.5 text-[13.5px] text-muted">{t('newReadySub')}</p>
      <FloorMap route={next} conditions={conditions} you={j.node} dest={next.to} focusFloor={nodeById[j.node].floor} />
      <Card className="flex flex-col gap-3 !p-4">
        <h3 className="text-[15px] font-bold text-navy-800">{t('changed')}</h3>
        <Row icon={RefreshCw} tone="text-terra-500">{t('chgVia', { via: viaLabel(next, t) })}</Row>
        <Row icon={Clock} tone="text-amberx-700">{d > 0 ? t('chgMore', { d }) : d < 0 ? t('chgLess', { d: -d }) : t('chgSame')}</Row>
        <Row icon={ShieldCheck} tone="text-okay-500">{t('verifiedSub')}</Row>
      </Card>
    </Frame>
  )
}

export function NoRoute({ flow }) {
  const { t } = useI18n()
  const { s, act, conditions } = flow
  const j = s.journey
  const from = j ? j.node : s.sel.start
  const dest = j ? j.route.to : null
  return (
    <Frame footer={<>
      <Button icon={LifeBuoy} className="w-full" onClick={() => act.openHelp('noRoute')}>{t('helpBtn')}</Button>
      <Button variant="secondary" icon={RefreshCw} className="w-full" onClick={act.recheck}>{t('tryAgain')}</Button>
      <Button variant="danger" size="md" icon={Siren} className="w-full" onClick={act.triggerEmergency}>{t('emergency')}</Button>
    </>}>
      <section className="rounded-3xl border-2 border-terra-100 bg-terra-50 p-4" role="alert">
        <div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-terra-500 text-white"><Warn size={26} aria-hidden /></span><h2 className="text-[20px] font-extrabold leading-tight text-terra-700">{t('noRouteT')}</h2></div>
        <p className="mt-2.5 text-[14.5px] leading-relaxed text-navy-800">{t('noRouteS')}</p>
      </section>
      <FloorMap variant="alert" conditions={conditions} you={from} dest={dest ?? undefined} focusFloor={nodeById[from].floor} />
    </Frame>
  )
}
