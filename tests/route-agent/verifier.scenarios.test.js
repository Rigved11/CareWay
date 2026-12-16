import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verifyRoute } from '../../src/route-agent/verifier/verifier.js'
import { getGraph } from '../../src/route-agent/map/maps.js'
import { DISCLAIMER_SIMULATED } from '../../src/route-agent/policy.js'
import { liveConditions } from './helpers/tinyMap.js'
import { HAND_ROUTE, NOW, makeConditions } from '../helpers/fixtures.js'

const dyp = getGraph('dypatil-demo')
const hosp = getGraph('hospital-mock')

const WHEELCHAIR = { stepFree: true, wheelchair: true }
const route = (nodes, edgeIds) => ({ from: nodes[0], to: nodes.at(-1), nodes, edgeIds })

// Hand-written routes on the DYPatil demo map. They were NOT produced by a Planner.
const TO_EAST2_UPPER = route(
  ['p1_porch', 'p1_lobby', 'p1_jS', 'p1_jN', 'p1_lift', 'p2_lift', 'p2_jNe', 'p2_eu', 'p2_east'],
  ['e1_porch_lobby', 'e1_lobby_jS', 'e1_jS_jN', 'e1_jN_lift', 'lift', 'e2_lift_jNe', 'e2_jNe_eu', 'e2_eu_east'])
const TO_EAST2_LOWER = route(
  ['p1_porch', 'p1_lobby', 'p1_jS', 'p1_jN', 'p1_lift', 'p2_lift', 'p2_jSe', 'p2_el', 'p2_east'],
  ['e1_porch_lobby', 'e1_lobby_jS', 'e1_jS_jN', 'e1_jN_lift', 'lift', 'e2_lift_jSe', 'e2_jSe_el', 'e2_el_east'])
const TO_EAST1_LOWER = route(['p1_porch', 'p1_lobby', 'p1_jS', 'p1_el', 'p1_east'], ['e1_porch_lobby', 'e1_lobby_jS', 'e1_jS_el', 'e1_el_east'])
const TO_EAST1_UPPER = route(['p1_porch', 'p1_lobby', 'p1_jS', 'p1_jN', 'p1_eu', 'p1_east'], ['e1_porch_lobby', 'e1_lobby_jS', 'e1_jS_jN', 'e1_jN_eu', 'e1_eu_east'])
const TO_LOBBY = route(['p1_porch', 'p1_lobby'], ['e1_porch_lobby'])
const TO_EAST2_STAIRS = route(
  ['p1_porch', 'p1_lobby', 'p1_jS', 'p1_stair', 'p2_stair', 'p2_jS', 'p2_lift', 'p2_jNe', 'p2_eu', 'p2_east'],
  ['e1_porch_lobby', 'e1_lobby_jS', 'e1_jS_stair', 'stairs', 'e2_jS_stair', 'e2_lift_jS', 'e2_lift_jNe', 'e2_jNe_eu', 'e2_eu_east'])

const ALL = [
  ['porch to the lobby', TO_LOBBY], ['porch to first-floor east, lower corridor', TO_EAST1_LOWER],
  ['porch to first-floor east, upper corridor', TO_EAST1_UPPER], ['porch to second-floor east, upper corridor', TO_EAST2_UPPER],
  ['porch to second-floor east, lower corridor', TO_EAST2_LOWER], ['porch to second-floor east by stairs', TO_EAST2_STAIRS],
]

const verify = (r, { needs = {}, conditions = liveConditions(dyp, NOW), graph = dyp, options = { allowSimulated: true } } = {}) =>
  verifyRoute({ graph, route: r, request: { from: r.from, to: r.to, needs }, conditions, now: NOW, options })
const check = (res, id) => res.checks.find((c) => c.id === id)

test('scenarios: every DYPatil demo route passes when simulated data is explicitly allowed, and says so', () => {
  for (const [name, r] of ALL) {
    const needs = r === TO_EAST2_STAIRS ? {} : WHEELCHAIR
    const res = verify(r, { needs })
    assert.equal(res.verdict, 'passed', name)
    assert.equal(res.basis, 'simulated-demo-data', name)
    assert.equal(res.simulated, true, name)
    assert.equal(res.disclaimer, DISCLAIMER_SIMULATED, name)
    assert.equal(res.mapId, 'dypatil-demo')
  }
})

test('scenarios: in strict mode NO DYPatil demo route passes, because nothing in that map is physically confirmed', () => {
  for (const [name, r] of ALL) {
    const res = verify(r, { options: {} })
    assert.equal(res.verdict, 'rejected', name)
    assert.deepEqual(res.checks.filter((c) => c.status === 'failed').map((c) => c.id), ['ck_confirmed'], name)
    assert.deepEqual(res.reasons, ['unconfirmed_data'], name)
    assert.equal(check(res, 'ck_confirmed').edgeIds.length, r.edgeIds.length, name)
  }
})

test('scenarios: a closed, out-of-service or restricted lift rejects every route that uses it and no route that does not', () => {
  const cases = [['closed', 'closed'], ['out', 'out_of_service'], ['restricted', 'restricted']]
  for (const [status, reason] of cases) {
    const conditions = liveConditions(dyp, NOW, { lift: { status } })
    for (const r of [TO_EAST2_UPPER, TO_EAST2_LOWER, TO_EAST2_STAIRS]) {
      const res = verify(r, { conditions, needs: r === TO_EAST2_STAIRS ? {} : WHEELCHAIR })
      if (r === TO_EAST2_STAIRS) assert.equal(res.verdict, 'passed', 'the stairs route does not use the lift')
      else { assert.equal(res.verdict, 'rejected', status); assert.equal(check(res, 'ck_open').reason, reason); assert.deepEqual([...check(res, 'ck_open').edgeIds], ['lift']) }
    }
    for (const r of [TO_LOBBY, TO_EAST1_LOWER, TO_EAST1_UPPER]) assert.equal(verify(r, { conditions, needs: WHEELCHAIR }).verdict, 'passed', `${status}: first-floor routes are unaffected`)
  }
})

test('scenarios: closing a corridor rejects the route over it and leaves the alternative route valid', () => {
  const pairs = [
    ['c2u', TO_EAST2_UPPER, TO_EAST2_LOWER, 'e2_jNe_eu'],
    ['c2l', TO_EAST2_LOWER, TO_EAST2_UPPER, 'e2_jSe_el'],
    ['c1l', TO_EAST1_LOWER, TO_EAST1_UPPER, 'e1_jS_el'],
    ['c1u', TO_EAST1_UPPER, TO_EAST1_LOWER, 'e1_jN_eu'],
  ]
  for (const [asset, blocked, alternative, edge] of pairs) {
    const conditions = liveConditions(dyp, NOW, { [asset]: { status: 'closed' } })
    const bad = verify(blocked, { conditions, needs: WHEELCHAIR })
    assert.equal(bad.verdict, 'rejected', asset)
    assert.equal(check(bad, 'ck_open').reason, 'closed')
    assert.deepEqual([...check(bad, 'ck_open').edgeIds], [edge])
    assert.equal(verify(alternative, { conditions, needs: WHEELCHAIR }).verdict, 'passed', `${asset}: the alternative stays valid`)
  }
})

test('scenarios: stale or future-dated information on one asset affects only routes that use that asset', () => {
  const stale = liveConditions(dyp, NOW, { c2u: { lastVerifiedAt: NOW - 91_000 } })
  assert.equal(check(verify(TO_EAST2_UPPER, { conditions: stale, needs: WHEELCHAIR }), 'ck_fresh').reason, 'stale')
  assert.equal(verify(TO_EAST2_LOWER, { conditions: stale, needs: WHEELCHAIR }).verdict, 'passed')
  const future = liveConditions(dyp, NOW, { lift: { lastVerifiedAt: NOW + 3_000_000_000_000 } })
  assert.equal(check(verify(TO_EAST2_UPPER, { conditions: future, needs: WHEELCHAIR }), 'ck_fresh').reason, 'future_timestamp')
})

test('scenarios: stairs are rejected for a wheelchair user and for step-free needs, but not for a visitor with no needs', () => {
  for (const needs of [WHEELCHAIR, { wheelchair: true }, { stepFree: true }]) {
    const res = verify(TO_EAST2_STAIRS, { needs })
    assert.equal(res.verdict, 'rejected')
    assert.equal(check(res, 'ck_step').reason, 'not_step_free')
    assert.deepEqual([...check(res, 'ck_step').edgeIds], ['stairs'])
  }
  assert.equal(verify(TO_EAST2_STAIRS, { needs: {} }).verdict, 'passed')
})

test('scenarios: a route to one place does not verify a request for another', () => {
  const asked = { from: 'p1_porch', to: 'p2_east', needs: WHEELCHAIR }
  const res = verifyRoute({ graph: dyp, route: TO_EAST1_LOWER, request: asked, conditions: liveConditions(dyp, NOW), now: NOW, options: { allowSimulated: true } })
  assert.equal(res.verdict, 'rejected')
  assert.equal(check(res, 'ck_endpoints').reason, 'wrong_destination')
})

test('scenarios: widths on the DYPatil demo map satisfy the wheelchair and walker limits, so width never blocks the demo', () => {
  for (const needs of [{ wheelchair: true }, { walker: true }, { wheelchair: true, walker: true, stepFree: true }]) {
    assert.equal(verify(TO_EAST2_UPPER, { needs }).verdict, 'passed', JSON.stringify(needs))
  }
})

// ---------- the legacy mock hospital map ----------

const handRoute = HAND_ROUTE
const hospVerify = (over = {}) => verifyRoute({
  graph: hosp, route: handRoute, request: { from: handRoute.from, to: handRoute.to, needs: WHEELCHAIR },
  conditions: liveConditions(hosp, NOW), now: NOW, options: { allowSimulated: true }, ...over,
})

test('scenarios: the legacy hand-written route passes on the mock hospital map, and the result is marked simulated', () => {
  const res = hospVerify()
  assert.equal(res.verdict, 'passed')
  assert.equal(res.simulated, true)
  assert.equal(res.mapId, 'hospital-mock')
  assert.equal(hospVerify({ options: {} }).verdict, 'rejected', 'strict mode refuses mock data')
})

test('scenarios: conditions in the legacy format (with since, source, note, by) are accepted as they are', () => {
  assert.equal(hospVerify({ conditions: makeConditions() }).verdict, 'passed')
  assert.equal(hospVerify({ conditions: makeConditions({ lift1: { status: 'out' } }) }).verdict, 'rejected')
})

test('scenarios: mock map: closed lift, unapproved staff corridor and stairs for a wheelchair are all rejected', () => {
  assert.equal(check(hospVerify({ conditions: liveConditions(hosp, NOW, { lift1: { status: 'closed' } }) }), 'ck_open').reason, 'closed')
  const staff = hosp.getEdge('g_rad_cas_staff')
  const staffRoute = route([staff.a, staff.b], [staff.id])
  const s = hospVerify({ route: staffRoute, request: { from: staff.a, to: staff.b, needs: {} } })
  assert.equal(s.verdict, 'rejected')
  assert.equal(check(s, 'ck_approved').reason, 'unapproved')
  const st = hosp.getEdge('stairsA')
  const stairs = hospVerify({ route: route([st.a, st.b], [st.id]), request: { from: st.a, to: st.b, needs: WHEELCHAIR } })
  assert.equal(check(stairs, 'ck_step').reason, 'not_step_free')
})

// ---------- regression tests for four bugs found in the legacy engine ----------

test('regression: legacy bug 1: a lift condition dated in the future is NOT accepted as fresh', () => {
  const res = hospVerify({ conditions: liveConditions(hosp, NOW, { lift1: { lastVerifiedAt: NOW + 3_000_000_000_000 } }) })
  assert.equal(res.verdict, 'rejected')
  assert.equal(check(res, 'ck_fresh').reason, 'future_timestamp')
})

test('regression: legacy bug 2: a route that walks back and forth is NOT accepted', () => {
  const loop = route(
    ['ent', 'rec', 'ent', 'rec', 'g_l1', 'f_l1', 'f_l2', 'f_ortho'],
    ['g_ent_rec', 'g_ent_rec', 'g_ent_rec', 'g_rec_l1', 'lift1', 'f_l1_l2', 'f_l2_ortho'])
  const res = hospVerify({ route: loop, request: { from: 'ent', to: 'f_ortho', needs: WHEELCHAIR } })
  assert.equal(res.verdict, 'rejected')
  assert.equal(check(res, 'ck_continuity').status, 'passed')
  assert.ok(res.reasons.includes('repeated_node'))
})

test('regression: legacy bug 3: a valid route to the WRONG destination is NOT accepted', () => {
  const res = hospVerify({ request: { from: 'ent', to: 'rad', needs: WHEELCHAIR } })
  assert.equal(res.verdict, 'rejected')
  assert.equal(check(res, 'ck_endpoints').reason, 'wrong_destination')
})

test('regression: legacy bug 4: null conditions do not crash; they make the route unverifiable', () => {
  for (const conditions of [null, undefined]) {
    const res = hospVerify({ conditions })
    assert.equal(res.verdict, 'unverifiable')
    assert.deepEqual(res.reasons, ['conditions_unavailable'])
  }
})
