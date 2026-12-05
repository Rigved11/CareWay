// Visitor-traffic simulator. Clearly labelled "Simulated" everywhere it shows up. It runs only while the staff dashboard
// is open, uses the same planner and Verifier as the visitor app, and reacts to the same lift and corridor changes.
// Replace with the live journey feed when the backend is connected: the dashboard reads `store.getState().journeys`.
import { store, TERMINAL } from './backend'
import { findRoutes, verifyRoute, buildSteps } from '../engine/routing'
import { destById, assetByEdge, edgeById } from '../data/hospital'
import S from '../i18n/strings'

const PROFILES = [{ stepFree: true, wheelchair: true }, { stepFree: true, walker: true, rest: true }, { stepFree: true }, { stepFree: true, wheelchair: true }, { stepFree: true, walker: true }]
const PAIRS = [['ent', 'ortho'], ['ent', 'radio'], ['rec', 'pharm'], ['ent', 'pharm'], ['rad', 'ortho'], ['ent', 'ortho'], ['rec', 'ortho']]
const TARGET = 4
const rnd = (a) => a[Math.floor(Math.random() * a.length)]
const hid = () => 'anon-' + Math.random().toString(16).slice(2, 6)
const assetName = (key) => S[key]?.[0] ?? key

let timer = null, unsub = null, lastConditions = null
const pending = new Set()
const later = (fn, ms) => { const h = setTimeout(() => { pending.delete(h); fn() }, ms); pending.add(h) }
const byId = (id) => store.getState().journeys.find((j) => j.id === id)
const publish = (j) => store.publishJourney({ simulated: true, ...j })

function remaining(j) {
  const i = Math.max(0, j.route.nodes.indexOf(j.node))
  return { from: j.node, to: j.route.to, nodes: j.route.nodes.slice(i), edgeIds: j.route.edgeIds.slice(i) }
}
function firstProblem(v) {
  const bad = v.checks.find((c) => !c.ok && c.bad.length)
  const a = bad && bad.bad.map((id) => assetByEdge[id]).find(Boolean)
  return a ? `${assetName(a.nameKey)} ${bad.id === 'ck_fresh' ? 'status out of date' : 'unavailable'}` : 'Route no longer verified'
}
const planFrom = (node, dest, needs) => {
  const { conditions } = store.getState()
  return findRoutes({ from: node, to: destById[dest].node, needs, conditions }).find((r) => verifyRoute(r, needs, conditions).verified)
}

function spawn(o = {}) {
  for (let tries = 0; tries < 10; tries++) {
    const [s, d] = o.pair ?? rnd(((pool) => (pool.length ? pool : PAIRS))(PAIRS.filter(([, x]) => destById[x] && destById[x].enabled !== false)))
    if (!destById[d]) continue
    const needs = o.needs ?? rnd(PROFILES)
    const from = o.node ?? s
    const route = planFrom(from, d, needs)
    if (!route) continue
    const steps = buildSteps(route)
    const idx = o.step ?? Math.floor(Math.random() * Math.max(1, steps.length - 1))
    const node = idx === 0 ? from : steps[idx].fromNode
    publish({ id: o.id ?? hid(), language: o.language ?? rnd(['en', 'mr', 'mr', 'hi', 'en']), needs, start: s, dest: d, route, totalSteps: steps.length, step: idx, node, status: o.status ?? 'on_track', note: o.note ?? '', requestId: o.requestId, replans: 0, wrong: 0, startedAt: Date.now() - idx * 30_000 })
    return true
  }
  return false
}

function finish(j, note) {
  publish({ id: j.id, status: 'arrived', step: j.totalSteps, node: j.route.to, note })
  later(() => store.removeJourney(j.id), 4500)
}

function replan(j, v) {
  publish({ id: j.id, status: 'replanning', note: firstProblem(v) })
  later(() => {
    const cur = byId(j.id); if (!cur || cur.status !== 'replanning') return
    const route = planFrom(cur.node, cur.dest, cur.needs)
    if (route) return publish({ id: cur.id, route, totalSteps: buildSteps(route).length, step: 0, status: 'on_track', replans: cur.replans + 1, note: `Rerouted: ${firstProblem(v)}` })
    publish({ id: cur.id, status: 'stuck', note: 'No verified step-free route' })
    later(() => askForHelp(cur.id), 6500)
  }, 1700)
}

// The simulated visitor agrees to ask for staff help (consent), exactly like the real flow: Help screen, then "I agree".
function askForHelp(id) {
  const j = byId(id); if (!j || j.status !== 'stuck') return
  const route = planFrom(j.node, j.dest, j.needs)
  if (route) return publish({ id, route, totalSteps: buildSteps(route).length, step: 0, status: 'on_track', replans: j.replans + 1, note: 'Route verified again' })
  const rid = `REQ-${Math.random().toString(16).slice(2, 6).toUpperCase()}`
  const now = Date.now()
  store.addRequest({ id: rid, journey: j.id, kind: 'help', urgent: false, reason: 'no_verified_route', status: 'received', location: j.node, destination: j.dest, needs: j.needs, completedSteps: j.step, language: j.language, createdAt: now, updatedAt: now, consent: true, simulated: true, messages: [], timeline: [{ t: now, status: 'received', by: 'visitor', note: 'Request sent with visitor consent (simulated visitor)' }] })
  publish({ id, status: 'assistance', requestId: rid, note: 'Waiting for staff' })
}

function checkJourney(j) {
  if (!['on_track'].includes(j.status)) return
  const v = verifyRoute(remaining(j), j.needs, store.getState().conditions)
  if (!v.verified) replan(j, v)
}

function tick() {
  const { journeys, requests } = store.getState()
  for (const j of journeys) {
    if (!j.simulated) continue
    if (j.requestId && ['assistance', 'stuck'].includes(j.status)) {
      const r = requests.find((x) => x.id === j.requestId)
      if (r && TERMINAL.includes(r.status)) finish(j, r.status === 'resolved' ? 'Helped by staff' : 'Request cancelled')
      continue
    }
    if (j.status !== 'on_track' || Math.random() < 0.35) continue
    const v = verifyRoute(remaining(j), j.needs, store.getState().conditions)
    if (!v.verified) { replan(j, v); continue }
    const steps = buildSteps(j.route)
    if (j.step > 0 && Math.random() < 0.05) { publish({ id: j.id, wrong: j.wrong + 1, note: 'Missed a turn, re-guided' }); continue }
    if (j.step >= steps.length - 1) { finish(j, ''); continue }
    publish({ id: j.id, step: j.step + 1, node: steps[j.step].toNode, note: j.note?.startsWith('Rerouted') ? j.note : '' })
  }
  const moving = store.getState().journeys.filter((j) => j.simulated && ['on_track', 'replanning'].includes(j.status)).length
  if (moving < TARGET && pending.size < 3) later(() => spawn(), 1500 + Math.random() * 2500)
}

export const sim = {
  start() {
    if (timer) return
    // journeys behind the sample requests already in the queue
    for (const r of store.getState().requests) {
      if (r.simulated && !TERMINAL.includes(r.status) && r.journey && !byId(r.journey)) spawn({ id: r.journey, node: r.location, pair: [r.location, r.destination ?? 'ortho'], needs: r.needs, language: r.language, status: 'assistance', requestId: r.id, step: 0 })
    }
    const have = store.getState().journeys.filter((j) => j.simulated && j.status === 'on_track').length
    for (let i = have; i < TARGET; i++) spawn()
    lastConditions = store.getState().conditions
    unsub = store.subscribe(() => {
      const c = store.getState().conditions
      if (c === lastConditions) return
      lastConditions = c
      store.getState().journeys.filter((j) => j.simulated).forEach(checkJourney)
    })
    timer = setInterval(tick, 3500)
  },
  stop() {
    clearInterval(timer); timer = null
    if (unsub) unsub(); unsub = null
    pending.forEach(clearTimeout); pending.clear()
  },
}
export { edgeById }
