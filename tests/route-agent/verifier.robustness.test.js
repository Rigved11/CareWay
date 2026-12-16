import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verifyRoute } from '../../src/route-agent/verifier/verifier.js'
import { getGraph } from '../../src/route-agent/map/maps.js'
import { deepFreeze, deepClone } from '../../src/route-agent/util.js'
import { tinyGraph, liveConditions } from './helpers/tinyMap.js'

const NOW = 1_700_000_000_000
const tiny = tinyGraph()
const ROUTE = { from: 'a', to: 'd', nodes: ['a', 'b', 'c', 'd'], edgeIds: ['ab', 'lift', 'cd'] }
const REQ = { from: 'a', to: 'd', needs: { wheelchair: true } }
const base = () => ({ graph: tiny, route: deepClone(ROUTE), request: deepClone(REQ), conditions: liveConditions(tiny, NOW), now: NOW, options: { allowSimulated: true } })

// ---------- never throws; hostile input fails closed ----------

test('robustness: throwing getters and proxies in any argument give "unverifiable", never an exception', () => {
  const boom = () => { throw new Error('boom') }
  const hostile = new Proxy({}, { get: boom, getPrototypeOf: boom, ownKeys: boom, has: boom, getOwnPropertyDescriptor: boom })
  const cases = {
    route: hostile,
    request: hostile,
    conditions: hostile,
    options: hostile,
    graph: hostile,
    routeGetter: { route: { get nodes() { boom() }, from: 'a', to: 'd', edgeIds: [] } },
    requestGetter: { request: { get from() { boom() }, to: 'd', needs: {} } },
    conditionsGetter: { conditions: { get lift() { boom() } } },
    optionsGetter: { options: { get allowSimulated() { boom() } } },
  }
  for (const [name, patch] of Object.entries(cases)) {
    const over = ['route', 'request', 'conditions', 'options', 'graph'].includes(name) ? { [name]: patch } : patch
    let r
    assert.doesNotThrow(() => { r = verifyRoute({ ...base(), ...over }) }, name)
    assert.equal(r.verdict, 'unverifiable', name)
    assert.ok(r.reasons.includes('internal_error'), name)
    assert.equal(Object.isFrozen(r), true)
  }
})

test('robustness: the same inputs always give the same result', () => {
  assert.deepEqual(verifyRoute(base()), verifyRoute(base()))
})

test('robustness: inputs are never modified, and frozen inputs work', () => {
  const live = base()
  const before = JSON.stringify([live.route, live.request, live.conditions, live.options])
  const a = verifyRoute(live)
  assert.equal(JSON.stringify([live.route, live.request, live.conditions, live.options]), before)
  const frozen = base()
  for (const k of ['route', 'request', 'conditions', 'options']) deepFreeze(frozen[k])
  const b = verifyRoute(frozen)
  assert.deepEqual(a, b)
  assert.equal(b.verdict, 'passed')
})

test('robustness: a result cannot be altered by the caller', () => {
  const r = verifyRoute(base())
  assert.throws(() => { r.verdict = 'passed' }, TypeError)
  assert.throws(() => { r.checks.push({}) }, TypeError)
  assert.throws(() => { r.checks[0].ok = false }, TypeError)
  assert.throws(() => { r.reasons.push('x') }, TypeError)
  assert.throws(() => { r.assumptionsUsed.freshnessMs.value = 1 }, TypeError)
})

// ---------- differential test: the Verifier against an independent rule written here ----------
// This oracle shares no code with the Verifier. For every random case, "passed" must agree with it exactly.

const FRESH = 90_000
const SKEW = 5_000
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v))

function oracle({ graph, route, request, conditions, now, allowSimulated }) {
  if (!isObj(route) || !isObj(request) || !isObj(conditions)) return false
  if (typeof now !== 'number' || !Number.isFinite(now)) return false
  if (typeof request.from !== 'string' || !request.from || typeof request.to !== 'string' || !request.to) return false
  const needs = request.needs
  if (!isObj(needs)) return false
  for (const [k, v] of Object.entries(needs)) if (!['stepFree', 'wheelchair', 'walker', 'rest'].includes(k) || typeof v !== 'boolean') return false
  const { nodes, edgeIds } = route
  if (typeof route.from !== 'string' || typeof route.to !== 'string') return false
  if (!Array.isArray(nodes) || !Array.isArray(edgeIds) || nodes.length < 2 || edgeIds.length !== nodes.length - 1) return false
  if (![...nodes, ...edgeIds].every((x) => typeof x === 'string' && x.length > 0)) return false
  if (nodes[0] !== route.from || nodes[nodes.length - 1] !== route.to) return false
  if (request.from !== nodes[0] || request.to !== nodes[nodes.length - 1]) return false
  if (new Set(nodes).size !== nodes.length || new Set(edgeIds).size !== edgeIds.length) return false
  const nodeIds = new Set(graph.nodes.map((n) => n.id))
  if (!nodes.every((n) => nodeIds.has(n))) return false
  const stepFree = needs.stepFree === true || needs.wheelchair === true
  const widths = [needs.wheelchair === true ? 90 : null, needs.walker === true ? 80 : null].filter((w) => w !== null)
  const minWidth = widths.length ? Math.max(...widths) : null
  for (let i = 0; i < edgeIds.length; i++) {
    const e = graph.edges.find((x) => x.id === edgeIds[i])
    if (!e) return false
    const joins = (e.a === nodes[i] && e.b === nodes[i + 1]) || (e.b === nodes[i] && e.a === nodes[i + 1])
    if (!joins) return false
    if (e.approved !== true) return false
    if (e.confirmed !== true && !allowSimulated) return false
    if (stepFree && e.stepFree !== true) return false
    if (minWidth !== null && !(e.width >= minWidth)) return false
    const asset = graph.assets.find((a) => a.edgeId === e.id)
    if (asset) {
      const c = Object.hasOwn(conditions, asset.id) ? conditions[asset.id] : undefined
      if (!isObj(c) || c.status !== 'open') return false
      if (c.edgeId !== undefined && c.edgeId !== e.id) return false
      if (typeof c.lastVerifiedAt !== 'number' || !Number.isFinite(c.lastVerifiedAt)) return false
      const age = now - c.lastVerifiedAt
      if (age < -SKEW || age > FRESH) return false
    }
  }
  return true
}

function prng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const JUNK = [undefined, null, 0, -1, 1.5, NaN, Infinity, '', 'x', 'constructor', '__proto__', [], {}, [[]], { a: 1 }, true, false, Symbol('s'), () => {}, 5n, new Map(), new Date(0), Object.create(null)]
const STATUSES = ['open', 'open', 'open', 'closed', 'out', 'restricted', 'Open', null, '']
const STAMPS = [NOW, NOW, NOW - 1000, NOW - FRESH, NOW - FRESH - 1, NOW + SKEW, NOW + SKEW + 1, NaN, '1', undefined, -5]

test('differential: 6000 random cases on three maps agree exactly with an independent rule', () => {
  const graphs = [tiny, getGraph('dypatil-demo'), getGraph('hospital-mock')]
  const rand = prng(20260214)
  const pick = (list) => list[Math.floor(rand() * list.length)]
  let passed = 0, rejected = 0, unverifiable = 0

  for (let n = 0; n < 6000; n++) {
    const graph = pick(graphs)
    // a random walk, usually self-avoiding
    const start = pick(graph.nodes).id
    const avoid = rand() < 0.6
    const nodes = [start]
    const edgeIds = []
    const steps = 1 + Math.floor(rand() * 7)
    for (let i = 0; i < steps; i++) {
      const here = nodes[nodes.length - 1]
      let options = graph.edgesOf(here)
      if (avoid) options = options.filter((e) => !nodes.includes(graph.otherEnd(e, here)))
      if (!options.length) break
      const e = pick(options)
      edgeIds.push(e.id)
      nodes.push(graph.otherEnd(e, here))
    }
    const route = { from: nodes[0], to: nodes[nodes.length - 1], nodes: [...nodes], edgeIds: [...edgeIds] }
    const request = { from: nodes[0], to: nodes[nodes.length - 1], needs: {} }

    if (rand() < 0.3) { // damage the route
      switch (Math.floor(rand() * 8)) {
        case 0: route.edgeIds.pop(); break
        case 1: if (route.edgeIds.length > 1) [route.edgeIds[0], route.edgeIds[route.edgeIds.length - 1]] = [route.edgeIds[route.edgeIds.length - 1], route.edgeIds[0]]; break
        case 2: route.edgeIds[Math.floor(rand() * route.edgeIds.length)] = 'zzz'; break
        case 3: route.nodes[Math.floor(rand() * route.nodes.length)] = 'zzz'; break
        case 4: route.edgeIds.push(route.edgeIds[0]); route.nodes.push(route.nodes[0]); break
        case 5: route.edgeIds.reverse(); break
        case 6: route.from = 'zzz'; break
        default: route.nodes = route.nodes.slice(1)
      }
    }
    if (rand() < 0.15) request.to = pick(graph.nodes).id
    for (const k of ['stepFree', 'wheelchair', 'walker', 'rest']) if (rand() < 0.3) request.needs[k] = true
    if (rand() < 0.04) request.needs = pick(JUNK)

    let conditions = liveConditions(graph, NOW)
    for (const a of graph.assets) {
      if (rand() < 0.2) conditions[a.id] = { ...conditions[a.id], status: pick(STATUSES), lastVerifiedAt: pick(STAMPS) }
      else if (rand() < 0.03) conditions[a.id] = pick(JUNK)
    }
    if (rand() < 0.03) conditions = pick(JUNK)
    const now = rand() < 0.03 ? pick(JUNK) : NOW
    const allowSimulated = rand() < 0.5

    const args = { graph, route, request, conditions, now, options: { allowSimulated } }
    let result
    assert.doesNotThrow(() => { result = verifyRoute(args) }, `case ${n}`)
    assert.ok(['passed', 'rejected', 'unverifiable'].includes(result.verdict))
    assert.equal(Object.isFrozen(result), true)
    const expected = oracle({ graph, route, request, conditions, now, allowSimulated })
    assert.equal(result.verdict === 'passed', expected, `case ${n}: verifier says ${result.verdict} (${result.reasons}), oracle says ${expected}`)
    if (result.verdict === 'passed') passed++
    else if (result.verdict === 'rejected') rejected++
    else unverifiable++
  }
  // the generator must exercise every outcome, or the test proves nothing
  assert.ok(passed > 300, `only ${passed} passes`)
  assert.ok(rejected > 1500, `only ${rejected} rejections`)
  assert.ok(unverifiable > 20, `only ${unverifiable} unverifiable`)
})
