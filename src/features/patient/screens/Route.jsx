import { BadgeCheck, TriangleAlert, ArrowRight, Share2, CircleCheck, CircleX, ChevronDown, Clock, Route as RouteIcon, ArrowUp, LifeBuoy, Bot } from 'lucide-react'
import { Button, Card, Chip, Banner, Spinner, cx } from '../../../components/ui'
import FloorMap from '../../../components/FloorMap'
import { Frame, viaLabel } from '../common'
import { useI18n } from '../../../i18n'
import { useTick } from '../../../hooks/useStore'
import { assetByEdge, edgeById, nodeById, destById } from '../../../data/hospital'
import { profileFrom } from '../../../engine/routing'

export function RouteScreen({ flow }) {
  const { t } = useI18n()
  useTick(1000)
  const { s, act, conditions } = flow
  const { plan, sel } = s
  const route = plan.routes.find((r) => r.id === plan.selected)
  const verif = route && plan.verifs[route.id]
  const busy = plan.status === 'planning'
  const verified = !!verif?.verified && !busy
  const prof = profileFrom(sel.needs)
  const age = (assetId) => Math.max(0, Math.round((Date.now() - (conditions[assetId]?.lastVerifiedAt ?? 0)) / 1000))
  const liftAssets = route.edgeIds.map((id) => assetByEdge[id]).filter((a) => a && a.kind === 'lift')
  const from = destById[sel.dest]
  const share = async () => {
    const text = t('shareText', { from: t(`n_${sel.start}`), to: t(from.nameKey), m: route.minutes })
    try { await navigator.clipboard.writeText(text) } catch {}
    act.toast('shared')
  }
  const Why = ({ children }) => <li className="flex items-start gap-2.5 text-[14px] leading-snug"><CircleCheck size={18} className="mt-px shrink-0 text-okay-500" aria-hidden />{children}</li>

  return (
    <Frame footer={verified ? (
      <div className="flex gap-2.5"><Button iconRight={ArrowRight} className="flex-1" onClick={act.startJourney}>{t('startJourney')}</Button><Button variant="secondary" aria-label={t('share')} className="!px-4" onClick={share}><Share2 size={21} /></Button></div>
    ) : (
      <>
        <Banner tone="amber" icon={TriangleAlert} role="alert">{busy ? t('reverifying') : t('notVerifiedSub')}</Banner>
        <Button variant="secondary" icon={LifeBuoy} className="w-full" disabled={busy} onClick={() => act.openHelp('route')}>{t('helpBtn')}</Button>
        <Button className="w-full" disabled>{t('cantStart')}</Button>
      </>
    )}>
      <div className="flex flex-wrap items-center gap-2">
        {verified ? <Chip tone="ok" icon={BadgeCheck}>{t('verified')}</Chip> : busy ? <Chip tone="neutral" icon={Spinner}>{t('reverifying')}</Chip> : <Chip tone="amber" icon={TriangleAlert}>{t('notVerified')}</Chip>}
        <Chip tone="neutral" icon={Bot}>Verifier</Chip>
      </div>
      {verified && <p className="-mt-1.5 text-[13.5px] text-muted">{t('verifiedSub')}</p>}

      <FloorMap route={route} conditions={conditions} you={sel.start} dest={from.node} focusFloor={nodeById[sel.start].floor} />

      <Card className="flex items-stretch !p-0">
        {[[Clock, route.minutes, t('min')], [RouteIcon, route.distance, t('dist')], [ArrowUp, route.lifts, t('lift')]].map(([I, v, u], i) => (
          <div key={i} className={cx('flex flex-1 flex-col items-center gap-0.5 py-3', i > 0 && 'border-l border-line')}><I size={17} className="text-teal-700" aria-hidden /><span className="text-[21px] font-extrabold leading-none text-navy-800">{v}</span><span className="text-[12px] font-semibold text-muted">{u}</span></div>
        ))}
      </Card>

      {plan.routes.length > 1 && (
        <div role="radiogroup" aria-label={t('options')} className="flex flex-col gap-2">
          <p className="text-[12px] font-bold uppercase tracking-[.08em] text-muted">{t('options')}</p>
          {plan.routes.map((r, i) => {
            const on = r.id === plan.selected, v = plan.verifs[r.id]?.verified
            return (
              <button key={r.id} role="radio" aria-checked={on} onClick={() => act.selectRoute(r.id)} className={cx('flex min-h-[58px] items-center gap-3 rounded-2xl border-[1.5px] bg-white px-3.5 py-2 text-left card-b', on ? 'border-teal-700 bg-teal-50' : 'border-line')}>
                <span className="flex flex-col leading-tight"><span className="text-[14.5px] font-bold">{t('via', { via: viaLabel(r, t) })}</span><span className="text-[12.5px] text-muted">{r.minutes} {t('min')} · {r.distance} {t('dist')}</span></span>
                <span className="ml-auto flex flex-col items-end gap-1">{i === 0 && <Chip tone="navy">{t('fastest')}</Chip>}{v ? <Chip tone="ok" icon={BadgeCheck}>{t('verified')}</Chip> : <Chip tone="amber">{t('notVerified')}</Chip>}</span>
              </button>
            )
          })}
        </div>
      )}

      {verified && (
        <Card className="!p-4">
          <h3 className="mb-2.5 text-[15px] font-bold text-navy-800">{t('why')}</h3>
          <ul className="flex flex-col gap-2.5">
            {prof.stepFree && <Why>{t('whyStep')}</Why>}
            <Why>{t('whyWide', { w: verif.minWidth })}</Why>
            {liftAssets.map((a) => <Why key={a.id}>{t('whyLift', { lift: t(a.nameKey), s: age(a.id) })}</Why>)}
            <Why>{t('whyPublic')}</Why>
            {prof.rest && route.hasBench && <Why>{t('whyRest')}</Why>}
          </ul>
        </Card>
      )}

      {verif && (
        <details className="group rounded-2xl border border-line bg-white card-b">
          <summary className="flex min-h-[50px] cursor-pointer list-none items-center gap-2 px-4 text-[14px] font-bold text-navy-800"><BadgeCheck size={18} className="text-teal-700" aria-hidden />{t('checks')}<ChevronDown size={18} className="ml-auto transition group-open:rotate-180" aria-hidden /></summary>
          <ul className="flex flex-col gap-2 px-4 pb-3.5">
            {verif.checks.map((c) => <li key={c.id} className="flex items-start gap-2.5 text-[13.5px] leading-snug">{c.ok ? <CircleCheck size={17} className="mt-px shrink-0 text-okay-500" aria-hidden /> : <CircleX size={17} className="mt-px shrink-0 text-terra-500" aria-hidden />}<span className={c.ok ? '' : 'font-semibold text-terra-700'}>{t(c.id)}</span></li>)}
          </ul>
        </details>
      )}
    </Frame>
  )
}
