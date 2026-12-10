
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { verifyRoute } from '../src/engine/routing.js';
import { NODES } from '../src/data/hospital.js';

// Test 1: Empty routes must be rejected
test('Verifier rejects an empty route', () => {
  const validNode = NODES[0].id;

  const route = {
    from: validNode,
    to: validNode,
    nodes: [validNode],
    edgeIds: []
  };

  const result = verifyRoute(route, {}, {});

  assert.equal(result.verified, false);
});

// Test 2: Unknown segments must not crash the verifier
test('Verifier rejects an unknown segment without crashing', () => {
  const route = {
    from: NODES[0].id,
    to: NODES[1].id,
    nodes: [NODES[0].id, NODES[1].id],
    edgeIds: ['nonexistent_segment']
  };

  assert.doesNotThrow(() => {
    const result = verifyRoute(route, {}, {});
    assert.equal(result.verified, false);
  });
});


