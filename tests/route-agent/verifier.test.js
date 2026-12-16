import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verifyRoute, CHECK_IDS, VERDICT } from '../../src/route-agent/verifier/verifier.js'
import { createGraph } from '../../src/route-agent/map/graph.js'
import { createPolicy, DISCLAIMER_SIMULATED } from '../../src/route-agent/policy.js'
import { tinyRaw, tinyGraph, confirmedRaw, loopyRaw, liveConditions } from './helpers/tinyMap.js'

const NOW = 1_700_000_000_000
const graph = tinyGraph()
const ROUTE = { from: 'a', to: 'd', nodes: ['a', 'b', 'c', 'd'], edgeIds: ['ab', 'lift', 'cd'] }
const request = (needs = {}, from = 'a', to = 'd') => ({ from, to, needs })
const live = (g = graph, overrides = {}) => liveConditions(g, NOW, overrides)

const call = (over = {}) => verifyRoute({
  graph, route: ROUTE, request: request(), conditions: live(), now: NOW, options: { allowSimulated: true }, ...over,
})
const check = (r, id) => r.checks.find((c) => c.id === id)
const failed = (r) => r.checks.filter((c) => c.status === 'failed').map((c) => c.id)

// ---------- the happy path and what a result looks like ----------

test('verifier: check ids and verdict names are fixed, with the six legacy ids first and in order', () => {
  assert.deepEqual([...CHECK_IDS], [
    'ck_continuity', 'ck_approved', 'ck_open', 'ck_step', 'ck_width', 'ck_fresh',
    'ck_shape', 'ck_known', 'ck_endpoints', 'ck_simple', 'ck_confirmed', 'ck_claims',
  ])
  assert.deepEqual({ ...VERDICT }, { PASSED: 'passed', REJECTED: 'rejected', UNVERIFIABLE: 'unverifiable' })
})

test('verifier: a valid route passes, and the result says it rests on simulated data', () => {
  const r = call()
  assert.equal(r.verdict, 'passed')
  assert.equal(r.basis, 'simulated-demo-data')
  assert.equal(r.simulated, true)
  assert.equal(r.disclaimer, DISCLAIMER_SIMULATED)
  assert.deepEqual(r.checks.map((c) => c.id), [...CHECK_IDS])
  for (const c of r.checks) { assert.equal(c.status, 'passed', c.id); assert.equal(c.ok, true); assert.equal(c.reason, null); assert.deepEqual(c.edgeIds, []) }
  assert.deepEqual(r.reasons, [])
  assert.deepEqual(r.advisories, [])
  assert.equal(r.mapId, 'tiny')
  assert.equal(r.checkedAt, NOW)
  assert.deepEqual({ ...r.options }, { allowSimulated: true })
  assert.equal(r.facts.distanceMetres, 30)
  assert.equal(r.facts.lifts, 1)
  assert.equal(r.facts.stairs, 0)
  assert.equal(r.facts.edgeCount, 3)
  assert.equal(r.facts.liveStateSource, 'caller-supplied')
  assert.deepEqual(r.facts.liveAssets.map((a) => ({ ...a })), [{ assetId: 'lift', edgeId: 'lift', status: 'open', ageMs: 0 }])
  assert.deepEqual(Object.keys(r.assumptionsUsed).sort(), ['freshnessMs', 'futureSkewMs'])
  assert.equal(Object.isFrozen(r), true)
  assert.equal(Object.isFrozen(r.checks[0]), true)
})

test('verifier: the result has a fixed set of keys and never a safe/verified/approved/certified field', () => {
  const FORBIDDEN = new Set(['safe', 'safety', 'verified', 'approved', 'certified', 'valid', 'accepted', 'ok_to_use'])
  const keysOf = (v, out = new Set()) => {
    if (v && typeof v === 'object') for (const k of Object.keys(v)) { out.add(k); keysOf(v[k], out) }
    return out
  }
  const samples = [
    call(), call({ options: {} }), call({ request: undefined }), call({ route: null }),
    call({ conditions: live(graph, { lift: { status: 'closed' } }) }),
    call({ graph: createGraph(confirmedRaw()), conditions: live(createGraph(confirmedRaw())), options: {} }),
  ]
  for (const r of samples) {
    assert.deepEqual(Object.keys(r).sort(), [
      'advisories', 'assumptionsUsed', 'basis', 'checkedAt', 'checks', 'disclaimer', 'facts', 'mapId', 'options', 'reasons', 'simulated', 'verdict',
    ])
    for (const k of keysOf(r)) assert.ok(!FORBIDDEN.has(k), `result must not contain a "${k}" field`)
    for (const c of r.checks) assert.deepEqual(Object.keys(c).sort(), ['details', 'edgeIds', 'id', 'ok', 'reason', 'status'])
    assert.ok(['passed', 'rejected', 'unverifiable'].includes(r.verdict))
  }
})

// ---------- simulated data only when explicitly allowed ----------

test('verifier: simulated data is rejected by default (strict), naming every unconfirmed segment', () => {
  for (const options of [undefined, {}, { allowSimulated: false }]) {
    const r = call({ options })
    assert.equal(r.verdict, 'rejected')
    assert.deepEqual(failed(r), ['ck_confirmed'])
    assert.equal(check(r, 'ck_confirmed').reason, 'unconfirmed_data')
    assert.deepEqual([...check(r, 'ck_confirmed').edgeIds].sort(), ['ab', 'cd', 'lift'])
    assert.ok(r.reasons.includes('unconfirmed_data'))
    assert.equal(r.basis, 'simulated-demo-data')
    assert.equal(r.simulated, true)
    assert.equal(r.disclaimer, DISCLAIMER_SIMULATED)
  }
})

test('verifier: allowSimulated must be exactly true or false; anything else fails closed as unverifiable', () => {
  for (const bad of ['true', 1, 0, {}, [], null, 'yes']) {
    const r = call({ options: { allowSimulated: bad } })
    assert.equal(r.verdict, 'unverifiable', String(bad))
    assert.deepEqual(r.reasons, ['invalid_options'])
  }
  for (const badOptions of [{ foo: 1 }, { allowSimulated: true, extra: 1 }, null, 'x', 5, [], true]) {
    assert.equal(call({ options: badOptions }).verdict, 'unverifiable')
  }
})

test('verifier: physically confirmed data passes strict mode and is labelled confirmed-data, with no simulated disclaimer', () => {
  const cg = createGraph(confirmedRaw())
  const r = verifyRoute({ graph: cg, route: ROUTE, request: request(), conditions: liveConditions(cg, NOW), now: NOW, options: {} })
  assert.equal(r.verdict, 'passed')
  assert.equal(r.basis, 'confirmed-data')
  assert.equal(r.simulated, false)
  assert.equal(r.disclaimer, null)
  assert.equal(check(r, 'ck_confirmed').status, 'passed')
})

test('verifier: in a mixed map only unconfirmed segments block strict mode, and basis follows the route\'s own edges', () => {
  const mixed = createGraph((() => {
    const raw = tinyRaw()
    const ab = raw.edges.find((e) => e.id === 'ab')
    ab.confirmed = true; ab.provenance = 'plan'; ab.simulated = []
    return raw
  })())
  const lc = liveConditions(mixed, NOW)
  const full = verifyRoute({ graph: mixed, route: ROUTE, request: request(), conditions: lc, now: NOW, options: {} })
  assert.equal(full.verdict, 'rejected')
  assert.deepEqual([...check(full, 'ck_confirmed').edgeIds].sort(), ['cd', 'lift'])
  const short = verifyRoute({
    graph: mixed, route: { from: 'a', to: 'b', nodes: ['a', 'b'], edgeIds: ['ab'] }, request: request({}, 'a', 'b'), conditions: lc, now: NOW, options: {},
  })
  assert.equal(short.verdict, 'passed')
  assert.equal(short.basis, 'confirmed-data')
  assert.equal(short.simulated, false)
})

// ---------- unverifiable: not enough information to judge ----------

const UNVERIFIABLE = [
  ['request undefined', { request: undefined }, ['missing_request']],
  ['request null', { request: null }, ['missing_request']],
  ['request a string', { request: 'a>d' }, ['invalid_request']],
  ['request an array', { request: [] }, ['invalid_request']],
  ['request empty', { request: {} }, ['missing_from', 'missing_to', 'missing_needs']],
  ['from missing', { request: { to: 'd', needs: {} } }, ['missing_from']],
  ['from empty string', { request: { from: '', to: 'd', needs: {} } }, ['missing_from']],
  ['from null', { request: { from: null, to: 'd', needs: {} } }, ['missing_from']],
  ['to missing', { request: { from: 'a', needs: {} } }, ['missing_to']],
  ['to empty string', { request: { from: 'a', to: '', needs: {} } }, ['missing_to']],
  ['needs missing', { request: { from: 'a', to: 'd' } }, ['missing_needs']],
  ['needs null', { request: { from: 'a', to: 'd', needs: null } }, ['missing_needs']],
  ['from not a string', { request: { from: 5, to: 'd', needs: {} } }, ['invalid_from']],
  ['to not a string', { request: { from: 'a', to: ['d'], needs: {} } }, ['invalid_to']],
  ['needs a string', { request: { from: 'a', to: 'd', needs: 'wheelchair' } }, ['invalid_needs']],
  ['needs with an unknown key', { request: { from: 'a', to: 'd', needs: { flying: true } } }, ['invalid_needs']],
  ['needs with a non-boolean', { request: { from: 'a', to: 'd', needs: { wheelchair: 'yes' } } }, ['invalid_needs']],
  ['conditions undefined', { conditions: undefined }, ['conditions_unavailable']],
  ['conditions null', { conditions: null }, ['conditions_unavailable']],
  ['conditions an array', { conditions: [] }, ['conditions_unavailable']],
  ['conditions a string', { conditions: 'open' }, ['conditions_unavailable']],
  ['conditions a number', { conditions: 5 }, ['conditions_unavailable']],
  ['conditions a Map', { conditions: new Map() }, ['conditions_unavailable']],
  ['now undefined', { now: undefined }, ['invalid_now']],
  ['now NaN', { now: NaN }, ['invalid_now']],
  ['now null', { now: null }, ['invalid_now']],
  ['now a numeric string', { now: String(NOW) }, ['invalid_now']],
  ['now Infinity', { now: Infinity }, ['invalid_now']],
  ['graph undefined', { graph: undefined }, ['map_unavailable']],
  ['graph null', { graph: null }, ['map_unavailable']],
  ['graph a string', { graph: 'tiny' }, ['map_unavailable']],
  ['graph an empty object', { graph: {} }, ['map_unavailable']],
  ['graph from an empty map (nodes missing)', { graph: createGraph({ id: 'x', basis: 'simulated-demo-data', physicallyVerified: false }) }, ['map_unavailable']],
  ['graph that fails validation (non-boolean approved)', { graph: tinyGraph((r) => { r.edges[0].approved = 'yes' }) }, ['map_unavailable']],
  ['graph with an unknown destination', { graph: tinyGraph((r) => { r.destinations = [{ id: 'd', node: 'zzz', label: 'x' }] }) }, ['map_unavailable']],
  ['graph that is an unfrozen copy', { graph: { ...graph } }, ['map_unavailable']],
  ['options with an invalid policy', { options: { allowSimulated: true, policy: {} } }, ['invalid_options']],
  ['options with a forged policy (negative future skew)', {
    options: { allowSimulated: true, policy: { values: { ...createPolicy().values, futureSkewMs: -1 }, assumptions: createPolicy().assumptions } },
  }, ['invalid_options']],
  ['several problems at once keep a stable order', { request: {}, conditions: null, now: NaN, graph: null },
    ['map_unavailable', 'missing_from', 'missing_to', 'missing_needs', 'invalid_now', 'conditions_unavailable']],
]

for (const [name, over, reasons] of UNVERIFIABLE) {
  test(`verifier: unverifiable when ${name}`, () => {
    const r = call(over)
    assert.equal(r.verdict, 'unverifiable')
    assert.deepEqual(r.reasons, reasons)
    assert.deepEqual(r.checks, [])
    assert.deepEqual(r.advisories, [])
    assert.equal(Object.isFrozen(r), true)
  })
}

test('verifier: invalid arguments as a whole are unverifiable and never throw', () => {
  for (const bad of [undefined, null, 'x', 5, [], () => {}]) {
    const r = verifyRoute(bad)
    assert.equal(r.verdict, 'unverifiable')
    assert.deepEqual(r.reasons, ['invalid_arguments'])
  }
})

test('verifier: the destination is never inferred from the route when the request lacks one', () => {
  const r = call({ request: { from: 'a', needs: {} } })
  assert.equal(r.verdict, 'unverifiable')
  assert.notEqual(r.verdict, 'passed')
})

test('verifier: an unverifiable result still reports what is known about the data, and makes no claim otherwise', () => {
  const withMap = call({ request: undefined })
  assert.equal(withMap.basis, 'simulated-demo-data')
  assert.equal(withMap.simulated, true)
  assert.equal(withMap.disclaimer, DISCLAIMER_SIMULATED)
  assert.equal(withMap.mapId, 'tiny')
  const noMap = call({ graph: null })
  assert.equal(noMap.basis, null)
  assert.equal(noMap.simulated, null)
  assert.equal(noMap.disclaimer, null)
  assert.equal(noMap.mapId, null)
  assert.equal(call({ now: NaN }).checkedAt, null)
})

// ---------- rejected: malformed routes ----------

const MALFORMED = [
  ['undefined', undefined],
  ['null', null],
  ['a string', 'a>b>c>d'],
  ['a number', 42],
  ['an array', ['a', 'b']],
  ['an empty object', {}],
  ['a null-prototype empty object', Object.create(null)],
  ['empty nodes and edges', { from: 'a', to: 'd', nodes: [], edgeIds: [] }],
  ['a single node with no segments', { from: 'a', to: 'a', nodes: ['a'], edgeIds: [] }],
  ['nodes but no edges', { ...ROUTE, edgeIds: [] }],
  ['edges but no nodes', { ...ROUTE, nodes: [] }],
  ['too few edges', { ...ROUTE, edgeIds: ['ab', 'lift'] }],
  ['too many edges', { ...ROUTE, edgeIds: ['ab', 'lift', 'cd', 'stairs'] }],
  ['nodes a string', { ...ROUTE, nodes: 'abcd' }],
  ['non-string node id', { ...ROUTE, nodes: ['a', 7, 'c', 'd'] }],
  ['empty node id', { ...ROUTE, nodes: ['a', '', 'c', 'd'] }],
  ['non-string edge id', { ...ROUTE, edgeIds: ['ab', null, 'cd'] }],
  ['missing from', { ...ROUTE, from: undefined }],
  ['missing to', { ...ROUTE, to: undefined }],
  ['from disagrees with the first node', { ...ROUTE, from: 'b' }],
  ['to disagrees with the last node', { ...ROUTE, to: 'c' }],
]

for (const [name, route] of MALFORMED) {
  test(`verifier: rejects a malformed route: ${name}`, () => {
    const r = call({ route })
    assert.equal(r.verdict, 'rejected')
    assert.ok(r.reasons.includes('malformed_route'))
    assert.equal(check(r, 'ck_shape').status, 'failed')
    assert.equal(check(r, 'ck_shape').reason, 'malformed_route')
    for (const c of r.checks.filter((x) => x.id !== 'ck_shape')) {
      assert.equal(c.status, 'skipped', c.id)
      assert.equal(c.ok, false, `${c.id}: a skipped check never counts as passing`)
    }
    assert.equal(r.facts.distanceMetres, undefined)
  })
}

// ---------- rejected: unknown segments and nodes ----------

test('verifier: an unknown segment is never accepted', () => {
  const r = call({ route: { ...ROUTE, edgeIds: ['ab', 'no_such_edge', 'cd'] } })
  assert.equal(r.verdict, 'rejected')
  assert.equal(check(r, 'ck_known').status, 'failed')
  assert.equal(check(r, 'ck_known').reason, 'unknown_segment')
  assert.deepEqual([...check(r, 'ck_known').edgeIds], ['no_such_edge'])
  assert.equal(check(r, 'ck_continuity').status, 'skipped')
})

test('verifier: an unknown node is never accepted', () => {
  const r = call({ route: { from: 'a', to: 'd', nodes: ['a', 'b', 'ghost', 'd'], edgeIds: ['ab', 'lift', 'cd'] } })
  assert.equal(r.verdict, 'rejected')
  assert.equal(check(r, 'ck_known').reason, 'unknown_node')
  assert.ok(check(r, 'ck_known').details.some((d) => d.nodeId === 'ghost'))
})

test('verifier: unknown nodes and segments together are both reported', () => {
  const r = call({ route: { from: 'a', to: 'd', nodes: ['a', 'ghost', 'c', 'd'], edgeIds: ['ab', 'phantom', 'cd'] } })
  assert.ok(r.reasons.includes('unknown_node'))
  assert.ok(r.reasons.includes('unknown_segment'))
})

test('verifier: names that exist on every JavaScript object are not real nodes or segments', () => {
  for (const id of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    const badEdge = call({ route: { ...ROUTE, edgeIds: ['ab', id, 'cd'] } })
    assert.equal(badEdge.verdict, 'rejected', `edge ${id}`)
    assert.ok(badEdge.reasons.includes('unknown_segment'), `edge ${id}`)
    const badNode = call({ route: { from: 'a', to: 'd', nodes: ['a', id, 'c', 'd'], edgeIds: ROUTE.edgeIds } })
    assert.equal(badNode.verdict, 'rejected', `node ${id}`)
    assert.ok(badNode.reasons.includes('unknown_node'), `node ${id}`)
    const allProto = call({ route: { from: id, to: id === 'constructor' ? 'toString' : 'constructor', nodes: [id, id === 'constructor' ? 'toString' : 'constructor'], edgeIds: [id] },
      request: request({}, id, id === 'constructor' ? 'toString' : 'constructor') })
    assert.equal(allProto.verdict, 'rejected', `all ${id}`)
  }
})

// ---------- rejected: continuity ----------

test('verifier: segments must connect the nodes in order', () => {
  const cases = [
    ['edges out of order', { ...ROUTE, edgeIds: ['ab', 'cd', 'lift'] }, ['cd', 'lift']],
    ['a segment that does not touch the previous node', { from: 'a', to: 'd', nodes: ['a', 'c', 'd'], edgeIds: ['lift', 'cd'] }, ['lift']],
    ['a segment touching only one end', { ...ROUTE, edgeIds: ['ab', 'stairs', 'cd'] }, ['stairs']],
  ]
  for (const [name, route, bad] of cases) {
    const r = call({ route })
    assert.equal(r.verdict, 'rejected', name)
    assert.equal(check(r, 'ck_continuity').status, 'failed', name)
    assert.equal(check(r, 'ck_continuity').reason, 'discontinuous', name)
    for (const id of bad) assert.ok(check(r, 'ck_continuity').edgeIds.includes(id), `${name}: ${id}`)
  }
})

test('verifier: direction along a segment does not matter, so a reversed trip also passes', () => {
  const r = call({
    route: { from: 'd', to: 'a', nodes: ['d', 'c', 'b', 'a'], edgeIds: ['cd', 'lift', 'ab'] },
    request: request({}, 'd', 'a'),
  })
  assert.equal(r.verdict, 'passed')
})

// ---------- rejected: start and destination ----------

test('verifier: the route must start at the requested origin and end at the requested destination', () => {
  const wrongStart = call({ request: request({}, 'b', 'd') })
  assert.equal(wrongStart.verdict, 'rejected')
  assert.equal(check(wrongStart, 'ck_endpoints').reason, 'wrong_start')

  const wrongEnd = call({ request: request({}, 'a', 'c') })
  assert.equal(wrongEnd.verdict, 'rejected')
  assert.equal(check(wrongEnd, 'ck_endpoints').reason, 'wrong_destination')

  const both = call({ request: request({}, 'b', 'c') })
  assert.ok(both.reasons.includes('wrong_start'))
  assert.ok(both.reasons.includes('wrong_destination'))

  const unknownOrigin = call({ request: request({}, 'nowhere', 'd') })
  assert.equal(unknownOrigin.verdict, 'rejected')
  assert.ok(unknownOrigin.reasons.includes('wrong_start'))
})

test('verifier: a valid route that stops short of the destination is rejected', () => {
  const r = call({ route: { from: 'a', to: 'b', nodes: ['a', 'b'], edgeIds: ['ab'] }, request: request({}, 'a', 'd') })
  assert.equal(r.verdict, 'rejected')
  assert.equal(check(r, 'ck_endpoints').reason, 'wrong_destination')
  assert.equal(check(r, 'ck_continuity').status, 'passed', 'the route itself is fine; it just answers a different question')
})

// ---------- rejected: walking back and forth ----------

test('verifier: a route that walks back and forth does not pass just because every segment exists', () => {
  const r = call({ route: { from: 'a', to: 'd', nodes: ['a', 'b', 'a', 'b', 'c', 'd'], edgeIds: ['ab', 'ab', 'ab', 'lift', 'cd'] } })
  assert.equal(r.verdict, 'rejected')
  assert.equal(check(r, 'ck_continuity').status, 'passed', 'every segment does connect, which is exactly the trap')
  assert.equal(check(r, 'ck_simple').status, 'failed')
  assert.ok(r.reasons.includes('repeated_node'))
  assert.ok(r.reasons.includes('repeated_segment'))
})

test('verifier: a loop around the building is rejected too', () => {
  const r = call({
    route: { from: 'a', to: 'd', nodes: ['a', 'b', 'c', 'd', 'a', 'd'], edgeIds: ['ab', 'lift', 'cd', 'stairs', 'stairs'] },
  })
  assert.equal(r.verdict, 'rejected')
  assert.ok(r.reasons.includes('repeated_node'))
})

test('verifier: revisiting a node through different segments is caught on its own', () => {
  const lg = createGraph(loopyRaw())
  const loop = verifyRoute({
    graph: lg, request: request({}, 'a', 'd'), conditions: {}, now: NOW, options: { allowSimulated: true },
    route: { from: 'a', to: 'd', nodes: ['a', 'b', 'c', 'a', 'd'], edgeIds: ['ab', 'bc', 'ca', 'ad'] },
  })
  assert.equal(loop.verdict, 'rejected')
  assert.deepEqual(check(loop, 'ck_simple').details.map((d) => d.code), ['repeated_node'])
  const direct = verifyRoute({
    graph: lg, request: request({}, 'a', 'd'), conditions: {}, now: NOW, options: { allowSimulated: true },
    route: { from: 'a', to: 'd', nodes: ['a', 'd'], edgeIds: ['ad'] },
  })
  assert.equal(direct.verdict, 'passed')
})

test('verifier: a round trip request (start equals destination) cannot be satisfied by any route', () => {
  const lg = createGraph(loopyRaw())
  const r = verifyRoute({
    graph: lg, request: request({}, 'a', 'a'), conditions: {}, now: NOW, options: { allowSimulated: true },
    route: { from: 'a', to: 'a', nodes: ['a', 'b', 'c', 'a'], edgeIds: ['ab', 'bc', 'ca'] },
  })
  assert.equal(r.verdict, 'rejected')
})

// ---------- rejected: live state ----------

const OPEN_FAIL = [
  ['closed', { status: 'closed' }, 'closed'],
  ['out of service', { status: 'out' }, 'out_of_service'],
  ['restricted', { status: 'restricted' }, 'restricted'],
  ['capitalised Open', { status: 'Open' }, 'unknown_status'],
  ['OPEN', { status: 'OPEN' }, 'unknown_status'],
  ['" open" with a space', { status: ' open' }, 'unknown_status'],
  ['opened', { status: 'opened' }, 'unknown_status'],
  ['empty string', { status: '' }, 'unknown_status'],
  ['null status', { status: null }, 'unknown_status'],
  ['numeric status', { status: 1 }, 'unknown_status'],
  ['true status', { status: true }, 'unknown_status'],
  ['object status', { status: {} }, 'unknown_status'],
  ['missing status', { status: undefined }, 'unknown_status'],
  ['condition for a different edge', { edgeId: 'ab' }, 'condition_mismatch'],
]

for (const [name, patch, reason] of OPEN_FAIL) {
  test(`verifier: rejects a lift whose condition is ${name}`, () => {
    const r = call({ conditions: live(graph, { lift: patch }) })
    assert.equal(r.verdict, 'rejected')
    assert.equal(check(r, 'ck_open').status, 'failed')
    assert.equal(check(r, 'ck_open').reason, reason)
    assert.deepEqual([...check(r, 'ck_open').edgeIds], ['lift'])
    assert.equal(check(r, 'ck_open').details[0].assetId, 'lift')
    assert.ok(r.reasons.includes(reason))
    assert.equal(check(r, 'ck_fresh').status, 'passed', 'freshness is judged on its own')
  })
}

test('verifier: a missing or malformed condition entry fails closed in both the open and freshness checks', () => {
  for (const conditions of [{}, { lift: null }, { lift: 'open' }, { lift: 5 }, { lift: [] }, { other: { status: 'open', lastVerifiedAt: NOW } }]) {
    const r = call({ conditions })
    assert.equal(r.verdict, 'rejected')
    assert.equal(check(r, 'ck_open').reason, 'condition_missing')
    assert.equal(check(r, 'ck_fresh').reason, 'condition_missing')
  }
})

test('verifier: a condition cannot be inherited from the object prototype', () => {
  const g = tinyGraph((raw) => { raw.assets[0].id = 'constructor' })
  const r = verifyRoute({ graph: g, route: ROUTE, request: request(), conditions: {}, now: NOW, options: { allowSimulated: true } })
  assert.equal(r.verdict, 'rejected')
  assert.equal(check(r, 'ck_open').reason, 'condition_missing')
})

test('verifier: a condition that exists only on the object prototype (prototype pollution) is not accepted', () => {
  const g = tinyGraph((raw) => { raw.assets[0].id = 'polluted_asset' })
  const good = { id: 'polluted_asset', edgeId: 'lift', status: 'open', lastVerifiedAt: NOW }
  Object.prototype.polluted_asset = good
  try {
    const r = verifyRoute({ graph: g, route: ROUTE, request: request(), conditions: {}, now: NOW, options: { allowSimulated: true } })
    assert.equal(r.verdict, 'rejected')
    assert.equal(check(r, 'ck_open').reason, 'condition_missing')
  } finally { delete Object.prototype.polluted_asset }
})

test('verifier: a null-prototype conditions object works', () => {
  const c = Object.assign(Object.create(null), live())
  assert.equal(call({ conditions: c }).verdict, 'passed')
})

test('verifier: edges with no live-state asset need no condition', () => {
  const r = call({ route: { from: 'a', to: 'b', nodes: ['a', 'b'], edgeIds: ['ab'] }, request: request({}, 'a', 'b'), conditions: {} })
  assert.equal(r.verdict, 'passed')
  assert.deepEqual([...r.facts.liveAssets], [])
})

const AGE = (ms) => ({ lift: { lastVerifiedAt: NOW - ms } })
const FRESH = [
  ['just verified', AGE(0), 'passed', null],
  ['exactly at the freshness limit', AGE(90_000), 'passed', null],
  ['one millisecond past the limit', AGE(90_001), 'rejected', 'stale'],
  ['a day old', AGE(86_400_000), 'rejected', 'stale'],
  ['a negative timestamp', { lift: { lastVerifiedAt: -1 } }, 'rejected', 'stale'],
  ['dated slightly in the future, within the clock tolerance', AGE(-5_000), 'passed', null],
  ['dated one millisecond beyond the tolerance', AGE(-5_001), 'rejected', 'future_timestamp'],
  ['dated far in the future', AGE(-3_000_000_000_000), 'rejected', 'future_timestamp'],
  ['NaN', { lift: { lastVerifiedAt: NaN } }, 'rejected', 'invalid_timestamp'],
  ['Infinity', { lift: { lastVerifiedAt: Infinity } }, 'rejected', 'invalid_timestamp'],
  ['-Infinity', { lift: { lastVerifiedAt: -Infinity } }, 'rejected', 'invalid_timestamp'],
  ['a numeric string', { lift: { lastVerifiedAt: String(NOW) } }, 'rejected', 'invalid_timestamp'],
  ['null', { lift: { lastVerifiedAt: null } }, 'rejected', 'invalid_timestamp'],
  ['missing', { lift: { lastVerifiedAt: undefined } }, 'rejected', 'invalid_timestamp'],
  ['true', { lift: { lastVerifiedAt: true } }, 'rejected', 'invalid_timestamp'],
  ['an object', { lift: { lastVerifiedAt: {} } }, 'rejected', 'invalid_timestamp'],
]

for (const [name, patch, verdict, reason] of FRESH) {
  test(`verifier: freshness: ${name}`, () => {
    const r = call({ conditions: live(graph, patch) })
    assert.equal(r.verdict, verdict)
    if (reason) {
      assert.equal(check(r, 'ck_fresh').status, 'failed')
      assert.equal(check(r, 'ck_fresh').reason, reason)
      assert.deepEqual([...check(r, 'ck_fresh').edgeIds], ['lift'])
      assert.equal(check(r, 'ck_open').status, 'passed', 'the lift is open; only the information is bad')
    } else {
      assert.equal(check(r, 'ck_fresh').status, 'passed')
    }
  })
}

test('verifier: freshness limits come from the policy and the result echoes them as assumptions', () => {
  const policy = createPolicy({ freshnessMs: 1000, futureSkewMs: 0 })
  const at = (ms) => call({ conditions: live(graph, { lift: { lastVerifiedAt: NOW - ms } }), options: { allowSimulated: true, policy } })
  assert.equal(at(1000).verdict, 'passed')
  assert.equal(at(1001).verdict, 'rejected')
  assert.equal(at(0).verdict, 'passed')
  assert.equal(at(-1).verdict, 'rejected')
  assert.equal(at(-1).reasons[0], 'future_timestamp')
  const used = at(0).assumptionsUsed
  assert.equal(used.freshnessMs.value, 1000)
  assert.equal(used.freshnessMs.overridden, true)
  assert.equal(used.freshnessMs.status, 'assumption')
  assert.equal(used.futureSkewMs.overridden, true)
})

// ---------- rejected: approval ----------

test('verifier: an unapproved segment is rejected even when simulated data is allowed', () => {
  const g = tinyGraph((raw) => { raw.edges.find((e) => e.id === 'ab').approved = false })
  const r = call({ graph: g, conditions: live(g) })
  assert.equal(r.verdict, 'rejected')
  assert.deepEqual(failed(r), ['ck_approved'])
  assert.equal(check(r, 'ck_approved').reason, 'unapproved')
  assert.deepEqual([...check(r, 'ck_approved').edgeIds], ['ab'])
})

// ---------- step-free and widths ----------

const STAIRS_ROUTE = { from: 'a', to: 'd', nodes: ['a', 'd'], edgeIds: ['stairs'] }
const STEP_CASES = [
  ['no needs', {}, 'passed'],
  ['rest only', { rest: true }, 'passed'],
  ['walker only', { walker: true }, 'passed'],
  ['step-free', { stepFree: true }, 'rejected'],
  ['wheelchair', { wheelchair: true }, 'rejected'],
  ['wheelchair and step-free', { wheelchair: true, stepFree: true }, 'rejected'],
]

for (const [name, needs, verdict] of STEP_CASES) {
  test(`verifier: stairs for ${name} are ${verdict}`, () => {
    const r = call({ route: STAIRS_ROUTE, request: request(needs) })
    assert.equal(r.verdict, verdict)
    if (verdict === 'rejected') {
      assert.equal(check(r, 'ck_step').reason, 'not_step_free')
      assert.deepEqual([...check(r, 'ck_step').edgeIds], ['stairs'])
    } else assert.equal(check(r, 'ck_step').status, 'passed')
  })
}

test('verifier: a step-free route passes for a wheelchair user', () => {
  assert.equal(call({ request: request({ wheelchair: true }) }).verdict, 'passed')
})

const widthGraph = (w) => tinyGraph((raw) => { raw.edges.find((e) => e.id === 'ab').width = w })
const WIDTH_CASES = [
  ['wide corridor (180)', 180, { wheelchair: true }, 'passed'],
  ['95 cm, wheelchair', 95, { wheelchair: true }, 'passed'],
  ['exactly 90 cm, wheelchair', 90, { wheelchair: true }, 'passed'],
  ['89 cm, wheelchair', 89, { wheelchair: true }, 'rejected'],
  ['85 cm, wheelchair', 85, { wheelchair: true }, 'rejected'],
  ['85 cm, walker', 85, { walker: true }, 'passed'],
  ['exactly 80 cm, walker', 80, { walker: true }, 'passed'],
  ['79.9 cm, walker', 79.9, { walker: true }, 'rejected'],
  ['75 cm, walker', 75, { walker: true }, 'rejected'],
  ['85 cm, wheelchair and walker (the wider limit applies)', 85, { wheelchair: true, walker: true }, 'rejected'],
  ['50 cm, no needs (no width requirement)', 50, {}, 'passed'],
  ['50 cm, step-free only (no width requirement)', 50, { stepFree: true }, 'passed'],
]

for (const [name, width, needs, verdict] of WIDTH_CASES) {
  test(`verifier: width: ${name} is ${verdict}`, () => {
    const g = widthGraph(width)
    const r = call({ graph: g, conditions: live(g), request: request(needs) })
    assert.equal(r.verdict, verdict)
    if (verdict === 'rejected') {
      assert.deepEqual(failed(r), ['ck_width'])
      assert.equal(check(r, 'ck_width').reason, 'too_narrow')
      assert.deepEqual([...check(r, 'ck_width').edgeIds], ['ab'])
    }
  })
}

test('verifier: width limits come from the policy, and only the limits actually used are reported as assumptions', () => {
  const g = widthGraph(95)
  const policy = createPolicy({ wheelchairMinWidthCm: 100 })
  const r = call({ graph: g, conditions: live(g), request: request({ wheelchair: true }), options: { allowSimulated: true, policy } })
  assert.equal(r.verdict, 'rejected')
  assert.equal(r.assumptionsUsed.wheelchairMinWidthCm.value, 100)
  assert.equal(r.assumptionsUsed.wheelchairMinWidthCm.overridden, true)
  assert.equal(r.assumptionsUsed.wheelchairMinWidthCm.status, 'assumption')
  assert.equal(r.assumptionsUsed.walkerMinWidthCm, undefined)
  const walker = call({ graph: g, conditions: live(g), request: request({ walker: true }) })
  assert.equal(walker.assumptionsUsed.walkerMinWidthCm.value, 80)
  assert.equal(walker.assumptionsUsed.wheelchairMinWidthCm, undefined)
  assert.equal(call({ request: request({ stepFree: true }) }).assumptionsUsed.walkerMinWidthCm, undefined)
})

// ---------- a route's own claims are not trusted ----------

test('verifier: a route\'s claimed distance and lift count must match what the Verifier recomputes', () => {
  assert.equal(call({ route: { ...ROUTE, distanceMetres: 30, lifts: 1 } }).verdict, 'passed')
  for (const patch of [{ distanceMetres: 31 }, { distanceMetres: '30' }, { distanceMetres: NaN }, { distanceMetres: null }, { lifts: 0 }, { lifts: '1' }, { lifts: 2 }]) {
    const r = call({ route: { ...ROUTE, ...patch } })
    assert.equal(r.verdict, 'rejected', JSON.stringify(patch))
    assert.equal(check(r, 'ck_claims').reason, 'claims_mismatch', JSON.stringify(patch))
  }
})

test('verifier: a planner\'s verified flag, status and other self-assessments are ignored, never believed', () => {
  const boasting = { ...ROUTE, id: 'r1', verified: true, verification: { verdict: 'passed' }, status: 'verified', safe: true, approved: true, accepted: true, certified: true }
  const closed = call({ route: boasting, conditions: live(graph, { lift: { status: 'closed' } }) })
  assert.equal(closed.verdict, 'rejected', 'a closed lift is rejected no matter what the route says about itself')
  const fine = call({ route: boasting })
  assert.equal(fine.verdict, 'passed')
  assert.deepEqual([...fine.facts.ignoredRouteFields], ['accepted', 'approved', 'certified', 'safe', 'status', 'verification', 'verified'])
  assert.deepEqual([...call().facts.ignoredRouteFields], [])
  const lying = call({ route: { ...boasting, verified: false, safe: false } })
  assert.equal(lying.verdict, 'passed', 'a pessimistic flag does not change the verdict either; only the evidence does')
})

// ---------- rest is advisory ----------

test('verifier: rest never changes the verdict; with unconfirmed seating it is reported as not assessable', () => {
  const r = call({ request: request({ rest: true }) })
  assert.equal(r.verdict, 'passed')
  assert.deepEqual(r.advisories.map((a) => ({ ...a })), [{ id: 'adv_rest', status: 'cannot_assess', reason: 'seating_not_confirmed' }])
  assert.deepEqual(call({ request: request({ rest: false }) }).advisories, [])
  assert.deepEqual(call().advisories, [])
})

test('verifier: with confirmed seating data rest is informational only: no threshold is applied', () => {
  const raw = confirmedRaw()
  raw.edges.find((e) => e.id === 'lift').seating = true
  const cg = createGraph(raw)
  const r = verifyRoute({ graph: cg, route: ROUTE, request: request({ rest: true }), conditions: liveConditions(cg, NOW), now: NOW, options: {} })
  assert.equal(r.verdict, 'passed')
  const adv = r.advisories[0]
  assert.equal(adv.id, 'adv_rest')
  assert.equal(adv.status, 'informational')
  assert.equal(adv.reason, 'no_approved_threshold')
  assert.equal(adv.longestUnseatedMetres, 10)
})

test('verifier: rest on a route that could not be examined says so', () => {
  const r = call({ route: null, request: request({ rest: true }) })
  assert.equal(r.verdict, 'rejected')
  assert.deepEqual(r.advisories.map((a) => ({ ...a })), [{ id: 'adv_rest', status: 'cannot_assess', reason: 'route_not_assessable' }])
})

// ---------- several failures are all reported ----------

test('verifier: every failing check is reported, not just the first', () => {
  const g = tinyGraph((raw) => { raw.edges.find((e) => e.id === 'stairs').approved = false })
  const r = call({
    graph: g, route: { from: 'a', to: 'd', nodes: ['a', 'd'], edgeIds: ['stairs'] }, request: request({ wheelchair: true }),
    conditions: live(g), options: {},
  })
  assert.equal(r.verdict, 'rejected')
  assert.deepEqual(failed(r).sort(), ['ck_approved', 'ck_confirmed', 'ck_step'])
  for (const code of ['unapproved', 'unconfirmed_data', 'not_step_free']) assert.ok(r.reasons.includes(code), code)
  assert.equal(new Set(r.reasons).size, r.reasons.length, 'reasons are unique')
})
