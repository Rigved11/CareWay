// SIMULATED sample history for the Administration dashboard: 13 previous days of anonymous, aggregated journey statistics.
// Generated deterministically (fixed seed) so charts are stable. "Today" is never seeded: it is computed live from the store.
// Replace with the analytics service when the backend exists: the dashboard only needs this shape per day.
const DAY = 86_400_000
const rng = (seed) => { let s = seed; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296 }
const split = (total, weights, r) => {
  const w = weights.map((x) => x * (0.88 + r() * 0.24)); const sum = w.reduce((a, b) => a + b, 0)
  const parts = w.map((x) => Math.round((x / sum) * total)); parts[0] += total - parts.reduce((a, b) => a + b, 0); return parts
}
export const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }

export function seedHistory(days = 13) {
  const r = rng(20261122), today = startOfDay(Date.now()), out = []
  for (let k = days; k >= 1; k--) {
    const date = today - k * DAY, dow = new Date(date).getDay(), f = dow === 0 || dow === 6 ? 0.7 : 1
    const journeys = Math.round((150 + r() * 48) * f)
    const completed = Math.round(journeys * (0.89 + r() * 0.05))
    const plans = Math.round(journeys * 1.18), plansVerified = Math.round(plans * (0.945 + r() * 0.03))
    const [en, hi, mr] = split(journeys, [46, 31, 23], r)
    const [d1, d2, d3, d4, d5] = split(journeys, [32, 24, 20, 20, 4], r)
    const responses = Math.round(journeys * 0.55)
    const [r1, r2, r3, r4, r5] = split(responses, [2, 4, 12, 32, 50], r)
    const help = Math.round(journeys * (0.075 + r() * 0.03))
    const [hAsked, hNoRoute, hMissed] = split(help, [52, 27, 21], r)
    const reroutes = Math.round(journeys * (0.1 + r() * 0.05))
    const [rcLift, rcCorr, rcStale, rcTurn] = split(reroutes, [46, 24, 14, 16], r)
    const [t1, t2, t3, t4, t5] = [0.62, 0.55, 0.16, 0.12, 0.2].map((x) => Math.round(responses * x * (0.9 + r() * 0.2)))
    out.push({
      date, simulated: true, journeys, completed, plans, plansVerified, avgMin: +(6.4 + r() * 2.2).toFixed(1),
      help, emergencies: Math.round(r() * 3 + (r() > 0.7 ? 1 : 0)), reroutes,
      lang: { en, hi, mr }, dest: { ortho: d1, radio: d2, pharm: d3, rec: d4, cas: d5 },
      ratings: [r1, r2, r3, r4, r5], tags: { tg_clear: t1, tg_conf: t2, tg_lift: t3, tg_far: t4, tg_staff: t5 },
      helpReasons: { asked: hAsked, no_verified_route: hNoRoute, missed_turns: hMissed },
      rerouteCauses: { lift: rcLift, corridor: rcCorr, stale: rcStale, turn: rcTurn },
    })
  }
  return out
}

export function seedAudit() {
  const now = Date.now(), m = 60_000, h = 60 * m
  const e = (ago, actor, action, detail, cat) => ({ t: now - ago, actor, action, detail, cat, simulated: true })
  return [
    e(3 * h, 'Administrator', 'Directory updated', 'Pharmacy: accessibility note edited', 'directory'),
    e(5 * h, 'Floor 1 Nurse Station', 'Lift status confirmed', 'Lift 2 confirmed on site', 'lift'),
    e(9 * h, 'Administrator', 'Settings changed', 'Notification wait warning set to 5 min', 'config'),
    e(26 * h, 'Patient Support Desk', 'Request resolved', 'REQ-4A10 resolved: escorted to destination', 'request'),
    e(28 * h, 'Security Desk', 'Emergency resolved', 'EMG-52D7 handed to clinical team', 'emergency'),
    e(30 * h, 'Administrator', 'Data retention reviewed', 'Journey records kept 14 days', 'privacy'),
    e(51 * h, 'Simulated feed', 'Lift status changed', 'Lift 1 set to out of service, then restored', 'lift'),
    e(70 * h, 'Administrator', 'Role permissions reviewed', 'No changes', 'privacy'),
  ]
}
