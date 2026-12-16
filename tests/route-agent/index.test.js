import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as api from '../../src/route-agent/index.js'

test('index: the public API surface is pinned (additions must be deliberate)', () => {
  assert.deepEqual(Object.keys(api).sort(), [
    'ASSUMPTIONS', 'BASIS', 'CHECK_IDS', 'DISCLAIMER_SIMULATED', 'NEED_KEYS', 'VERDICT',
    'assumptionsFor', 'createGraph', 'createPolicy', 'getGraph', 'listMaps',
    'validateConditions', 'validateMap', 'validateNeeds', 'validateNow', 'validateRequest', 'validateRouteShape', 'verifyRoute',
  ].sort())
})

test('index: the API is usable end to end through the public entry point only', () => {
  const g = api.getGraph('dypatil-demo')
  assert.equal(api.validateMap(g).ok, true)
  assert.equal(api.validateRequest({ from: 'p1_porch', to: 'p2_east', needs: { wheelchair: true } }).ok, true)
  assert.equal(api.createPolicy().values.freshnessMs, 90_000)
  const NOW = 1_700_000_000_000
  const conditions = Object.fromEntries(g.assets.map((a) => [a.id, { id: a.id, edgeId: a.edgeId, status: 'open', lastVerifiedAt: NOW }]))
  const route = { from: 'p1_porch', to: 'p1_lobby', nodes: ['p1_porch', 'p1_lobby'], edgeIds: ['e1_porch_lobby'] }
  const request = { from: 'p1_porch', to: 'p1_lobby', needs: {} }
  const strict = api.verifyRoute({ graph: g, route, request, conditions, now: NOW })
  assert.equal(strict.verdict, api.VERDICT.REJECTED, 'strict by default: the demo map is not physically confirmed')
  const demo = api.verifyRoute({ graph: g, route, request, conditions, now: NOW, options: { allowSimulated: true } })
  assert.equal(demo.verdict, api.VERDICT.PASSED)
  assert.equal(demo.disclaimer, api.DISCLAIMER_SIMULATED)
})
