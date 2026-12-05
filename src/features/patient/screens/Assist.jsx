import { useState } from 'react'
import { Headset, MapPin, Navigation, ListChecks, Lock, Send, CircleCheck, Siren, ShieldCheck, Bot, Navigation2, Clock, Loader } from 'lucide-react'
import { Button, Card, Chip, Banner, Spinner, IconBox, cx } from '../../../components/ui'
import FloorMap from '../../../components/FloorMap'
import { Frame, stepText } from '../common'
import { useI18n } from '../../../i18n'
import { nodeById } from '../../../data/hospital'
import { rosterById } from '../../../data/staff'

export function Help({ flow }) {
  const { t } = useI18n()
  const { act } = flow
  const [busy, setBusy] = useState(false)
  const Li = ({ icon: I, children }) => <li className="flex items-center gap-3 text-[14.5px] font-semibold"><I size={19} className="shrink-0 text-teal-700" aria-hidden />{children}</li>
  return (
    <Frame footer={<>
      <Button icon={Send} className="w-full" disabled={busy} onClick={async () => { setBusy(true); await act.sendHelp() }}>{busy ? <Spinner /> : null}{t('agree')}</Button>
      <Button variant="secondary" className="w-full" onClick={act.backToJourney}>{t('cancel')}</Button>
    </>}>
      <div className="flex items-center gap-3"><IconBox icon={Headset} size={52} /><h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-navy-800">{t('helpT')}</h2></div>
      <p className="text-[14.5px] leading-relaxed text-muted">{t('helpS')}</p>
      <Card className="flex flex-col gap-3.5 !p-4">
        <p className="text-[12px] font-bold uppercase tracking-[.08em] text-muted">{t('sharedT')}</p>
        <ul className="flex flex-col gap-3.5"><Li icon={MapPin}>{t('sh1')}</Li><Li icon={Navigation}>{t('sh2')}</Li><Li icon={ListChecks}>{t('sh3')}</Li></ul>
      </Card>
      <Banner tone="amber" icon={Lock}>{t('neverShared')}</Banner>
      <Chip tone="neutral" icon={Bot} className="self-start">Assistance agent</Chip>
    </Frame>
  )
}

export function HelpSent({ flow }) {
  const { t } = useI18n()
  const { s, act, requests } = flow
  const req = requests.find((r) => r.id === s.help?.reqId)
  const status = req?.status ?? 'received'
  const cancelled = status === 'cancelled'
  const order = ['received', 'assigned', 'on_way', 'here']
  const resolved = status === 'resolved'
  const idx = resolved ? 3 : Math.max(0, order.indexOf(status))
  const role = req?.assignee && req.assignee !== 'demo' ? rosterById[req.assignee] : null
  const lastMsg = (req?.messages || []).slice(-1)[0]
  const rows = [t('hs_recv'), t('hs_assign'), t('hs_way', { m: req?.etaMin ?? 2 }), t('hs_here')]
  const here = status === 'here' || resolved
  return (
    <Frame footer={<>
      {s.journey && <Button variant={here ? 'primary' : 'secondary'} className="w-full" onClick={act.backToJourney}>{t('resume')}</Button>}
      {!here && !cancelled && <Button variant="secondary" className="w-full" onClick={act.cancelHelp}>{t('cancelReq')}</Button>}
      <Button variant="danger" size="md" icon={Siren} className="w-full" onClick={act.triggerEmergency}>{t('emergency')}</Button>
    </>}>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <span className="grid h-20 w-20 place-items-center rounded-full bg-teal-100"><Headset size={36} className="text-teal-700" aria-hidden /></span>
        <h2 className="text-[22px] font-extrabold tracking-tight text-navy-800">{cancelled ? t('helpCancelled') : resolved ? t('hs_resolved') : here ? t('hs_here') : t('helpT')}</h2>
        {resolved && <p className="text-[15px] font-semibold text-teal-800">{t('hs_resolvedS')}</p>}
        {!cancelled && !here && <p className="text-[15px] font-semibold text-teal-800">{t('stay')}</p>}
        <div className="flex flex-wrap justify-center gap-2">{req && <Chip tone="navy">{t('ref', { id: req.id })}</Chip>}{role && <Chip tone="teal" icon={Headset}>{t('hs_assigned_to', { role: t(role.roleKey) })}</Chip>}</div>
      </div>
      {!cancelled && (
        <Card className="flex flex-col gap-4 !p-4" role="status" aria-live="polite">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-3 text-[14.5px] font-semibold">
              {i < idx || (i === idx && (here || i === 0 && status !== 'received')) ? <CircleCheck size={22} className="text-okay-500" aria-hidden /> : i === idx ? <Spinner size={22} className="text-teal-600" /> : <span className="m-px h-5 w-5 rounded-full border-2 border-line" aria-hidden />}
              <span className={i > idx ? 'text-muted' : ''}>{r}</span>
            </div>
          ))}
        </Card>
      )}
      {lastMsg && !cancelled && <Banner tone="teal" icon={Headset} role="status"><span className="block text-[12px] font-bold uppercase tracking-wide opacity-80">{t('hs_msg')}</span><span className="block">{t(lastMsg.key)}</span></Banner>}
      <FloorMap compact conditions={flow.conditions} you={req?.location ?? flow.s.sel.start} focusFloor={nodeById[req?.location ?? flow.s.sel.start].floor} />
    </Frame>
  )
}

export function Emergency({ flow }) {
  const { t } = useI18n()
  const { s, act, requests, conditions } = flow
  const em = s.emergency
  const req = requests.find((r) => r.id === em.reqId)
  const acked = ['acknowledged', 'on_way', 'here', 'resolved'].includes(req?.status)
  const hereS = req?.status === 'here', resolvedS = req?.status === 'resolved'
  const lastMsg = (req?.messages || []).slice(-1)[0]
  return (
    <Frame footer={em.cancelled ? <Button className="w-full" onClick={act.leaveEmergency}>{t('back')}</Button> : <Button variant="secondary" className="w-full" onClick={act.cancelEmergency}>{t('falseAlarm')}</Button>}>
      <section className="rounded-[26px] bg-terra-500 p-[18px] text-white shadow-card" role="alert">
        <div className="flex items-center gap-3.5"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20"><Siren size={30} aria-hidden /></span><h2 className="text-[23px] font-extrabold leading-tight">{t('emT')}</h2></div>
        <p className="mt-3 text-[16px] font-medium leading-relaxed">{t('emS')}</p>
      </section>
      {em.cancelled ? <Banner tone="amber" icon={CircleCheck} role="status">{t('emCancelled')}</Banner> : (
        <Banner tone="ok" icon={req ? CircleCheck : Loader} role="status"><span className="block">{t('emSent')}</span><span className="mt-0.5 block text-[13px] font-medium opacity-90">{resolvedS ? t('emResolved') : hereS ? t('emStaffHere') : acked ? t('emStaffAck') : t('emStaffSt')}</span></Banner>
      )}
      {!em.cancelled && lastMsg && <Banner tone="teal" icon={Headset} role="status"><span className="block text-[12px] font-bold uppercase tracking-wide opacity-80">{t('hs_msg')}</span><span className="block">{t(lastMsg.key)}</span></Banner>}
      {!em.cancelled && (
        <>
          <FloorMap variant="alert" route={em.route ?? undefined} conditions={conditions} you={em.node} dest={em.route ? em.route.to : undefined} focusFloor={nodeById[em.node].floor} />
          {em.route ? (
            <Card className="flex flex-col gap-2.5 !p-4"><div className="flex items-center gap-2 text-[15px] font-bold text-terra-700"><Navigation2 size={19} aria-hidden />{t('emDir', { m: em.route.distance })}</div>
              <ol className="flex flex-col gap-1.5">{em.steps.map((x, i) => <li key={i} className="text-[13.5px] leading-snug text-navy-800">{i + 1}. {stepText(x, t)}</li>)}</ol></Card>
          ) : em.checked && !em.atCasualty ? <Banner tone="amber" icon={Clock}><span className="block">{t('emDirNo')}</span></Banner> : null}
          <Banner tone="teal" icon={ShieldCheck} className="!font-medium">{t('emStay')}</Banner>
        </>
      )}
      <p className="flex items-start gap-2 px-1 text-[12.5px] leading-snug text-muted"><ShieldCheck size={15} className="mt-px shrink-0" aria-hidden />{t('emNote')}</p>
    </Frame>
  )
}
