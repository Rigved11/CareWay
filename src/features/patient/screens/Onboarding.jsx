import { useState } from 'react'
import { ArrowRight, Bone, ScanLine, Pill, Receipt, Cross, CircleCheck, ShieldCheck, Hospital, Search, Mic, Send, Footprints, Accessibility, UserRound, Armchair, MapPin, Bot, Check, Siren, Languages, CircleHelp } from 'lucide-react'
import { Button, Card, Chip, IconBox, Option, SectionLabel, Sheet, Banner, AgentLine, Spinner, cx } from '../../../components/ui'
import FloorMap from '../../../components/FloorMap'
import { Frame } from '../common'
import { useI18n } from '../../../i18n'
import { useListen } from '../../../hooks/useStore'
import { DESTINATIONS, START_NODES, NODES, nodeById, destById } from '../../../data/hospital'
import { DEST_ICONS as ICONS } from '../../../components/destIcons'
import { useStore } from '../../../hooks/useStore'


export function Welcome({ flow }) {
  const { t, lang, setLang, langs } = useI18n()
  const { config } = useStore()
  return (
    <Frame footer={<>
      <Button iconRight={ArrowRight} className="w-full" onClick={() => flow.act.go('setup')}>{t('getStarted')}</Button>
      <p className="flex items-center justify-center gap-2 text-center text-[12.5px] leading-snug text-muted"><ShieldCheck size={15} className="shrink-0 text-teal-700" aria-hidden />{t('anon')}</p>
    </>}>
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-teal-700 via-teal-800 to-navy-800 p-[18px] pb-4 text-white shadow-phone/30">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden />
        <div className="flex items-center gap-2 text-[12px] font-bold tracking-wide opacity-90"><Hospital size={15} aria-hidden />{config.hospital.name || t('hospital')}</div>
        <h1 className="mt-3 text-[25px] font-extrabold leading-[1.22] tracking-tight">{t('tagline')}</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-white/90">{t('taglineSub')}</p>
        <div className="mt-3.5 rounded-2xl bg-white p-1.5"><FloorMap compact showTabs={false} focusFloor={0} you="ent" className="border-0" route={{ nodes: ['ent', 'rec', 'g_l1', 'rad'], edgeIds: ['g_ent_rec', 'g_rec_l1', 'g_l1_rad'] }} dest="rad" /></div>
      </section>
      <SectionLabel>{t('chooseLang')}</SectionLabel>
      <div role="radiogroup" aria-label={t('chooseLang')} className="flex flex-col gap-2">
        {langs.map((l) => {
          const on = lang === l.code
          return (
            <button key={l.code} role="radio" aria-checked={on} onClick={() => setLang(l.code)}
              className={cx('flex min-h-[62px] items-center gap-3.5 rounded-2xl border-[1.5px] bg-white px-4 py-2.5 text-left transition card-b', on ? 'border-teal-700 bg-teal-50 shadow-[0_0_0_3px_rgba(15,118,110,.12)]' : 'border-line hover:border-teal-200')}>
              <span className={cx('grid h-10 w-10 place-items-center rounded-xl text-[13px] font-extrabold', on ? 'bg-teal-700 text-white' : 'bg-teal-50 text-teal-700')}>{l.code.toUpperCase()}</span>
              <span className="flex flex-col leading-tight"><span className="text-[18px] font-semibold">{l.native}</span><span className="text-[12px] font-medium text-muted">{l.english}</span></span>
              {on ? <CircleCheck size={24} className="ml-auto text-teal-700" aria-hidden /> : <span className="ml-auto h-6 w-6 rounded-full border-2 border-line" aria-hidden />}
            </button>
          )
        })}
      </div>
    </Frame>
  )
}

function StartSheet({ open, onClose, value, onPick }) {
  const { t } = useI18n()
  const [unsure, setUnsure] = useState(false)
  const ground = NODES.filter((n) => n.floor === 0)
  return (
    <Sheet open={open} onClose={() => { setUnsure(false); onClose() }} title={unsure ? t('seeNearby') : t('startPoint')}>
      <div className="flex flex-col gap-2">
        {(unsure ? ground.map((n) => n.id) : START_NODES).map((id) => (
          <button key={id} onClick={() => { onPick(id); setUnsure(false); onClose() }} className={cx('flex min-h-[56px] items-center gap-3 rounded-2xl border-[1.5px] px-3.5 py-2 text-left', value === id ? 'border-teal-700 bg-teal-50' : 'border-line bg-white')}>
            <IconBox icon={MapPin} tone="blue" size={38} />
            <span className="flex flex-col leading-tight"><span className="text-[15px] font-semibold">{t(`n_${id}`)}</span>{unsure && <span className="text-[12.5px] text-muted">{t('lookFor', { lm: t(`lm_n_${id}`) })}</span>}{!unsure && <span className="text-[12px] text-muted">{t('floor_0')}</span>}</span>
            {value === id && <Check size={18} className="ml-auto text-teal-700" aria-hidden />}
          </button>
        ))}
        {!unsure && <button onClick={() => setUnsure(true)} className="mt-1 flex min-h-[52px] items-center gap-3 rounded-2xl bg-mist px-3.5 text-left text-[14.5px] font-semibold text-navy-700"><CircleHelp size={20} aria-hidden />{t('notSure')}</button>}
      </div>
    </Sheet>
  )
}

export function Setup({ flow }) {
  const { t, lang, speech } = useI18n()
  const { s, act } = flow
  const [q, setQ] = useState('')
  const [text, setText] = useState('')
  const [sheet, setSheet] = useState(false)
  const mic = useListen(speech, (v) => { setText(v); act.parseText(v) })
  const list = DESTINATIONS.filter((d) => d.enabled !== false).filter((d) => t(d.nameKey).toLowerCase().includes(q.trim().toLowerCase()))
  const n = s.sel.needs
  const intent = s.intent
  return (
    <Frame footer={<>
      {!s.sel.dest && <p className="text-center text-[12.5px] font-medium text-muted" role="status">{t('pickDest')}</p>}
      <Button icon={Search} className="w-full" disabled={!s.sel.dest} onClick={() => act.go('confirm')}>{t('findRoute')}</Button>
    </>}>
      <h2 className="text-[23px] font-extrabold leading-tight tracking-tight text-navy-800">{t('where')}</h2>

      <Card className="!p-3">
        <label htmlFor="say" className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.08em] text-muted"><Bot size={15} aria-hidden />{t('sayIt')}</label>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); act.parseText(text) }}>
          <input id="say" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('sayPh')} autoComplete="off"
            className="min-h-[48px] min-w-0 flex-1 rounded-xl border-[1.5px] border-line bg-mist px-3.5 text-[14.5px] outline-none placeholder:text-[#8497a6] focus:border-teal-600 focus:bg-white" />
          {mic.supported && <button type="button" aria-label={t('mic')} onClick={mic.start} className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-xl', mic.listening ? 'bg-terra-500 text-white' : 'bg-teal-50 text-teal-700')}><Mic size={20} /></button>}
          <button type="submit" aria-label={t('send')} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-700 text-white">{intent?.busy ? <Spinner /> : <Send size={19} />}</button>
        </form>
        {intent && !intent.busy && (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-teal-50 px-3 py-2 text-[13.5px] font-medium text-teal-900" role="status">
            <Chip tone="teal" icon={Bot} className="shrink-0">{t('intentAgent')}</Chip>
            <span className="pt-0.5">{intent.found ? t('intentOk', { dest: t(destById[intent.dest].nameKey) }) : t('intentNo')}</span>
          </div>
        )}
        {intent?.urgent && !intent.busy && <Banner tone="alert" icon={Siren} role="alert" className="mt-2.5"><div className="flex items-center justify-between gap-2"><span>{t('emergency')}?</span><button onClick={flow.act.triggerEmergency} className="rounded-lg bg-white px-3 py-1.5 text-[13px] font-bold text-terra-600">{t('emergency')}</button></div></Banner>}
      </Card>

      <div className="relative">
        <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input aria-label={t('searchPh')} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPh')} className="min-h-[46px] w-full rounded-2xl border-[1.5px] border-line bg-white pl-10 pr-3 text-[14.5px] outline-none focus:border-teal-600" />
      </div>
      <div role="radiogroup" aria-label={t('where')} className="flex flex-col gap-2">
        {list.length === 0 && <p className="px-1 text-[14px] text-muted">{t('noMatch')}</p>}
        {list.map((d) => {
          const I = ICONS[d.icon], on = s.sel.dest === d.id
          return (
            <button key={d.id} role="radio" aria-checked={on} onClick={() => act.setDest(d.id)} className={cx('flex min-h-[60px] items-center gap-3 rounded-2xl border-[1.5px] bg-white px-3.5 py-2 text-left transition card-b', on ? 'border-teal-700 bg-teal-50 shadow-[0_0_0_3px_rgba(15,118,110,.12)]' : 'border-line hover:border-teal-200')}>
              <IconBox icon={I} selected={on} />
              <span className="flex flex-col leading-tight"><span className="text-[15.5px] font-semibold">{t(d.nameKey)}</span><span className="text-[12px] font-medium text-muted">{t(`floor_${d.floor}`)}</span></span>
              {on && <CircleCheck size={22} className="ml-auto text-teal-700" aria-hidden />}
            </button>
          )
        })}
      </div>

      <SectionLabel icon={Accessibility}>{t('needs')}</SectionLabel>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={t('needs')}>
        <Option icon={Footprints} selected={n.stepFree} disabled={n.wheelchair} hint={n.wheelchair ? t('stepFreeLocked') : undefined} onClick={() => act.toggleNeed('stepFree')}>{t('needStepFree')}</Option>
        <Option icon={Accessibility} selected={n.wheelchair} onClick={() => act.toggleNeed('wheelchair')}>{t('needWheelchair')}</Option>
        <Option icon={UserRound} selected={n.walker} onClick={() => act.toggleNeed('walker')}>{t('needWalker')}</Option>
        <Option icon={Armchair} selected={n.rest} onClick={() => act.toggleNeed('rest')}>{t('needRest')}</Option>
      </div>

      <button onClick={() => setSheet(true)} className="flex min-h-[62px] items-center gap-3 rounded-2xl border border-line bg-white px-3.5 py-2 text-left shadow-card card-b">
        <IconBox icon={MapPin} tone="blue" size={38} />
        <span className="flex flex-col leading-tight"><span className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">{t('startPoint')}</span><span className="text-[15px] font-semibold">{t(`n_${s.sel.start}`)}, {t(`floor_${nodeById[s.sel.start].floor}`)}</span></span>
        <span className="ml-auto text-[13.5px] font-bold text-teal-700">{t('change')}</span>
      </button>
      <StartSheet open={sheet} onClose={() => setSheet(false)} value={s.sel.start} onPick={act.setStart} />
    </Frame>
  )
}

const accChips = (d, t) => [d.access?.stepFreeEntrance && t('acc_step'), d.access?.wheelchair && t('acc_wheel'), d.access?.restroom && t('acc_rest'), d.access?.seating && t('acc_seat')].filter(Boolean)

export function Confirm({ flow }) {
  const { t } = useI18n()
  const { s, act } = flow
  const d = destById[s.sel.dest], n = s.sel.needs
  const chips = [n.stepFree && t('needStepFree'), n.wheelchair && t('needWheelchair'), n.walker && t('needWalker'), n.rest && t('needRest')].filter(Boolean)
  const Row = ({ icon: I, label, children }) => <div className="flex items-start gap-3 border-b border-line py-3 last:border-0"><IconBox icon={I} size={38} /><div className="flex min-w-0 flex-col gap-0.5"><span className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">{label}</span>{children}</div></div>
  return (
    <Frame footer={<>
      <Button icon={Check} className="w-full" onClick={act.startPlanning}>{t('yes')}</Button>
      <Button variant="secondary" className="w-full" onClick={() => act.go('setup')}>{t('change')}</Button>
    </>}>
      <Chip tone="teal" icon={Bot} className="self-start">{t('intentAgent')}</Chip>
      <div><h2 className="text-[24px] font-extrabold tracking-tight text-navy-800">{t('confirmT')}</h2><p className="mt-1 text-[14.5px] text-muted">{t('confirmS')}</p></div>
      <Card className="!py-1">
        <Row icon={MapPin} label={t('from')}><span className="text-[15.5px] font-semibold">{t(`n_${s.sel.start}`)}, {t(`floor_${nodeById[s.sel.start].floor}`)}</span></Row>
        <Row icon={ArrowRight} label={t('to')}><span className="text-[15.5px] font-semibold">{t(d.nameKey)} · {t(`floor_${d.floor}`)}</span></Row>
        {accChips(d, t).length > 0 && <Row icon={Accessibility} label={t('destAccess')}><div className="flex flex-wrap gap-1.5">{accChips(d, t).map((c) => <Chip key={c} tone="ok">{c}</Chip>)}</div></Row>}
        <Row icon={Accessibility} label={t('needs')}><div className="flex flex-wrap gap-1.5">{chips.length ? chips.map((c) => <Chip key={c} tone="teal">{c}</Chip>) : <span className="text-[14.5px] font-medium">{t('noneNeeds')}</span>}</div></Row>
      </Card>
      <FloorMap compact showTabs={false} you={s.sel.start} dest={d.floor === nodeById[s.sel.start].floor ? d.node : undefined} focusFloor={nodeById[s.sel.start].floor} />
    </Frame>
  )
}

export function Planning({ flow }) {
  const { t } = useI18n()
  const ph = flow.s.plan.phase
  const st = (i) => (ph > i ? 'done' : ph === i ? 'run' : 'wait')
  return (
    <Frame>
      <div className="flex flex-col items-center gap-3 pt-6 text-center">
        <div className="relative grid h-20 w-20 place-items-center rounded-full bg-teal-100"><span className="absolute inset-0 animate-pulseRing rounded-full bg-teal-600/30" aria-hidden /><ShieldCheck size={36} className="text-teal-700" aria-hidden /></div>
        <h2 className="text-[23px] font-extrabold tracking-tight text-navy-800">{t('planning')}</h2>
        <p className="max-w-[260px] text-[14.5px] text-muted">{t('planningSub')}</p>
      </div>
      <Card className="flex flex-col gap-3.5 !p-4"><AgentLine state={st(0)}>{t('p_map')}</AgentLine><AgentLine state={st(1)}>{t('p_plan')}</AgentLine><AgentLine state={st(2)}>{t('p_verify')}</AgentLine></Card>
    </Frame>
  )
}
