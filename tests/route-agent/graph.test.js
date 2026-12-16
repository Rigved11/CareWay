import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGraph, validateMap } from '../../src/route-agent/map/graph.js'
import { tinyRaw } from './helpers/tinyMap.js'

const has = (result, code) => result.errors.some((e) => e.code === code)

test('graph: a valid tiny map passes validateMap', () => {
  const r = validateMap(createGraph(tinyRaw()))
  assert.deepEqual(r.errors, [])
  assert.equal(r.ok, true)
})

test('graph: lookups work and are read-only', () => {
  const g = createGraph(tinyRaw())
  assert.equal(g.id, 'tiny')
  assert.deepEqual([...g.floors], [1, 2])
  assert.equal(g.nodes.length, 4)
  assert.equal(g.getNode('a').floor, 1)
  assert.equal(g.hasNode('d'), true)
  assert.equal(g.hasNode('zzz'), false)
  assert.equal(g.getEdge('lift').kind, 'lift')
  assert.equal(g.hasEdge('stairs'), true)
  assert.equal(g.getAsset('lift').edgeId, 'lift')
  assert.equal(g.getAssetForEdge('lift').id, 'lift')
  assert.equal(g.getAssetForEdge('ab'), undefined)
  assert.deepEqual(g.edgesOf('b').map((e) => e.id).sort(), ['ab', 'lift'])
  assert.deepEqual(g.edgesOf('nope'), [])
  assert.equal(g.otherEnd(g.getEdge('ab'), 'a'), 'b')
  assert.equal(g.otherEnd(g.getEdge('ab'), 'b'), 'a')
  assert.equal(g.otherEnd(g.getEdge('ab'), 'c'), undefined)
  assert.throws(() => { g.nodes.push({}) }, TypeError)
  assert.throws(() => { g.nodes[0].x = 1 }, TypeError)
  assert.throws(() => { g.edges[0].simulated.push('x') }, TypeError)
  assert.throws(() => { g.getNode('a').floor = 9 }, TypeError)
  assert.throws(() => { g.edgesOf('b').push({}) }, TypeError)
  assert.throws(() => { g.id = 'other' }, TypeError)
})

test('graph: the graph does not share data with the raw map it was built from', () => {
  const raw = tinyRaw()
  const g = createGraph(raw)
  raw.nodes[0].floor = 99
  raw.edges[0].length = 12345
  raw.nodes.push({ id: 'late', floor: 1, x: 0, y: 0 })
  assert.equal(g.getNode('a').floor, 1)
  assert.equal(g.getEdge('ab').length, 10)
  assert.equal(g.hasNode('late'), false)
})

test('graph: ids such as constructor or __proto__ are NOT silently known', () => {
  const g = createGraph(tinyRaw())
  for (const id of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
    assert.equal(g.hasNode(id), false, `node ${id}`)
    assert.equal(g.getNode(id), undefined, `node ${id}`)
    assert.equal(g.hasEdge(id), false, `edge ${id}`)
    assert.equal(g.getEdge(id), undefined, `edge ${id}`)
    assert.equal(g.getAsset(id), undefined, `asset ${id}`)
    assert.deepEqual(g.edgesOf(id), [])
  }
})

test('graph: a node that is really named __proto__ is still found correctly', () => {
  const raw = tinyRaw()
  raw.nodes.push({ id: '__proto__', floor: 1, x: 5, y: 5 })
  raw.edges.push({ ...raw.edges[0], id: 'edge_p', a: 'a', b: '__proto__' })
  const g = createGraph(raw)
  assert.equal(g.getNode('__proto__').x, 5)
  assert.deepEqual(g.edgesOf('__proto__').map((e) => e.id), ['edge_p'])
  assert.equal(validateMap(g).ok, true)
})

test('graph: createGraph rejects a non-object map but never throws on a defective one', () => {
  for (const bad of [undefined, null, 'map', 5, [], new Map()]) assert.throws(() => createGraph(bad), TypeError)
  const g = createGraph({})
  assert.equal(g.nodes.length, 0)
  assert.equal(validateMap(g).ok, false)
})

const DEFECTS = [
  ['duplicate node id', 'duplicate_node_id', (r) => { r.nodes.push({ ...r.nodes[0] }) }],
  ['duplicate edge id', 'duplicate_edge_id', (r) => { r.edges.push({ ...r.edges[0] }) }],
  ['duplicate asset id', 'duplicate_asset_id', (r) => { r.assets.push({ ...r.assets[0] }) }],
  ['null node entry', 'bad_entry', (r) => { r.nodes.push(null) }],
  ['non-object edge entry', 'bad_entry', (r) => { r.edges.push('ab') }],
  ['array asset entry', 'bad_entry', (r) => { r.assets.push([]) }],
  ['empty node id', 'bad_id', (r) => { r.nodes[0].id = '' }],
  ['non-string edge id', 'bad_id', (r) => { r.edges[0].id = 7 }],
  ['edge to an unknown node', 'edge_unknown_node', (r) => { r.edges[0].b = 'zzz' }],
  ['edge from an unknown node', 'edge_unknown_node', (r) => { r.edges[0].a = 'zzz' }],
  ['self loop', 'self_loop', (r) => { r.edges[0].b = 'a' }],
  ['unknown edge kind', 'bad_kind', (r) => { r.edges[0].kind = 'tunnel' }],
  ['corridor crossing floors', 'corridor_crosses_floors', (r) => { r.edges[0].b = 'c' }],
  ['lift on a single floor', 'link_same_floor', (r) => { r.edges[2].a = 'd' }],
  ['stairs on a single floor', 'link_same_floor', (r) => { r.edges[3].b = 'b' }],
  ['stairs marked step-free', 'stairs_step_free', (r) => { r.edges[3].stepFree = true }],
  ['zero length', 'bad_length', (r) => { r.edges[0].length = 0 }],
  ['NaN length', 'bad_length', (r) => { r.edges[0].length = NaN }],
  ['string length', 'bad_length', (r) => { r.edges[0].length = '10' }],
  ['negative width', 'bad_width', (r) => { r.edges[0].width = -5 }],
  ['non-boolean approved', 'bad_flag', (r) => { r.edges[0].approved = 'yes' }],
  ['non-boolean stepFree', 'bad_flag', (r) => { r.edges[0].stepFree = 1 }],
  ['non-boolean seating', 'bad_flag', (r) => { r.edges[0].seating = undefined }],
  ['negative crowd', 'bad_crowd', (r) => { r.edges[0].crowd = -1 }],
  ['malformed path', 'bad_path', (r) => { r.edges[0].path = [[0, 0]] }],
  ['non-numeric path point', 'bad_path', (r) => { r.edges[0].path = [[0, 0], ['x', 1]] }],
  ['non-boolean confirmed', 'bad_confirmed', (r) => { r.edges[0].confirmed = 'no' }],
  ['unknown provenance', 'bad_provenance', (r) => { r.edges[0].provenance = 'guess' }],
  ['simulated list not an array', 'bad_simulated_list', (r) => { r.edges[0].simulated = 'length' }],
  ['simulated list with a non-string', 'bad_simulated_list', (r) => { r.edges[0].simulated = ['length', 3] }],
  ['confirmed edge that still lists simulated fields', 'confirmed_but_simulated', (r) => { r.edges[0].confirmed = true }],
  ['non-numeric floor', 'bad_floor', (r) => { r.nodes[0].floor = 'one' }],
  ['NaN position', 'bad_position', (r) => { r.nodes[0].x = NaN }],
  ['missing position', 'bad_position', (r) => { delete r.nodes[0].y }],
  ['asset on an unknown edge', 'asset_unknown_edge', (r) => { r.assets[0].edgeId = 'nope' }],
  ['two assets on one edge', 'duplicate_asset_edge', (r) => { r.assets.push({ id: 'lift_b', edgeId: 'lift', kind: 'lift', nameKey: 'x' }) }],
  ['floor split in two', 'floor_disconnected', (r) => { r.nodes.push({ id: 'e', floor: 1, x: 5, y: 5 }) }],
  ['floor only joined through another floor', 'floor_disconnected', (r) => { r.edges.shift() }],
  ['empty map id', 'map_bad_id', (r) => { r.id = '' }],
  ['unknown basis', 'map_bad_basis', (r) => { r.basis = 'verified' }],
  ['non-boolean physicallyVerified', 'map_bad_verified', (r) => { r.physicallyVerified = 'no' }],
  ['confirmed-data basis with unconfirmed edges', 'confirmed_basis_mismatch', (r) => { r.basis = 'confirmed-data' }],
]

for (const [name, code, mutate] of DEFECTS) {
  test(`graph: validateMap catches: ${name}`, () => {
    const raw = tinyRaw()
    mutate(raw)
    const g = createGraph(raw) // must not throw
    const r = validateMap(g)
    assert.equal(r.ok, false)
    assert.ok(has(r, code), `expected ${code}, got ${r.errors.map((e) => e.code).join(', ')}`)
    for (const e of r.errors) assert.ok(typeof e.message === 'string' && e.message.length > 0)
  })
}

test('graph: a map whose edges are all confirmed may claim confirmed-data basis', () => {
  const raw = tinyRaw()
  raw.basis = 'confirmed-data'
  raw.physicallyVerified = true
  for (const e of raw.edges) { e.confirmed = true; e.provenance = 'plan'; e.simulated = [] }
  const r = validateMap(createGraph(raw))
  assert.deepEqual(r.errors, [])
})

test('graph: validateMap rejects something that is not a graph', () => {
  for (const bad of [undefined, null, {}, 'x', tinyRaw()]) {
    const r = validateMap(bad)
    assert.equal(r.ok, false)
    assert.ok(has(r, 'not_a_graph'))
  }
})

// ---------- Required structures must never silently become valid empty structures ----------

const STRUCTURE_DEFECTS = [
  ['nodes missing', 'nodes_missing', (r) => { delete r.nodes }],
  ['nodes null', 'nodes_missing', (r) => { r.nodes = null }],
  ['nodes an object', 'nodes_not_array', (r) => { r.nodes = {} }],
  ['nodes a string', 'nodes_not_array', (r) => { r.nodes = 'abc' }],
  ['nodes empty', 'nodes_empty', (r) => { r.nodes = []; r.edges = [] }],
  ['edges missing', 'edges_missing', (r) => { delete r.edges }],
  ['edges null', 'edges_missing', (r) => { r.edges = null }],
  ['edges an object', 'edges_not_array', (r) => { r.edges = {} }],
  ['edges a number', 'edges_not_array', (r) => { r.edges = 3 }],
  ['edges empty', 'edges_empty', (r) => { r.edges = [] }],
  ['assets present but not an array', 'assets_not_array', (r) => { r.assets = 'lift' }],
  ['assets an object', 'assets_not_array', (r) => { r.assets = {} }],
  ['destinations present but not an array', 'destinations_not_array', (r) => { r.destinations = 'lobby' }],
  ['destinations an object', 'destinations_not_array', (r) => { r.destinations = {} }],
]

for (const [name, code, mutate] of STRUCTURE_DEFECTS) {
  test(`graph: structure rule: ${name}`, () => {
    const raw = tinyRaw()
    mutate(raw)
    const g = createGraph(raw) // must not throw
    const r = validateMap(g)
    assert.equal(r.ok, false)
    assert.ok(has(r, code), `expected ${code}, got ${r.errors.map((e) => e.code).join(', ')}`)
  })
}

test('graph: the graph remembers whether each list really was an array, so a missing list is never "valid and empty"', () => {
  const raw = tinyRaw()
  delete raw.nodes
  raw.edges = 'x'
  raw.assets = []
  const g = createGraph(raw)
  assert.deepEqual({ ...g.shape }, { nodes: 'missing', edges: 'not_array', assets: 'array', destinations: 'missing' })
  assert.equal(g.nodes.length, 0)
  assert.equal(validateMap(g).ok, false)
})

test('graph: assets and destinations are optional, and an empty list is fine for them', () => {
  const noAssets = tinyRaw(); delete noAssets.assets
  assert.equal(validateMap(createGraph(noAssets)).ok, true)
  const empty = tinyRaw(); empty.assets = []; empty.destinations = []
  assert.equal(validateMap(createGraph(empty)).ok, true)
})

test('graph: validateMap rejects a graph object that lacks the structure record', () => {
  const g = { ...createGraph(tinyRaw()) } // a copy without freezing is still shaped like a graph
  delete g.shape
  const r = validateMap(g)
  assert.equal(r.ok, false)
  assert.ok(has(r, 'not_a_graph'))
})

// ---------- Destinations ----------

const withDestinations = (list) => { const r = tinyRaw(); r.destinations = list; return r }
const GOOD_DESTS = () => [
  { id: 'd1', node: 'a', floor: 1, label: 'Entrance hall', provisional: true },
  { id: 'd2', node: 'd', floor: 2, label: 'Upper hall' },
]

test('graph: valid destinations pass, including two destinations on one node and a missing floor', () => {
  assert.deepEqual(validateMap(createGraph(withDestinations(GOOD_DESTS()))).errors, [])
  const two = GOOD_DESTS(); two.push({ id: 'd3', node: 'a', label: 'Same node, other name' })
  assert.equal(validateMap(createGraph(withDestinations(two))).ok, true)
})

const DEST_DEFECTS = [
  ['null entry', 'destination_bad_entry', (l) => { l.push(null) }],
  ['string entry', 'destination_bad_entry', (l) => { l.push('d3') }],
  ['array entry', 'destination_bad_entry', (l) => { l.push([]) }],
  ['missing id', 'destination_bad_id', (l) => { delete l[0].id }],
  ['empty id', 'destination_bad_id', (l) => { l[0].id = '' }],
  ['numeric id', 'destination_bad_id', (l) => { l[0].id = 7 }],
  ['duplicate id', 'duplicate_destination_id', (l) => { l[1].id = 'd1' }],
  ['missing node', 'destination_unknown_node', (l) => { delete l[0].node }],
  ['unknown node', 'destination_unknown_node', (l) => { l[0].node = 'zzz' }],
  ['numeric node', 'destination_unknown_node', (l) => { l[0].node = 5 }],
  ['prototype-name node', 'destination_unknown_node', (l) => { l[0].node = '__proto__' }],
  ['missing label', 'destination_bad_label', (l) => { delete l[0].label }],
  ['empty label', 'destination_bad_label', (l) => { l[0].label = '' }],
  ['numeric label', 'destination_bad_label', (l) => { l[0].label = 9 }],
  ['floor disagrees with the node', 'destination_floor_mismatch', (l) => { l[0].floor = 2 }],
  ['non-numeric floor', 'destination_floor_mismatch', (l) => { l[0].floor = 'one' }],
  ['non-boolean provisional', 'destination_bad_flag', (l) => { l[0].provisional = 'yes' }],
]

for (const [name, code, mutate] of DEST_DEFECTS) {
  test(`graph: destination rule: ${name}`, () => {
    const list = GOOD_DESTS()
    mutate(list)
    const r = validateMap(createGraph(withDestinations(list)))
    assert.equal(r.ok, false)
    assert.ok(has(r, code), `expected ${code}, got ${r.errors.map((e) => e.code).join(', ')}`)
  })
}
