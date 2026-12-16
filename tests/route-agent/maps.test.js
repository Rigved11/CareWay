import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as hospital from '../../src/data/hospital.js'
import * as dyp from '../../src/data/dypatil.js'
import { getGraph, listMaps } from '../../src/route-agent/map/maps.js'
import { validateMap } from '../../src/route-agent/map/graph.js'
import { BASIS, DISCLAIMER_SIMULATED } from '../../src/route-agent/policy.js'

// Everything the adapters read. If any of it changes, a map adapter mutated its source.
const snapshot = () => JSON.stringify({
  hospital: [hospital.NODES, hospital.EDGES, hospital.ASSET_DEFS, hospital.FLOORS],
  dypatil: [dyp.NODES, dyp.EDGES, dyp.ASSET_DEFS, dyp.MAP_META, dyp.DEMO_DESTINATIONS, dyp.DEMO_START],
})

// Taken at module load, BEFORE any test calls getGraph. Graphs are built lazily and cached, so a snapshot taken later
// could miss an adapter that damages its source the first time it builds a map.
const BEFORE = snapshot()

test('maps: the registry lists exactly the two known maps', () => {
  const list = listMaps()
  assert.deepEqual(list.map((m) => m.id), ['hospital-mock', 'dypatil-demo'])
  for (const m of list) {
    assert.equal(m.basis, BASIS.SIMULATED)
    assert.equal(m.physicallyVerified, false)
    assert.equal(Object.isFrozen(m), true)
    assert.ok(typeof m.name === 'string' && m.name.length > 0)
  }
})

test('maps: unknown or odd map ids give null, never an exception or a prototype lookup', () => {
  for (const id of ['nope', '', undefined, null, 5, {}, [], '__proto__', 'constructor', 'toString', 'dypatil-demo ']) {
    assert.equal(getGraph(id), null, String(id))
  }
})

test('maps: both registered maps pass validateMap', () => {
  for (const { id } of listMaps()) {
    const r = validateMap(getGraph(id))
    assert.deepEqual(r.errors, [], id)
    assert.equal(r.ok, true, id)
  }
})

test('maps: getGraph returns the same read-only graph every time', () => {
  assert.equal(getGraph('dypatil-demo'), getGraph('dypatil-demo'))
  assert.notEqual(getGraph('dypatil-demo'), getGraph('hospital-mock'))
})

test('maps: hospital-mock has the existing mock data, marked as mock and unconfirmed', () => {
  const g = getGraph('hospital-mock')
  assert.equal(g.nodes.length, hospital.NODES.length)
  assert.equal(g.edges.length, hospital.EDGES.length)
  assert.equal(g.assets.length, hospital.ASSET_DEFS.length)
  assert.equal(g.basis, BASIS.SIMULATED)
  assert.equal(g.disclaimer, DISCLAIMER_SIMULATED)
  assert.deepEqual([...g.floors], [0, 1])
  for (const src of hospital.EDGES) {
    const e = g.getEdge(src.id)
    for (const k of ['a', 'b', 'kind', 'length', 'width', 'stepFree', 'seating', 'crowd', 'approved']) {
      assert.equal(e[k], src[k], `${src.id}.${k}`)
    }
    assert.equal(e.confirmed, false, `${src.id} must not be confirmed`)
    assert.equal(e.provenance, 'mock')
    for (const f of ['existence', 'length', 'width', 'stepFree', 'seating', 'crowd', 'approved']) {
      assert.ok(e.simulated.includes(f), `${src.id} should list ${f} as simulated`)
    }
  }
  assert.deepEqual(g.destinations, [])
})

test('maps: dypatil-demo has the approved two-floor demo graph, all unconfirmed', () => {
  const g = getGraph('dypatil-demo')
  assert.equal(g.nodes.length, 17)
  assert.equal(g.edges.length, 19)
  assert.equal(g.assets.length, 5)
  assert.equal(g.basis, BASIS.SIMULATED)
  assert.equal(g.physicallyVerified, false)
  assert.equal(g.disclaimer, DISCLAIMER_SIMULATED)
  assert.deepEqual([...g.floors], [1, 2])
  for (const e of g.edges) {
    assert.equal(e.confirmed, false, e.id)
    assert.ok(e.simulated.includes('approved'), e.id)
    assert.ok(['plan', 'plan-estimated', 'simulated'].includes(e.provenance), e.id)
  }
  assert.deepEqual(g.destinations.map((d) => d.node), ['p1_lobby', 'p1_east', 'p2_east'])
  for (const d of g.destinations) assert.equal(d.provisional, true)
  assert.equal(g.meta.physicallyVerified, false)
  assert.equal(g.getEdge('lift').provenance, 'simulated')
  assert.equal(g.getEdge('stairs').stepFree, false)
})

test('maps: adapters are read-only. The source data files are never changed or shared', () => {
  assert.equal(snapshot(), BEFORE, 'a source data file was modified when the maps were first built')
  assert.equal(Object.isFrozen(hospital.NODES), false)
  assert.equal(Object.isFrozen(dyp.EDGES), false)

  for (const { id } of listMaps()) {
    const g = getGraph(id)
    // exercise lookups and try to tamper with the graph
    g.nodes.forEach((n) => g.getNode(n.id))
    g.edges.forEach((e) => { g.edgesOf(e.a); g.getAssetForEdge(e.id) })
    assert.throws(() => { g.nodes[0].floor = 99 }, TypeError)
    assert.throws(() => { g.edges[0].approved = false }, TypeError)
    assert.throws(() => { g.assets.push({}) }, TypeError)
  }

  assert.equal(snapshot(), BEFORE, 'a source data file was modified')
  assert.equal(Object.isFrozen(hospital.NODES), false, 'adapter froze a source array')
  assert.equal(Object.isFrozen(hospital.NODES[0]), false, 'adapter froze a source node')
  assert.equal(Object.isFrozen(dyp.EDGES[0]), false, 'adapter froze a source edge')

  const h = getGraph('hospital-mock')
  const d = getGraph('dypatil-demo')
  assert.notEqual(h.nodes[0], hospital.NODES[0])
  assert.notEqual(h.edges[0], hospital.EDGES[0])
  assert.notEqual(d.nodes[0], dyp.NODES[0])
  assert.notEqual(d.edges[0], dyp.EDGES[0])
  assert.notEqual(d.edges[0].path, dyp.EDGES[0].path)
})
