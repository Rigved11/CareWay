// Read-only map graph and map validation.
//
// createGraph copies the raw map data, freezes the copy, and indexes it with Maps (never plain objects), so ids such as
// "constructor" or "__proto__" can never be mistaken for real nodes. validateMap reports every structural problem it finds.
// Nothing here knows about routing rules, accessibility needs or live conditions.

import { isPlainObject, deepClone, deepFreeze } from '../util.js'
import { BASIS } from '../policy.js'

export const EDGE_KINDS = Object.freeze(['corridor', 'lift', 'stairs'])
export const PROVENANCE = Object.freeze(['plan', 'plan-estimated', 'simulated', 'mock'])

const EMPTY = Object.freeze([])
const asList = (v) => (Array.isArray(v) ? v : [])
// How a list arrived: a real array, absent, or something else. validateMap uses this so that a missing or malformed list
// is reported, never quietly treated as a valid empty one.
const shapeOf = (v) => (Array.isArray(v) ? 'array' : v === undefined || v === null ? 'missing' : 'not_array')
const isId = (v) => typeof v === 'string' && v.length > 0
const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

/** Build a frozen, indexed copy of a raw map. Throws TypeError only if the input is not plain JSON-like data. */
export function createGraph(raw) {
  if (!isPlainObject(raw)) throw new TypeError('createGraph: map must be a plain object')
  const m = deepClone(raw)
  const nodes = asList(m.nodes)
  const edges = asList(m.edges)
  const assets = asList(m.assets)
  const destinations = asList(m.destinations)
  const shape = { nodes: shapeOf(m.nodes), edges: shapeOf(m.edges), assets: shapeOf(m.assets), destinations: shapeOf(m.destinations) }

  const nodeMap = new Map()
  const edgeMap = new Map()
  const assetMap = new Map()
  const assetByEdge = new Map()
  const adjacency = new Map()

  for (const n of nodes) if (isPlainObject(n) && isId(n.id) && !nodeMap.has(n.id)) nodeMap.set(n.id, n)
  for (const e of edges) if (isPlainObject(e) && isId(e.id) && !edgeMap.has(e.id)) edgeMap.set(e.id, e)
  for (const a of assets) {
    if (!isPlainObject(a)) continue
    if (isId(a.id) && !assetMap.has(a.id)) assetMap.set(a.id, a)
    if (isId(a.edgeId) && !assetByEdge.has(a.edgeId)) assetByEdge.set(a.edgeId, a)
  }
  for (const e of edgeMap.values()) {
    for (const end of e.a === e.b ? [e.a] : [e.a, e.b]) {
      if (!nodeMap.has(end)) continue
      if (!adjacency.has(end)) adjacency.set(end, [])
      adjacency.get(end).push(e)
    }
  }
  for (const list of adjacency.values()) Object.freeze(list)

  const floors = [...new Set(nodes.filter((n) => isPlainObject(n) && isNum(n.floor)).map((n) => n.floor))].sort((x, y) => x - y)

  const graph = {
    id: m.id,
    name: m.name,
    basis: m.basis,
    physicallyVerified: m.physicallyVerified,
    disclaimer: m.disclaimer,
    meta: m.meta,
    floors,
    shape,
    nodes,
    edges,
    assets,
    destinations,
    hasNode: (id) => nodeMap.has(id),
    getNode: (id) => nodeMap.get(id),
    hasEdge: (id) => edgeMap.has(id),
    getEdge: (id) => edgeMap.get(id),
    getAsset: (id) => assetMap.get(id),
    getAssetForEdge: (edgeId) => assetByEdge.get(edgeId),
    edgesOf: (nodeId) => adjacency.get(nodeId) ?? EMPTY,
    otherEnd: (edge, nodeId) => (edge.a === nodeId ? edge.b : edge.b === nodeId ? edge.a : undefined),
  }
  return deepFreeze(graph)
}

/** Check a graph against the structural rules every map must satisfy. Returns { ok, errors: [{ code, message, ... }] }. */
export function validateMap(graph) {
  if (!graph || typeof graph !== 'object' || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges) ||
      typeof graph.getNode !== 'function' || !isPlainObject(graph.shape)) {
    return { ok: false, errors: [{ code: 'not_a_graph', message: 'validateMap needs a graph built by createGraph' }] }
  }
  const errors = []
  const add = (code, message, extra = {}) => errors.push({ code, message, ...extra })

  // Map level
  if (!isId(graph.id)) add('map_bad_id', 'map id must be a non-empty string')
  if (!Object.values(BASIS).includes(graph.basis)) add('map_bad_basis', `map basis must be one of ${Object.values(BASIS).join(', ')}`)
  if (typeof graph.physicallyVerified !== 'boolean') add('map_bad_verified', 'physicallyVerified must be true or false')

  // Required lists: nodes and edges must be real, non-empty arrays. assets and destinations are optional, but if present must be arrays.
  for (const key of ['nodes', 'edges']) {
    const kind = graph.shape[key]
    if (kind === 'missing') add(`${key}_missing`, `the map has no ${key} list`)
    else if (kind === 'not_array') add(`${key}_not_array`, `the map's ${key} must be a list`)
    else if (graph[key].length === 0) add(`${key}_empty`, `the map's ${key} list is empty`)
  }
  for (const key of ['assets', 'destinations']) {
    if (graph.shape[key] === 'not_array') add(`${key}_not_array`, `the map's ${key} must be a list when present`)
  }

  // Nodes
  const seenNodes = new Set()
  const floorOf = new Map()
  for (const n of graph.nodes) {
    if (!isPlainObject(n)) { add('bad_entry', 'a node entry is not an object'); continue }
    if (!isId(n.id)) add('bad_id', 'a node id must be a non-empty string', { kind: 'node' })
    else if (seenNodes.has(n.id)) add('duplicate_node_id', `duplicate node id "${n.id}"`, { id: n.id })
    else seenNodes.add(n.id)
    if (!isNum(n.floor)) add('bad_floor', `node "${n.id}" needs a numeric floor`, { id: n.id })
    else if (isId(n.id) && !floorOf.has(n.id)) floorOf.set(n.id, n.floor)
    if (!isNum(n.x) || !isNum(n.y)) add('bad_position', `node "${n.id}" needs numeric x and y`, { id: n.id })
  }

  // Edges
  const seenEdges = new Set()
  for (const e of graph.edges) {
    if (!isPlainObject(e)) { add('bad_entry', 'an edge entry is not an object'); continue }
    const id = e.id
    if (!isId(id)) add('bad_id', 'an edge id must be a non-empty string', { kind: 'edge' })
    else if (seenEdges.has(id)) add('duplicate_edge_id', `duplicate edge id "${id}"`, { id })
    else seenEdges.add(id)

    if (!EDGE_KINDS.includes(e.kind)) add('bad_kind', `edge "${id}" has unknown kind "${e.kind}"`, { id })

    let endsKnown = true
    for (const end of [e.a, e.b]) {
      if (!seenNodes.has(end)) { add('edge_unknown_node', `edge "${id}" ends at unknown node "${end}"`, { id }); endsKnown = false }
    }
    if (endsKnown && e.a === e.b) add('self_loop', `edge "${id}" starts and ends at the same node`, { id })
    if (endsKnown && floorOf.has(e.a) && floorOf.has(e.b)) {
      const same = floorOf.get(e.a) === floorOf.get(e.b)
      if (e.kind === 'corridor' && !same) add('corridor_crosses_floors', `corridor "${id}" joins two different floors`, { id })
      if ((e.kind === 'lift' || e.kind === 'stairs') && same) add('link_same_floor', `${e.kind} "${id}" joins nodes on the same floor`, { id })
    }
    if (e.kind === 'stairs' && e.stepFree === true) add('stairs_step_free', `stairs "${id}" must not be marked step-free`, { id })

    if (!isNum(e.length) || e.length <= 0) add('bad_length', `edge "${id}" needs a positive numeric length`, { id })
    if (!isNum(e.width) || e.width <= 0) add('bad_width', `edge "${id}" needs a positive numeric width`, { id })
    for (const flag of ['approved', 'stepFree', 'seating']) {
      if (typeof e[flag] !== 'boolean') add('bad_flag', `edge "${id}": ${flag} must be true or false`, { id, field: flag })
    }
    if (!isNum(e.crowd) || e.crowd < 0) add('bad_crowd', `edge "${id}" needs a numeric crowd >= 0`, { id })
    if (e.path !== undefined) {
      const ok = Array.isArray(e.path) && e.path.length >= 2 &&
        e.path.every((p) => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]))
      if (!ok) add('bad_path', `edge "${id}" has a malformed path`, { id })
    }

    if (typeof e.confirmed !== 'boolean') add('bad_confirmed', `edge "${id}": confirmed must be true or false`, { id })
    if (!PROVENANCE.includes(e.provenance)) add('bad_provenance', `edge "${id}" has unknown provenance "${e.provenance}"`, { id })
    const simOk = Array.isArray(e.simulated) && e.simulated.every((s) => typeof s === 'string')
    if (!simOk) add('bad_simulated_list', `edge "${id}": simulated must be a list of field names`, { id })
    else if (e.confirmed === true && e.simulated.length > 0) {
      add('confirmed_but_simulated', `edge "${id}" is confirmed but still lists simulated fields`, { id })
    }
  }

  // Assets (things the demo or a live feed can close)
  const seenAssets = new Set()
  const assetEdges = new Set()
  for (const a of graph.assets) {
    if (!isPlainObject(a)) { add('bad_entry', 'an asset entry is not an object'); continue }
    if (!isId(a.id)) add('bad_id', 'an asset id must be a non-empty string', { kind: 'asset' })
    else if (seenAssets.has(a.id)) add('duplicate_asset_id', `duplicate asset id "${a.id}"`, { id: a.id })
    else seenAssets.add(a.id)
    if (!seenEdges.has(a.edgeId)) add('asset_unknown_edge', `asset "${a.id}" points at unknown edge "${a.edgeId}"`, { id: a.id })
    else if (assetEdges.has(a.edgeId)) add('duplicate_asset_edge', `more than one asset is attached to edge "${a.edgeId}"`, { id: a.id })
    else assetEdges.add(a.edgeId)
  }

  // Destinations (named places a request can ask for)
  const seenDestinations = new Set()
  for (const d of graph.destinations) {
    if (!isPlainObject(d)) { add('destination_bad_entry', 'a destination entry is not an object'); continue }
    if (!isId(d.id)) add('destination_bad_id', 'a destination id must be a non-empty string')
    else if (seenDestinations.has(d.id)) add('duplicate_destination_id', `duplicate destination id "${d.id}"`, { id: d.id })
    else seenDestinations.add(d.id)
    if (!isId(d.node) || !seenNodes.has(d.node)) {
      add('destination_unknown_node', `destination "${d.id}" points at unknown node "${d.node}"`, { id: d.id })
    } else if (d.floor !== undefined && (!isNum(d.floor) || d.floor !== floorOf.get(d.node))) {
      add('destination_floor_mismatch', `destination "${d.id}" says floor ${String(d.floor)} but its node is on floor ${floorOf.get(d.node)}`, { id: d.id })
    }
    if (!isId(d.label)) add('destination_bad_label', `destination "${d.id}" needs a non-empty label`, { id: d.id })
    if (d.provisional !== undefined && typeof d.provisional !== 'boolean') {
      add('destination_bad_flag', `destination "${d.id}": provisional must be true or false`, { id: d.id })
    }
  }

  // Each floor must be connected using only that floor's own corridors
  for (const floor of graph.floors) {
    const ids = [...floorOf].filter(([, f]) => f === floor).map(([id]) => id)
    const onFloor = new Set(ids)
    const usable = graph.edges.filter((e) => isPlainObject(e) && e.kind === 'corridor' && onFloor.has(e.a) && onFloor.has(e.b))
    const seen = new Set([ids[0]])
    const queue = [ids[0]]
    while (queue.length) {
      const u = queue.pop()
      for (const e of usable) {
        const v = e.a === u ? e.b : e.b === u ? e.a : undefined
        if (v !== undefined && !seen.has(v)) { seen.add(v); queue.push(v) }
      }
    }
    const missing = ids.filter((id) => !seen.has(id))
    if (missing.length) add('floor_disconnected', `floor ${floor}: nodes not reachable by corridor: ${missing.join(', ')}`, { floor, ids: missing })
  }

  if (graph.basis === BASIS.CONFIRMED && graph.edges.some((e) => isPlainObject(e) && e.confirmed !== true)) {
    add('confirmed_basis_mismatch', 'a map with basis "confirmed-data" must have every edge confirmed')
  }

  return { ok: errors.length === 0, errors }
}
