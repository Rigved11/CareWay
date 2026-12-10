
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { findRoutes } from '../src/engine/routing.js';
import { NODES, EDGES } from '../src/data/hospital.js';

test('M0: hospital map and routing engine load', () => {
  assert.ok(NODES.length > 0, 'Map must contain nodes');
  assert.ok(EDGES.length > 0, 'Map must contain edges');
  assert.equal(typeof findRoutes, 'function');
});


