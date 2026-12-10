
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { verifyRoute } from '../src/engine/routing.js'

import {
  NOW,
  makeConditions,
  WHEELCHAIR,
  HAND_ROUTE
} from './helpers/fixtures.js'

test('Verifier rejects a route with stale lift information', () => {
  const conditions = makeConditions({
    lift1: {
      status: 'open',
      lastVerifiedAt: 0
    }
  })

  const result = verifyRoute(
    HAND_ROUTE,
    WHEELCHAIR,
    conditions,
    NOW
  )

  assert.equal(result.verified, false)

  const freshnessCheck = result.checks.find(
    check => check.id === 'ck_fresh'
  )

  assert.ok(freshnessCheck)
  assert.equal(freshnessCheck.ok, false)
  assert.ok(freshnessCheck.bad.includes('lift1'))
})

test('Verifier approves a route with fresh lift information', () => {
  const result = verifyRoute(
    HAND_ROUTE,
    WHEELCHAIR,
    makeConditions(),
    NOW
  )

  const freshnessCheck = result.checks.find(
    check => check.id === 'ck_fresh'
  )

  assert.ok(freshnessCheck)
  assert.equal(freshnessCheck.ok, true)
  assert.equal(result.verified, true)
})

