import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NODES, EDGES, ASSET_DEFS, DEMO_DESTINATIONS } from '../src/data/dypatil.js'

const nodeIds = new Set(NODES.map((n) => n.id))
const edgeIds = new Set(EDGES.map((e) => e.id))
const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]))
const floorOf = (id) => nodeById[id]?.floor
const crossesFloors = (e) => floorOf(e.a) !== floorOf(e.b)

test('map: ids are unique', () => {
  assert.equal(nodeIds.size, NODES.length)
  assert.equal(edgeIds.size, EDGES.length)
})

test('map: every edge ends at an existing node', () => {
  for (const e of EDGES) {
    assert.ok(nodeIds.has(e.a), `${e.id}: unknown node ${e.a}`)
    assert.ok(nodeIds.has(e.b), `${e.id}: unknown node ${e.b}`)
  }
})

test('map: every node is on floor 1 or 2 and inside the 1280x963 photo', () => {
  for (const n of NODES) {
    assert.ok(n.floor === 1 || n.floor === 2, `${n.id}: bad floor`)
    assert.ok(n.x >= 0 && n.x <= 1280 && n.y >= 0 && n.y <= 963, `${n.id}: outside photo`)
  }
})

test('map: each path starts and ends on its two nodes', () => {
  for (const e of EDGES.filter((x) => x.path)) {
    const [sx, sy] = e.path[0]
    const [ex, ey] = e.path[e.path.length - 1]
    assert.deepEqual([sx, sy], [nodeById[e.a].x, nodeById[e.a].y], `${e.id}: path start`)
    assert.deepEqual([ex, ey], [nodeById[e.b].x, nodeById[e.b].y], `${e.id}: path end`)
  }
})

test('map: kinds match floors (corridors stay on one floor, lifts and stairs cross floors)', () => {
  for (const e of EDGES) {
    assert.ok(['corridor', 'lift', 'stairs'].includes(e.kind), `${e.id}: unknown kind ${e.kind}`)
    if (e.kind === 'corridor') assert.ok(!crossesFloors(e), `${e.id}: a corridor must not cross floors`)
    else assert.ok(crossesFloors(e), `${e.id}: a ${e.kind} must connect two different floors`)
  }
})

test('map: each floor is connected using only that floor\'s corridors', () => {
  for (const floor of [1, 2]) {
    const ids = NODES.filter((n) => n.floor === floor).map((n) => n.id)
    assert.ok(ids.length > 0, `floor ${floor} has no nodes`)
    const onFloor = new Set(ids)
    // Only corridor edges with BOTH ends on this floor may be walked.
    const usable = EDGES.filter((e) => e.kind === 'corridor' && onFloor.has(e.a) && onFloor.has(e.b))
    const seen = new Set([ids[0]])
    const queue = [ids[0]]
    while (queue.length) {
      const u = queue.pop()
      for (const e of usable) {
        const v = e.a === u ? e.b : e.b === u ? e.a : null
        if (v && !seen.has(v)) { seen.add(v); queue.push(v) }
      }
    }
    for (const id of seen) assert.equal(floorOf(id), floor, `${id} leaked into floor ${floor}`)
    const missing = ids.filter((id) => !seen.has(id))
    assert.deepEqual(missing, [], `floor ${floor}: unreachable nodes ${missing.join(', ')}`)
  }
})

test('map: exactly one lift and one stairs edge link the floors; stairs are not step-free', () => {
  const links = EDGES.filter(crossesFloors)
  assert.equal(links.length, 2)
  const lift = links.find((e) => e.kind === 'lift')
  const stairs = links.find((e) => e.kind === 'stairs')
  assert.ok(lift && stairs, 'need one lift and one stairs link')
  assert.equal(lift.stepFree, true)
  assert.equal(stairs.stepFree, false)
})

test('map: every edge declares its simulated fields and none is confirmed', () => {
  for (const e of EDGES) {
    assert.ok(Array.isArray(e.simulated) && e.simulated.length > 0, `${e.id}: no simulated list`)
    assert.ok(e.simulated.includes('approved'), `${e.id}: 'approved' must be listed as simulated`)
    assert.equal(e.confirmed, false, `${e.id}: must not be confirmed`)
    assert.ok(['plan', 'plan-estimated', 'simulated'].includes(e.provenance), `${e.id}: bad provenance`)
  }
})

test('map: every closable asset points at an existing edge', () => {
  for (const a of ASSET_DEFS) assert.ok(edgeIds.has(a.edgeId), `${a.id}: unknown edge`)
})

test('map: the three provisional demo destinations exist', () => {
  assert.equal(DEMO_DESTINATIONS.length, 3)
  for (const d of DEMO_DESTINATIONS) {
    assert.ok(nodeIds.has(d.node), `${d.id}: unknown node`)
    assert.equal(d.provisional, true)
  }
})
