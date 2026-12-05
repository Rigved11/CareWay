import { useMemo, useState } from 'react'
import { Footprints, CircleCheck, ShieldCheck, Timer, Headset, Siren, Smile, Activity, Globe2, BarChart3, MessageSquareHeart, Route as RouteIcon, MapPinned } from 'lucide-react'
import { Chip } from '../../../components/ui'
import { Panel, Segmented, StatusChip, JOURNEY_STATUS, Empty, destName, en } from '../../staff/shared'
import { LANG_NAME, REASONS } from '../../../data/staff'
import { summarize, METRICS, TAG_KEYS, DEST_KEYS } from '../analytics'
import { LineChart, Bars, Donut, Columns, Sparkline, CAT, TEAL, BLUE, AMBER, ALERT } from '../charts'
import { Kpi, useAdmin } from '../shared'

const fmtDay = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const CAUSES = { lift: 'Lift unavailable', corridor: 'Corridor closed', stale: 'Status out of date', turn: 'Missed turn' }

export default function Executive() {
  const { state, go } = useAdmin()
  const [range, setRange] = useState('14')
  const [metric, setMetric] = useState('journeys')
  const sum = useMemo(() => summarize(state, +range), [state, range])
  const T = sum.totals, M = METRICS[metric]
  const series = sum.days.map((d) => ({ label: fmtDay(d.date), value: M.val(d), today: d.today }))
  const spark = (k) => sum.days.map((d) => METRICS[k].val(d))
  const live = state.journeys.filter((j) => j.status !== 'arrived')
  const byStatus = Object.entries(JOURNEY_STATUS).map(([k]) => [k, live.filter((j) => j.status === k).length]).filter(([, n]) => n)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Date range" value={range} onChange={setRange} options={[['7', 'Last 7 days'], ['14', 'Last 14 days']]} />
        <Chip tone="neutral" className="!text-[12px]">Previous days: simulated sample history</Chip>
        <Chip tone="teal" className="!text-[12px]">Today: live from this session</Chip>
        {sum.keep < +range && <Chip tone="amber" className="!text-[12px]">Retention limits history to {sum.keep} days</Chip>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Footprints} label="Total patient journeys" value={T.journeys.toLocaleString()} sub={`${T.active} active now`} extra={<Sparkline values={spark('journeys')} />} />
        <Kpi icon={CircleCheck} label="Completed journeys" value={T.completed.toLocaleString()} sub={`${T.completionPct.toFixed(1)}% completion`} extra={<Sparkline values={spark('completion')} color={BLUE} />} />
        <Kpi icon={ShieldCheck} label="Verified-route success" value={`${T.verifiedPct.toFixed(1)}%`} sub="Plans that ended in a verified route" extra={<Sparkline values={spark('verified')} />} />
        <Kpi icon={Timer} label="Average journey duration" value={`${T.avgMin.toFixed(1)} min`} sub="Estimated walking time" extra={<Sparkline values={spark('duration')} color={AMBER} />} />
        <Kpi icon={Headset} tone="amber" label="Assistance requests" value={T.help.toLocaleString()} sub={`${T.journeys ? ((T.help / T.journeys) * 100).toFixed(1) : 0}% of journeys`} extra={<Sparkline values={spark('help')} color={AMBER} />} />
        <Kpi icon={Siren} tone="alert" label="Emergency alerts" value={T.emergencies} sub="All handed over to staff" />
        <Kpi icon={Activity} label="Reroutes" value={T.reroutes.toLocaleString()} sub={`${T.journeys ? ((T.reroutes / T.journeys) * 100).toFixed(1) : 0}% of journeys re-planned`} extra={<Sparkline values={spark('reroutes')} />} />
        <Kpi icon={Smile} label="Visitor confidence" value={`${T.confidence.toFixed(2)} / 5`} sub={`${T.responses.toLocaleString()} feedback responses`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Panel title="Trend" icon={BarChart3} action={<Segmented label="Metric" value={metric} onChange={setMetric} options={Object.entries(METRICS).map(([k, m]) => [k, m.label])} />}>
          <LineChart data={series} fmt={M.fmt} title={M.label} zeroBase={metric === 'journeys' || metric === 'help' || metric === 'reroutes'} />
          <p className="mt-2 text-[12px] font-medium text-muted">Hollow marker = today, computed live from this session (a partial day). Other days are simulated sample data.</p>
        </Panel>
        <Panel title="Language usage" icon={Globe2}>
          <Donut label="Journeys by language" items={['en', 'hi', 'mr'].map((k, i) => ({ label: LANG_NAME[k], value: sum.lang[k] || 0, color: CAT[i] }))} />
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Assistance & emergency" icon={Headset} action={<button onClick={() => go('staff')} className="text-[13px] font-bold text-teal-700">Details</button>}>
          <Bars items={Object.entries(REASONS).filter(([k]) => k !== 'emergency').map(([k, l]) => ({ label: l, value: sum.helpReasons[k] || 0 })).concat([{ label: 'Emergency alerts', value: T.emergencies, color: ALERT }])} />
          <p className="mt-3 text-[12px] font-medium text-muted">Help requests need visitor consent. Emergencies are sent straight to staff and are never answered by the AI.</p>
        </Panel>
        <Panel title="Most requested destinations" icon={MapPinned} action={<button onClick={() => go('directory')} className="text-[13px] font-bold text-teal-700">Directory</button>}>
          <Bars items={DEST_KEYS.map((k) => ({ label: destName(k), value: sum.dest[k] || 0 })).sort((a, b) => b.value - a.value)} color={BLUE} />
        </Panel>
        <Panel title="Why routes changed" icon={RouteIcon}>
          <Bars items={Object.entries(CAUSES).map(([k, l]) => ({ label: l, value: sum.rerouteCauses[k] || 0 })).sort((a, b) => b.value - a.value)} color={AMBER} />
          <p className="mt-3 text-[12px] font-medium text-muted">Cause breakdown covers the simulated history only. Live reroutes are counted in the totals above.</p>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr_1fr]">
        <Panel title="Visitor confidence" icon={MessageSquareHeart}>
          <div className="mb-3 flex items-baseline gap-2"><span className="text-[30px] font-extrabold text-navy-800">{T.confidence.toFixed(2)}</span><span className="text-[13px] font-semibold text-muted">average of {T.responses.toLocaleString()} responses (1 = not at all, 5 = very confident)</span></div>
          <Columns values={sum.ratings} labels={['1', '2', '3', '4', '5']} />
        </Panel>
        <Panel title="What stood out" icon={Smile}>
          <Bars items={TAG_KEYS.map((k) => ({ label: en(k), value: sum.tags[k] || 0, color: k === 'tg_lift' || k === 'tg_far' ? AMBER : TEAL }))} />
        </Panel>
        <Panel title="Active journeys right now" icon={Activity} action={<button onClick={() => go('operations')} className="text-[13px] font-bold text-teal-700">Monitor</button>}>
          {live.length === 0 ? <Empty icon={Footprints}>No active journeys.</Empty> : <ul className="flex flex-col gap-2.5">{byStatus.map(([k, n]) => <li key={k} className="flex items-center gap-2.5 text-[14px] font-semibold text-navy-800"><StatusChip status={k} map={JOURNEY_STATUS} /><span className="ml-auto text-[18px] font-extrabold tabular-nums">{n}</span></li>)}</ul>}
          <p className="mt-3 text-[12px] font-medium text-muted">{live.filter((j) => j.simulated).length} simulated, {live.filter((j) => !j.simulated).length} from the visitor app in this browser.</p>
        </Panel>
      </div>
    </div>
  )
}
