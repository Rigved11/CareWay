
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { findRoutes, verifyRoute } from '../src/engine/routing.js'
import { edgeById } from '../src/data/hospital.js'
import {
  NOW,
  makeConditions,
  WHEELCHAIR,
  HAND_ROUTE
} from './helpers/fixtures.js'

// Helper to generate routes
const plan = (
  from,
  to,
  needs = WHEELCHAIR,
  conditions = makeConditions()
) => findRoutes({ from, to, needs, conditions })

// Test 1
test('Planner finds a route from Entrance to Orthopaedics', () => {
  const routes = plan('ent', 'f_ortho')

  assert.ok(routes.length >= 1)
})

// Test 2
test('Routes connect the correct locations using a lift', () => {
  const routes = plan('ent', 'f_ortho')
  assert.ok(routes.length >= 1)

  for (const r of routes) {
    assert.equal(r.nodes[0], 'ent')
    assert.equal(r.nodes.at(-1), 'f_ortho')

    assert.ok(
      r.edgeIds.some(id => edgeById[id].kind === 'lift')
    )
  }
})

// Test 3
test('Wheelchair routes avoid stairs and unapproved corridors', () => {
  const routes = plan('ent', 'f_ortho')
  assert.ok(routes.length >= 1)

  for (const r of routes) {
    for (const id of r.edgeIds) {
      assert.notEqual(edgeById[id].kind, 'stairs')
      assert.equal(edgeById[id].approved, true)
    }
  }
})

// Test 4
test('Verifier approves safe Planner routes', () => {
  const routes = plan('ent', 'f_ortho')
  assert.ok(routes.length >= 1)

  for (const r of routes) {
    const result = verifyRoute(
      r,
      WHEELCHAIR,
      makeConditions(),
      NOW
    )

    assert.equal(result.verified, true)
  }
})

// Test 5
test('Verifier independently approves a valid hand-written route', () => {
  const result = verifyRoute(
    HAND_ROUTE,
    WHEELCHAIR,
    makeConditions(),
    NOW
  )

  assert.equal(result.verified, true)

  assert.deepEqual(
    result.checks.map(c => c.id),
    [
      'ck_continuity',
      'ck_approved',
      'ck_open',
      'ck_step',
      'ck_width',
      'ck_fresh'
    ]
  )

  assert.ok(result.checks.every(c => c.ok))
})

// Test 6
test('Planner returns no route when start equals destination', () => {
  const routes = plan('ent', 'ent')

  assert.deepEqual(routes, [])
})

