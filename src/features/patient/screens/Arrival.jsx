import { CircleCheck, Bone, ScanLine, Pill, Receipt, Cross, ShieldCheck, Send, PartyPopper } from 'lucide-react'
import { Button, Card, Chip, Spinner, cx } from '../../../components/ui'
import { Frame } from '../common'
import { useI18n } from '../../../i18n'
import { destById } from '../../../data/hospital'
import { DEST_ICONS } from '../../../components/destIcons'

const TAGS = ['tg_clear', 'tg_conf', 'tg_lift', 'tg_far', 'tg_staff']
const DICON = DEST_ICONS

export function Arrived({ flow }) {
  const { t } = useI18n()
  const { s, act } = flow
  const { journey: j, feedback: f } = s
  const d = destById[s.sel.dest], DI = DICON[d.icon]
  const Stat = ({ v, l }) => <div className="flex flex-1 flex-col items-center gap-0.5 px-1 py-3 text-center"><span className="text-[22px] font-extrabold leading-none text-navy-800">{v}</span><span className="text-[11.5px] font-semibold leading-tight text-muted">{l}</span></div>
  return (
    <Frame footer={f.done ? <Button className="w-full" onClick={act.newJourney}>{t('newJourney')}</Button> : <Button icon={Send} className="w-full" disabled={!f.rating || f.busy} onClick={act.submitFeedback}>{f.busy && <Spinner />}{t('submit')}</Button>}>
      <div className="flex flex-col items-center gap-2.5 pt-1 text-center">
        <span className="grid h-24 w-24 place-items-center rounded-full bg-okay-100 shadow-[0_0_0_12px_rgba(30,142,90,.1)]"><CircleCheck size={58} className="text-okay-500" aria-hidden /></span>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-tight text-navy-800">{t('arrived')}</h1>
        <Chip tone="teal" icon={DI} className="!px-3.5 !py-1.5 !text-[14px]">{t(d.nameKey)}, {t(`floor_${d.floor}`)}</Chip>
      </div>
      <Card className="flex divide-x divide-line !p-0">
        <Stat v={`${Math.max(1, Math.round(j.sim / 60))} ${t('min')}`} l={t('jTime')} />
        <Stat v={j.replans} l={t('jReplans')} />
        <Stat v={j.wrong} l={t('jWrong')} />
      </Card>
      {f.done ? (
        <Card className="flex flex-col items-center gap-2 text-center" role="status"><PartyPopper size={28} className="text-teal-700" aria-hidden /><h2 className="text-[19px] font-bold text-navy-800">{t('thanks')}</h2><p className="text-[14px] text-muted">{t('thanksS')}</p></Card>
      ) : (
        <Card className="flex flex-col gap-3 !p-4">
          <h2 className="text-[16px] font-bold leading-snug text-navy-800" id="conf-q">{t('conf')}</h2>
          <div role="radiogroup" aria-labelledby="conf-q" className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={f.rating === n} aria-label={String(n)} onClick={() => act.setRating(n)} className={cx('h-[52px] flex-1 rounded-2xl text-[19px] font-extrabold transition card-b', f.rating === n ? 'bg-teal-700 text-white shadow-cta' : 'border-[1.5px] border-line bg-white text-teal-800 hover:border-teal-200')}>{n}</button>)}
          </div>
          <div className="flex justify-between text-[12px] font-semibold text-muted"><span>1 · {t('confLow')}</span><span>5 · {t('confHigh')}</span></div>
          <p className="mt-1 text-[12px] font-bold uppercase tracking-[.08em] text-muted">{t('tagsT')}</p>
          <div className="flex flex-wrap gap-2">{TAGS.map((k) => <button key={k} role="checkbox" aria-checked={f.tags.includes(k)} onClick={() => act.toggleTag(k)} className={cx('min-h-[40px] rounded-full border-[1.5px] px-3.5 text-[13.5px] font-semibold card-b', f.tags.includes(k) ? 'border-teal-700 bg-teal-50 text-teal-800' : 'border-line bg-white')}>{t(k)}</button>)}</div>
        </Card>
      )}
      <p className="flex items-center justify-center gap-2 px-2 text-center text-[12.5px] leading-snug text-muted"><ShieldCheck size={15} className="shrink-0 text-teal-700" aria-hidden />{t('arrFoot')}</p>
    </Frame>
  )
}
