// Deterministic routing + verification. The LLM never invents routes: everything shown to a visitor comes from here.
// Swap-in point: the real Route Planner / Verifier agents return the same Route / Verification shapes.
import { NODES, EDGES, nodeById, edgeById, assetByEdge } from '../data/hospital.js'

export const FRESH_MS = 90_000

export function profileFrom(needs = {}) {
  const stepFree = !!(needs.stepFree || needs.wheelchair)
  const minWidth = needs.wheelchair ? 90 : needs.walker ? 80 : 0
  const speed = needs.wheelchair ? 0.9 : needs.walker ? 0.65 : needs.rest ? 0.8 : 1.1
  return { stepFree, wheelchair: !!needs.wheelchair, walker: !!needs.walker, rest: !!needs.rest, minWidth, speed }
}

export const edgeStatus = (edge, conditions) => {
  const a = assetByEdge[edge.id]
  return a && conditions[a.id] ? conditions[a.id].status : 'open'
}
const other = (e, id) => (e.a === id ? e.b : e.a)

function dijkstra(from, to, allowed, profile, banned = new Set()) {
  const dist = { [from]: 0 }, prev = {}, done = new Set()
  while (true) {
    let u = null
    for (const k in dist) if (!done.has(k) && (u === null || dist[k] < dist[u])) u = k
    if (u === null) return null
    if (u === to) break
    done.add(u)
    for (const e of EDGES) {
      if (e.a !== u && e.b !== u) continue
      if (banned.has(e.id) || !allowed(e)) continue
      const v = other(e, u)
      const c = e.length * (1 + 0.15 * e.crowd) + (e.kind === 'lift' ? 20 : 0) + (profile.rest && !e.seating && e.length > 45 ? 12 : 0) + (e.kind === 'stairs' ? 25 : 0)
      if (dist[v] === undefined || dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prev[v] = { u, e } }
    }
  }
  const nodes = [to], edges = []
  let cur = to
  while (cur !== from) { const p = prev[cur]; edges.unshift(p.e); cur = p.u; nodes.unshift(cur) }
  return { nodes, edges, cost: dist[to] }
}

function toRoute(r, from, to, profile) {
  const lifts = r.edges.filter((e) => e.kind === 'lift')
  const length = r.edges.reduce((s, e) => s + e.length, 0)
  const seconds = Math.round(r.edges.reduce((s, e) => s + (e.kind === 'lift' ? 45 : e.length / profile.speed), 0))
  const viaKeys = r.edges.filter((e) => e.kind === 'lift' || e.nameKey === 'a_south').map((e) => e.nameKey)
  return {
    id: r.edges.map((e) => e.id).join('>'), from, to,
    nodes: r.nodes, edgeIds: r.edges.map((e) => e.id),
    distance: Math.round(length), seconds, minutes: Math.max(1, Math.round(seconds / 60)),
    lifts: lifts.length, viaKeys, hasBench: r.edges.some((e) => e.seating),
  }
}

/** Plan up to `max` ranked routes honouring approval, live status and the visitor's mobility profile. */
export function findRoutes({ from, to, needs, conditions, max = 3 }) {
  const profile = profileFrom(needs)
  const allowed = (e) => e.approved && edgeStatus(e, conditions) === 'open' && (!profile.stepFree || e.stepFree) && (!profile.minWidth || e.width >= profile.minWidth)
  if (from === to) return []
  const best = dijkstra(from, to, allowed, profile)
  if (!best) return []
  const out = [toRoute(best, from, to, profile)]
  for (const e of best.edges) {
    if (e.kind === 'corridor' && e.nameKey === 'a_main') continue
    const alt = dijkstra(from, to, allowed, profile, new Set([e.id]))
    if (alt) { const r = toRoute(alt, from, to, profile); if (!out.some((o) => o.id === r.id)) out.push(r) }
  }
  return out.sort((a, b) => a.seconds - b.seconds).slice(0, max)
}

/** Independent check of a route, written separately from the planner (the "Verifier agent"). */
export function verifyRoute(route, needs, conditions, now = Date.now()) {
  
  // Reject malformed routes before accessing their segments.
  const validShape =
    route &&
    typeof route.from === 'string' &&
    typeof route.to === 'string' &&
    Array.isArray(route.nodes) &&
    Array.isArray(route.edgeIds) &&
    route.nodes.length >= 2 &&
    route.edgeIds.length > 0 &&
    route.nodes.length === route.edgeIds.length + 1 &&
    route.nodes.every(id => typeof id === 'string' && nodeById[id]) &&
    route.edgeIds.every(id => typeof id === 'string' && edgeById[id]) &&
    route.nodes[0] === route.from &&
    route.nodes.at(-1) === route.to;

  if (!validShape) {
    return {
      verified: false,
      checks: [
        {
          id: 'ck_continuity',
          ok: false,
          bad: []
        }
      ],
      ages: [],
      minWidth: 90,
      at: now
    };
  }

  const profile = profileFrom(needs)
  const edges = route.edgeIds.map((id) => edgeById[id])
  const fail = (f) => edges.filter(f).map((e) => e.id)
  const chain = edges.every((e, i) => (e.a === route.nodes[i] && e.b === route.nodes[i + 1]) || (e.b === route.nodes[i] && e.a === route.nodes[i + 1]))
  const checks = [
    { id: 'ck_continuity', ok: chain && route.nodes[0] === route.from && route.nodes.at(-1) === route.to && !!nodeById[route.from], bad: [] },
    { id: 'ck_approved', ok: edges.every((e) => e.approved), bad: fail((e) => !e.approved) },
    { id: 'ck_open', ok: edges.every((e) => edgeStatus(e, conditions) === 'open'), bad: fail((e) => edgeStatus(e, conditions) !== 'open') },
    { id: 'ck_step', ok: !profile.stepFree || edges.every((e) => e.stepFree), bad: profile.stepFree ? fail((e) => !e.stepFree) : [] },
    { id: 'ck_width', ok: !profile.minWidth || edges.every((e) => e.width >= profile.minWidth), bad: profile.minWidth ? fail((e) => e.width < profile.minWidth) : [] },
    {
      id: 'ck_fresh',
      ok: edges.every((e) => { const a = assetByEdge[e.id]; return !a || (conditions[a.id] && now - conditions[a.id].lastVerifiedAt <= FRESH_MS) }),
      bad: fail((e) => { const a = assetByEdge[e.id]; return a && !(conditions[a.id] && now - conditions[a.id].lastVerifiedAt <= FRESH_MS) }),
    },
  ]
  const ages = edges.filter((e) => assetByEdge[e.id]).map((e) => ({ assetId: assetByEdge[e.id].id, nameKey: assetByEdge[e.id].nameKey, kind: assetByEdge[e.id].kind, ageSec: Math.max(0, Math.round((now - (conditions[assetByEdge[e.id].id]?.lastVerifiedAt ?? 0)) / 1000)) }))
  return { verified: checks.every((c) => c.ok), checks, ages, minWidth: profile.minWidth || 90, at: now }
}

/** Turn a route into checkpoint-based steps (visitor confirms each one). */
export function buildSteps(route) {
  const edges = route.edgeIds.map((id) => edgeById[id])
  const steps = []
  let cur = null, afterLift = false
  edges.forEach((e, i) => {
    const toNode = route.nodes[i + 1], fromNode = route.nodes[i]
    if (e.kind === 'lift') {
      steps.push({ kind: 'lift', fromNode, toNode, edgeIds: [e.id], meters: e.length, nameKey: e.nameKey, floor: nodeById[toNode].floor, past: [] })
      afterLift = true
      cur = null
      return
    }
    if (!cur) cur = { kind: afterLift ? 'exit' : e.kind === 'stairs' ? 'stairs' : 'walk', fromNode, edgeIds: [], meters: 0, past: [], seating: false, nameKey: e.nameKey }
    afterLift = false
    cur.edgeIds.push(e.id); cur.meters += e.length; cur.seating = cur.seating || e.seating
    const node = nodeById[toNode]
    const nextEdge = edges[i + 1]
    const merge = node.through && nextEdge && nextEdge.kind === 'corridor' && e.kind === 'corridor'
    if (merge) { cur.past.push(toNode); return }
    cur.toNode = toNode
    steps.push(cur)
    cur = null
  })
  return steps.map((s, i) => ({ ...s, id: i }))
}

export const nodeFloor = (id) => nodeById[id].floor
export const allCheckpoints = NODES.map((n) => n.id)
