import { useState } from 'react'
import { Building2, Languages, Accessibility, BellRing, Check, Lock, Type, Contrast, Volume2, Hospital } from 'lucide-react'
import { Button, Chip, cx } from '../../../components/ui'
import { store } from '../../../services/backend'
import { LANGS } from '../../../i18n/strings'
import S from '../../../i18n/strings'
import { Panel, Tabs, Select, Field } from '../../staff/shared'
import { Toggle, Locked, useAdmin } from '../shared'

const Row = ({ icon: I, title, text, children }) => <div className="flex items-center gap-4 border-b border-line py-3.5 last:border-0"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700"><I size={19} /></span><div className="min-w-0 flex-1"><div className="text-[14.5px] font-bold text-navy-800">{title}</div><div className="text-[12.5px] font-medium text-muted">{text}</div></div>{children}</div>
const inp = 'min-h-[42px] w-full rounded-xl border-[1.5px] border-line px-3 text-[14px] font-medium outline-none focus:border-teal-600'

function Hosp() {
  const { state, go } = useAdmin()
  const h = state.config.hospital, can = state.config.access.adminEditDirectory
  const [f, setF] = useState({ name: h.name || S.hospital[0], address: h.address, helpline: h.helpline })
  const [ok, setOk] = useState(false)
  const save = () => { store.setConfig('hospital', { name: f.name.trim() === S.hospital[0] ? '' : f.name.trim(), address: f.address, helpline: f.helpline }, 'Hospital information updated'); setOk(true) }
  const cats = [...new Set(state.directory.map((d) => d.category))]
  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
      <Panel title="Hospital information" icon={Building2}>
        <div className="flex flex-col gap-4">
          <Field label="Hospital name (shown to visitors on the welcome screen and in the consoles)"><input value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setOk(false) }} aria-label="Hospital name" className={inp} /></Field>
          <p className="-mt-2 text-[12px] font-medium text-muted">Leave the default to keep the translated name in English, Hindi and Marathi. A custom name is shown as typed in every language.</p>
          <Field label="Address"><input value={f.address} onChange={(e) => { setF({ ...f, address: e.target.value }); setOk(false) }} aria-label="Address" className={inp} /></Field>
          <Field label="Emergency / information line"><input value={f.helpline} onChange={(e) => { setF({ ...f, helpline: e.target.value }); setOk(false) }} aria-label="Helpline" className={inp} /></Field>
          <div className="flex items-center gap-3"><Button size="md" icon={Check} onClick={save} disabled={!can || !f.name.trim()}>Save</Button>{ok && <span role="status" className="text-[13.5px] font-semibold text-okay-700">Saved. The visitor welcome screen shows the new name.</span>}{!can && <Locked>Turned off in Privacy &amp; audit</Locked>}</div>
        </div>
      </Panel>
      <Panel title="Departments" icon={Hospital} action={<button onClick={() => go('directory')} className="text-[13px] font-bold text-teal-700">Manage in Directory</button>}>
        <ul className="flex flex-col gap-2">{cats.map((c) => { const l = state.directory.filter((d) => d.category === c); return <li key={c} className="flex items-center gap-2 text-[14px] font-semibold text-navy-800">{c}<Chip tone="neutral" className="ml-auto !px-2 !py-0.5 !text-[11.5px]">{l.filter((d) => d.enabled).length} of {l.length} enabled</Chip></li> })}</ul>
      </Panel>
    </div>
  )
}

function Langs() {
  const { state } = useAdmin()
  const L = state.config.languages, on = Object.values(L.enabled).filter(Boolean).length
  const setEn = (code, v) => {
    if (!v && on <= 1) return
    const enabled = { ...L.enabled, [code]: v }
    const def = enabled[L.default] ? L.default : Object.keys(enabled).find((k) => enabled[k])
    store.setConfig('languages', { enabled, default: def }, `Language ${code.toUpperCase()} ${v ? 'enabled' : 'disabled'}`)
  }
  return (
    <Panel title="Visitor languages" icon={Languages} action={<Chip tone="neutral" className="!text-[11.5px]">Applies to the visitor app at once</Chip>}>
      <div className="grid gap-4 md:grid-cols-3">{LANGS.map((l, i) => { const e = L.enabled[l.code], def = L.default === l.code; return (
        <div key={l.code} className={cx('flex flex-col gap-3 rounded-2xl border-[1.5px] p-4', e ? 'border-teal-700/40 bg-teal-50/40' : 'border-line')}>
          <div className="flex items-center gap-3"><span className={cx('grid h-11 w-11 place-items-center rounded-xl text-[13px] font-extrabold', e ? 'bg-teal-700 text-white' : 'bg-mist text-muted')}>{l.code.toUpperCase()}</span><div><div className="text-[17px] font-semibold" lang={l.code}>{l.native}</div><div className="text-[12px] font-medium text-muted">{l.english}</div></div><span className="ml-auto"><Toggle on={e} disabled={e && on <= 1} onChange={(v) => setEn(l.code, v)} label={`${l.english} enabled`} /></span></div>
          <p lang={l.code} className="rounded-xl bg-white px-3 py-2 text-[14px] font-medium">{S.tagline[i]}</p>
          <label className={cx('flex min-h-[40px] items-center gap-2 text-[13px] font-bold', !e && 'opacity-50')}><input type="radio" name="deflang" className="h-4 w-4 accent-teal-700" checked={def} disabled={!e} onChange={() => store.setConfig('languages', { default: l.code }, `Default language set to ${l.english}`)} />Default language</label>
        </div>) })}</div>
      <p className="mt-4 text-[12.5px] font-medium text-muted">At least one language must stay on. Visitors using a language that is switched off move to the default. Translations are managed in the string table (<code>src/i18n/strings.js</code>).</p>
    </Panel>
  )
}

function A11y() {
  const { state } = useAdmin()
  const a = state.config.a11y
  const set = (k) => (v) => store.setConfig('a11y', { [k]: v })
  return (
    <Panel title="Accessibility defaults for visitors" icon={Accessibility}>
      <Row icon={Type} title="Large text" text="Start the visitor app with larger text."><Toggle on={a.large} onChange={set('large')} label="Large text default" /></Row>
      <Row icon={Contrast} title="High contrast" text="Start the visitor app in high-contrast mode."><Toggle on={a.contrast} onChange={set('contrast')} label="High contrast default" /></Row>
      <Row icon={Volume2} title="Read aloud" text="Turn read-aloud on at the start of a journey."><Toggle on={a.readAloud} onChange={set('readAloud')} label="Read aloud default" /></Row>
      <p className="mt-3 text-[12.5px] font-medium text-muted">Defaults apply to new visitor sessions. In this demo they also update the visitor app that is already open. Visitors can still change them for themselves.</p>
    </Panel>
  )
}

function Notify() {
  const { state } = useAdmin()
  const n = state.config.notify
  const set = (k) => (v) => store.setConfig('notify', { [k]: v })
  return (
    <Panel title="Staff notifications & alerts" icon={BellRing}>
      <Row icon={BellRing} title="Emergency banner" text="Flashing banner with a Respond button for every unacknowledged emergency."><Locked>Always on</Locked></Row>
      <Row icon={BellRing} title="New request pop-ups" text="Toast in the staff console when a visitor sends a help request."><Toggle on={n.requestToasts} onChange={set('requestToasts')} label="Request pop-ups" /></Row>
      <Row icon={BellRing} title="Lift feed warning" text="Banner when lift status stops refreshing."><Toggle on={n.staleFeed} onChange={set('staleFeed')} label="Lift feed warning" /></Row>
      <Row icon={BellRing} title="No-route warning" text="Banner when a visitor has no verified route."><Toggle on={n.noRoute} onChange={set('noRoute')} label="No-route warning" /></Row>
      <Row icon={BellRing} title="Waiting-time warning" text="Highlight a help request that nobody has accepted after this long."><Select label="Waiting-time warning" value={String(n.waitWarnMin)} onChange={(v) => store.setConfig('notify', { waitWarnMin: +v })} className="w-[130px]">{[2, 5, 10, 15].map((m) => <option key={m} value={m}>{m} min</option>)}</Select></Row>
    </Panel>
  )
}

export default function Settings() {
  const [tab, setTab] = useState('hospital')
  const V = { hospital: Hosp, languages: Langs, access: A11y, notify: Notify }[tab]
  return <div className="flex flex-col gap-5"><Tabs value={tab} onChange={setTab} options={[['hospital', 'Hospital & departments'], ['languages', 'Languages'], ['access', 'Accessibility'], ['notify', 'Notifications']]} /><V /></div>
}
