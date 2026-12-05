// Patient journey state machine. UI screens are dumb; every decision goes through agents.* (mock now, real backend later).
import { useCallback, useEffect, useRef, useState } from 'react'
import { agents, store } from '../../services/backend'
import { buildSteps, profileFrom } from '../../engine/routing'
import { edgeById, nodeById, assetByEdge, destById, CASUALTY_NODE } from '../../data/hospital'
import { useStore } from '../../hooks/useStore'

const newAnon = () => 'anon-' + Math.random().toString(16).slice(2, 6)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
export const DEFAULT_NEEDS = { stepFree: true, wheelchair: false, walker: false, rest: false }
const initial = {
  screen: 'welcome', sel: { start: 'ent', dest: null, needs: DEFAULT_NEEDS }, intent: null,
  plan: { status: 'idle', phase: 0, routes: [], verifs: {}, selected: null },
  journey: null, replan: null, noRouteFrom: null, help: null, emergency: null, feedback: { rating: 0, tags: [], done: false, busy: false }, toast: null, helpFrom: 'navigate',
}

const secondsOf = (edgeIds, needs) => { const p = profileFrom(needs); return edgeIds.reduce((s, id) => { const e = edgeById[id]; return s + (e.kind === 'lift' ? 45 : e.length / p.speed) }, 0) }
export const remaining = (j) => { const i = j.route.nodes.indexOf(j.node); return { from: j.node, to: j.route.to, nodes: j.route.nodes.slice(i), edgeIds: j.route.edgeIds.slice(i) } }
const assetsOf = (verif) => { const bad = verif.checks.filter((c) => !c.ok).flatMap((c) => c.bad); const a = bad.map((id) => assetByEdge[id]).find(Boolean); return a?.nameKey ?? null }

export function useJourneyFlow(lang) {
  const [s, setS] = useState(initial)
  const sRef = useRef(s); sRef.current = s
  const langRef = useRef(lang); langRef.current = lang
  const token = useRef(0)
  const sid = useRef(newAnon())
  const { conditions, requests } = useStore()
  const patch = useCallback((p) => setS((x) => ({ ...x, ...(typeof p === 'function' ? p(x) : p) })), [])
  const toast = useCallback((msg) => { patch({ toast: msg }); setTimeout(() => patch((x) => (x.toast === msg ? { toast: null } : {})), 2600) }, [patch])
  const needs = s.sel.needs
  const here = () => sRef.current.journey?.node ?? sRef.current.sel.start


  // Publish anonymous journey state for the Staff dashboard (no names, no medical data). Replace with the backend feed later.
  useEffect(() => {
    const j = s.journey
    if (!j) return
    const sc = s.screen
    const status = sc === 'emergency' ? 'emergency' : sc === 'help' || sc === 'helpSent' ? 'assistance' : sc === 'noRoute' ? 'stuck' : sc === 'replanning' ? 'replanning' : sc === 'arrived' ? 'arrived' : 'on_track'
    if (['welcome', 'setup', 'planning', 'route'].includes(sc)) return
    const reqId = s.emergency?.reqId || s.help?.reqId
    store.publishJourney({ id: j.id, language: langRef.current, needs: s.sel.needs, start: s.sel.start, dest: s.sel.dest, route: j.route, totalSteps: j.steps.length, step: j.stepIndex, node: j.node, status, replans: j.replans, wrong: j.wrong, startedAt: j.startedAt, requestId: sc === 'emergency' || sc === 'helpSent' || sc === 'help' ? reqId : undefined, simulated: false, note: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.journey, s.screen, s.help, s.emergency?.reqId])
  useEffect(() => () => store.removeJourney(sid.current), [])

  /* ---------- setup ---------- */
  const go = (screen) => patch({ screen })
  const setStart = (start) => patch((x) => ({ sel: { ...x.sel, start } }))
  const setDest = (dest) => patch((x) => ({ sel: { ...x.sel, dest }, intent: null }))
  const toggleNeed = (k) => patch((x) => {
    const n = { ...x.sel.needs, [k]: !x.sel.needs[k] }
    if (k === 'wheelchair' && n.wheelchair) n.stepFree = true
    if (k === 'stepFree' && x.sel.needs.wheelchair) n.stepFree = true
    return { sel: { ...x.sel, needs: n } }
  })
  const parseText = async (text) => {
    if (!text.trim()) return
    patch({ intent: { busy: true } })
    const r = await agents.intent.parse({ text, lang: langRef.current })
    patch((x) => {
      const n = { ...x.sel.needs }
      Object.keys(r.needs).forEach((k) => (n[k] = true))
      if (n.wheelchair) n.stepFree = true
      return { sel: { ...x.sel, dest: r.destination ?? x.sel.dest, needs: n }, intent: { busy: false, found: !!r.destination, dest: r.destination, urgent: r.urgent } }
    })
  }

  /* ---------- planning ---------- */
  const planAndVerify = async (from, to, nd) => {
    const routes = await agents.planner.plan({ from, to, needs: nd })
    const verifs = {}
    await Promise.all(routes.map(async (r) => { verifs[r.id] = await agents.verifier.verify({ route: r, needs: nd }) }))
    return { routes, verifs }
  }
  const startPlanning = async () => {
    const run = ++token.current
    const { sel } = sRef.current
    const to = destById[sel.dest].node
    patch({ screen: 'planning', plan: { status: 'planning', phase: 0, routes: [], verifs: {}, selected: null } })
    setTimeout(() => run === token.current && patch((x) => ({ plan: { ...x.plan, phase: 1 } })), 550)
    const { routes, verifs } = await planAndVerify(sel.start, to, sel.needs)
    if (run !== token.current) return
    patch((x) => ({ plan: { ...x.plan, phase: 2 } }))
    await wait(500)
    if (run !== token.current) return
    const good = routes.find((r) => verifs[r.id].verified)
    store.recordPlan(!!good)
    if (!good) return patch({ screen: 'noRoute', noRouteFrom: 'plan', plan: { status: 'none', phase: 3, routes, verifs, selected: null } })
    patch({ screen: 'route', plan: { status: 'done', phase: 3, routes, verifs, selected: good.id } })
  }
  const selectRoute = (id) => patch((x) => ({ plan: { ...x.plan, selected: id } }))

  // Route preview screen: keep verification live; re-plan silently if the situation changes.
  const refreshPlan = async () => {
    const run = ++token.current
    const { sel } = sRef.current
    patch((x) => ({ plan: { ...x.plan, status: 'planning' } }))
    const { routes, verifs } = await planAndVerify(sel.start, destById[sel.dest].node, sel.needs)
    if (run !== token.current) return
    const good = routes.find((r) => verifs[r.id].verified)
    store.recordPlan(!!good)
    if (!good) return patch({ screen: 'noRoute', noRouteFrom: 'plan', plan: { status: 'none', phase: 3, routes, verifs, selected: null } })
    patch({ plan: { status: 'done', phase: 3, routes, verifs, selected: good.id }, banner: 'routeChanged' })
    toast('routeChanged')
  }

  const startJourney = () => {
    const st = sRef.current
    const route = st.plan.routes.find((r) => r.id === st.plan.selected)
    const v = route && agents.verifier.verifyNow({ route, needs: st.sel.needs })
    if (!v || !v.verified) { patch((x) => ({ plan: { ...x.plan, verifs: { ...x.plan.verifs, [route?.id]: v } } })); return refreshPlan() }
    patch({ screen: 'navigate', journey: { id: sid.current, route, steps: buildSteps(route), stepIndex: 0, node: route.from, sim: 0, replans: 0, wrong: 0, startedAt: Date.now() } })
  }

  /* ---------- navigation + replanning ---------- */
  const startReplan = async (reason, assetKey = null) => {
    const run = ++token.current
    const st = sRef.current
    const j = st.journey
    const from = j.node, to = j.route.to, nd = st.sel.needs
    patch({ screen: 'replanning', replan: { phase: 0, reason, assetKey, found: 0, next: null, prevMinutes: Math.max(1, Math.round(secondsOf(remaining(j).edgeIds, nd) / 60)) } })
    await wait(800); if (run !== token.current) return
    patch((x) => ({ replan: { ...x.replan, phase: 1 } }))
    const routes = await agents.planner.plan({ from, to, needs: nd })
    if (run !== token.current) return
    patch((x) => ({ replan: { ...x.replan, phase: 2, found: routes.length } }))
    await wait(500); if (run !== token.current) return
    const verifs = {}
    await Promise.all(routes.map(async (r) => { verifs[r.id] = await agents.verifier.verify({ route: r, needs: nd }) }))
    if (run !== token.current) return
    const good = routes.find((r) => verifs[r.id].verified)
    store.recordPlan(!!good)
    if (!good) return patch((x) => ({ screen: 'noRoute', noRouteFrom: 'replan', replan: { ...x.replan, phase: 4, next: null } }))
    patch((x) => ({ screen: 'replanned', replan: { ...x.replan, phase: 4, next: { route: good, verif: verifs[good.id] } } }))
  }
  const acceptReplan = () => patch((x) => {
    const r = x.replan.next.route
    return { screen: 'navigate', journey: { ...x.journey, route: r, steps: buildSteps(r), stepIndex: 0, replans: x.journey.replans + 1 } }
  })
  const checkAhead = (j) => {
    const v = agents.verifier.verifyNow({ route: remaining(j), needs: sRef.current.sel.needs })
    if (v.verified) return true
    startReplan(v.checks.find((c) => c.id === 'ck_open' && !c.ok) ? 'blocked' : 'stale', assetsOf(v))
    return false
  }
  const completeStep = () => {
    const j = sRef.current.journey
    if (!checkAhead(j)) return
    const step = j.steps[j.stepIndex]
    const sim = j.sim + (step.kind === 'lift' ? 45 : step.meters / profileFrom(sRef.current.sel.needs).speed)
    if (j.stepIndex >= j.steps.length - 1) return patch({ journey: { ...j, node: step.toNode, stepIndex: j.steps.length, sim }, screen: 'arrived' })
    const nj = { ...j, node: step.toNode, stepIndex: j.stepIndex + 1, sim }
    patch({ journey: nj })
    checkAhead(nj)
  }
  const reportDeviation = (nodeId) => {
    const j = sRef.current.journey
    if (nodeId === j.route.to) return patch({ journey: { ...j, node: nodeId, stepIndex: j.steps.length }, screen: 'arrived' })
    patch({ journey: { ...j, node: nodeId, wrong: j.wrong + 1 } })
    startReplan('deviation')
  }
  const recheck = () => (sRef.current.journey ? startReplan('deviation') : startPlanning())

  // Live monitor: any change to lifts/corridors is applied to the active route immediately.
  useEffect(() => {
    const st = sRef.current
    if (st.screen === 'navigate' && st.journey && st.journey.stepIndex < st.journey.steps.length) checkAhead(st.journey)
    else if (st.screen === 'route' && st.plan.status === 'done') {
      const route = st.plan.routes.find((r) => r.id === st.plan.selected)
      if (!route) return
      const v = agents.verifier.verifyNow({ route, needs: st.sel.needs })
      if (v.verified) patch((x) => ({ plan: { ...x.plan, verifs: { ...x.plan.verifs, [route.id]: v } } }))
      else refreshPlan()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conditions])

  /* ---------- help + emergency ---------- */
  const openHelp = (from) => patch({ screen: 'help', helpFrom: from ?? sRef.current.screen })
  const sendHelp = async () => {
    const st = sRef.current
    const req = await agents.assistance.requestHelp({ journey: sid.current, location: here(), destination: st.sel.dest, needs: st.sel.needs, completedSteps: st.journey ? st.journey.stepIndex : 0, language: langRef.current, reason: st.screen === 'noRoute' || st.helpFrom === 'noRoute' ? 'no_verified_route' : 'asked' })
    patch({ screen: 'helpSent', help: { reqId: req.id } })
  }
  const cancelHelp = () => {
    const id = sRef.current.help?.reqId; if (id) agents.assistance.cancel(id)
    toast('helpCancelled'); backToJourney()
  }
  const backToJourney = () => {
    const j = sRef.current.journey
    if (j && j.stepIndex < j.steps.length) { if (checkAhead(j)) patch({ screen: 'navigate' }) } else patch({ screen: sRef.current.plan.status === 'done' ? 'route' : 'setup' })
  }
  const triggerEmergency = async () => {
    ++token.current
    try { window.speechSynthesis?.cancel() } catch {}
    const st = sRef.current, node = here()
    patch({ screen: 'emergency', emergency: { reqId: null, route: null, steps: [], node, cancelled: false } })
    const req = await agents.assistance.emergency({ journey: sid.current, location: node, destination: st.sel.dest, needs: st.sel.needs, completedSteps: st.journey ? st.journey.stepIndex : 0, language: langRef.current })
    patch((x) => ({ emergency: { ...x.emergency, reqId: req.id } }))
    if (node !== CASUALTY_NODE) {
      const { routes, verifs } = await planAndVerify(node, CASUALTY_NODE, st.sel.needs)
      const good = routes.find((r) => verifs[r.id].verified)
      patch((x) => ({ emergency: { ...x.emergency, route: good ?? null, steps: good ? buildSteps(good) : [], checked: true } }))
    } else patch((x) => ({ emergency: { ...x.emergency, checked: true, atCasualty: true } }))
  }
  const cancelEmergency = () => { const id = sRef.current.emergency?.reqId; if (id) agents.assistance.cancel(id); patch((x) => ({ emergency: { ...x.emergency, cancelled: true } })) }
  const leaveEmergency = () => { patch({ emergency: null }); backToJourney() }

  /* ---------- arrival ---------- */
  const setRating = (rating) => patch((x) => ({ feedback: { ...x.feedback, rating } }))
  const toggleTag = (tag) => patch((x) => ({ feedback: { ...x.feedback, tags: x.feedback.tags.includes(tag) ? x.feedback.tags.filter((t) => t !== tag) : [...x.feedback.tags, tag] } }))
  const submitFeedback = async () => {
    const st = sRef.current, j = st.journey
    patch((x) => ({ feedback: { ...x.feedback, busy: true } }))
    await agents.feedback.submit({ journey: sid.current, language: langRef.current, rating: st.feedback.rating, tags: st.feedback.tags, minutes: Math.round(j.sim / 60), replans: j.replans, wrong: j.wrong, dest: st.sel.dest })
    patch((x) => ({ feedback: { ...x.feedback, busy: false, done: true } }))
  }
  const newJourney = () => { token.current++; store.removeJourney(sid.current); sid.current = newAnon(); patch({ ...initial, screen: 'setup', sel: { ...initial.sel, needs: { ...DEFAULT_NEEDS } } }) }
  const reset = () => { token.current++; store.removeJourney(sid.current); sid.current = newAnon(); setS({ ...initial }) }

  return {
    s, conditions, requests, needs,
    act: { go, setStart, setDest, toggleNeed, parseText, startPlanning, selectRoute, startJourney, completeStep, reportDeviation, acceptReplan, recheck, openHelp, sendHelp, cancelHelp, backToJourney, triggerEmergency, cancelEmergency, leaveEmergency, setRating, toggleTag, submitFeedback, newJourney, reset, toast, startReplan },
    store,
  }
}
