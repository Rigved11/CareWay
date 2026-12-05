// Pure analytics over the shared store. Previous days come from the SIMULATED sample history (services/analyticsSeed.js);
// "Today" is computed live from the store: finished journeys, active journeys, requests, plans and feedback of this session.
// With a real backend, replace `state.history` with the analytics API and keep these functions.
import { startOfDay } from '../../services/analyticsSeed'
import { TERMINAL } from '../../services/backend'

const DAY = 86_400_000
const sumObj = (list, key, keys) => Object.fromEntries(keys.map((k) => [k, list.reduce((s, d) => s + (d[key][k] || 0), 0)]))
export const TAG_KEYS = ['tg_clear', 'tg_conf', 'tg_lift', 'tg_far', 'tg_staff']
export const DEST_KEYS = ['ortho', 'radio', 'pharm', 'rec', 'cas']

export function liveToday(state) {
  const { journeyLog, journeys, requests, feedback, plans } = state
  const active = journeys.filter((j) => j.status !== 'arrived')
  const all = [...journeyLog, ...active.map((j) => ({ ...j, minutes: j.route?.minutes ?? 0 }))]
  const lang = { en: 0, hi: 0, mr: 0 }, dest = {}
  all.forEach((j) => { lang[j.language] = (lang[j.language] || 0) + 1; if (j.dest) dest[j.dest] = (dest[j.dest] || 0) + 1 })
  const done = journeyLog.filter((j) => j.outcome === 'arrived')
  const ratings = [0, 0, 0, 0, 0], tags = {}
  feedback.forEach((f) => { if (f.rating) ratings[f.rating - 1]++; (f.tags || []).forEach((t) => (tags[t] = (tags[t] || 0) + 1)) })
  const helpReasons = {}
  requests.filter((r) => r.kind === 'help').forEach((r) => (helpReasons[r.reason] = (helpReasons[r.reason] || 0) + 1))
  return {
    date: startOfDay(Date.now()), today: true, journeys: all.length, completed: done.length, plans: plans.total, plansVerified: plans.verified,
    avgMin: done.length ? +(done.reduce((s, j) => s + j.minutes, 0) / done.length).toFixed(1) : 0,
    help: requests.filter((r) => r.kind === 'help').length, emergencies: requests.filter((r) => r.kind === 'emergency').length,
    reroutes: all.reduce((s, j) => s + (j.replans || 0), 0), lang, dest, ratings, tags, helpReasons, rerouteCauses: {},
  }
}

export function summarize(state, range = 14) {
  const today = startOfDay(Date.now()), keep = Math.min(range, state.config.retention.journeys)
  const hist = state.history.filter((d) => d.date >= today - (keep - 1) * DAY)
  const days = [...hist, liveToday(state)]
  const n = (k) => days.reduce((s, d) => s + (d[k] || 0), 0)
  const ratings = [0, 1, 2, 3, 4].map((i) => days.reduce((s, d) => s + (d.ratings[i] || 0), 0))
  const responses = ratings.reduce((a, b) => a + b, 0)
  const done = n('completed')
  const active = state.journeys.filter((j) => j.status !== 'arrived').length
  return {
    days, keep,
    totals: {
      journeys: n('journeys'), active, completed: done, completionPct: n('journeys') ? (done / n('journeys')) * 100 : 0,
      verifiedPct: n('plans') ? (n('plansVerified') / n('plans')) * 100 : 0,
      avgMin: done ? days.reduce((s, d) => s + d.avgMin * d.completed, 0) / done : 0,
      help: n('help'), emergencies: n('emergencies'), reroutes: n('reroutes'),
      confidence: responses ? ratings.reduce((s, c, i) => s + c * (i + 1), 0) / responses : 0, responses,
    },
    lang: sumObj(days, 'lang', ['en', 'hi', 'mr']), dest: sumObj(days, 'dest', DEST_KEYS), ratings,
    tags: sumObj(days, 'tags', TAG_KEYS),
    helpReasons: sumObj(days, 'helpReasons', ['asked', 'no_verified_route', 'missed_turns', 'emergency']),
    rerouteCauses: sumObj(state.history.filter((d) => d.date >= today - (keep - 1) * DAY), 'rerouteCauses', ['lift', 'corridor', 'stale', 'turn']),
  }
}

// per-day value for the main trend chart
export const METRICS = {
  journeys: { label: 'Journeys', fmt: (v) => Math.round(v).toLocaleString(), val: (d) => d.journeys },
  completion: { label: 'Completion %', fmt: (v) => v.toFixed(1) + '%', val: (d) => (d.journeys ? (d.completed / d.journeys) * 100 : null) },
  verified: { label: 'Verified-route %', fmt: (v) => v.toFixed(1) + '%', val: (d) => (d.plans ? (d.plansVerified / d.plans) * 100 : null) },
  duration: { label: 'Avg duration (min)', fmt: (v) => v.toFixed(1) + ' min', val: (d) => (d.avgMin || null) },
  help: { label: 'Assistance requests', fmt: (v) => Math.round(v).toString(), val: (d) => d.help },
  reroutes: { label: 'Reroutes', fmt: (v) => Math.round(v).toString(), val: (d) => d.reroutes },
}

export const isOpenReq = (r) => !TERMINAL.includes(r.status)
export const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0)
