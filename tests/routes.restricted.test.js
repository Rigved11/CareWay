
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { verifyRoute } from '../src/engine/routing.js'
import { EDGES } from '../src/data/hospital.js'
import { NOW, makeConditions, WHEELCHAIR } from './helpers/fixtures.js'

test('Verifier rejects an unapproved corridor', () => {
  const restricted = EDGES.find(e => e.approved === false)

  assert.ok(restricted, 'Hospital map must have a restricted edge')

  const route = {
    id: 'restricted-test',
    from: restricted.a,
    to: restricted.b,
    nodes: [restricted.a, restricted.b],
    edgeIds: [restricted.id]
  }

  const result = verifyRoute(route, WHEELCHAIR, makeConditions(), NOW)

  assert.equal(result.verified, false)

  const approvalCheck = result.checks.find(c => c.id === 'ck_approved')

  assert.ok(approvalCheck)
  assert.equal(approvalCheck.ok, false)
  assert.ok(approvalCheck.bad.includes(restricted.id))
})

