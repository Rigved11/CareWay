
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { findRoutes, verifyRoute } from '../src/engine/routing.js'
import {
  NOW,
  makeConditions,
  WHEELCHAIR,
  HAND_ROUTE
} from './helpers/fixtures.js'

test('Verifier rejects a route using a closed lift', () => {
  const conditions = makeConditions({
    lift1: { status: 'out' }
  })

  const result = verifyRoute(
    HAND_ROUTE,
    WHEELCHAIR,
    conditions,
    NOW
  )

  assert.equal(result.verified, false)

  const openCheck = result.checks.find(
    check => check.id === 'ck_open'
  )

  assert.equal(openCheck.ok, false)
  assert.ok(openCheck.bad.includes('lift1'))
})

test('Planner avoids Lift 1 when it is closed', () => {
  const conditions = makeConditions({
    lift1: { status: 'out' }
  })

  const routes = findRoutes({
    from: 'ent',
    to: 'f_ortho',
    needs: WHEELCHAIR,
    conditions
  })

  for (const route of routes) {
    assert.equal(route.edgeIds.includes('lift1'), false)

    const result = verifyRoute(
      route,
      WHEELCHAIR,
      conditions,
      NOW
    )

    assert.equal(result.verified, true)
  }
})

