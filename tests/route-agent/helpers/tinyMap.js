import { createGraph } from '../../../src/route-agent/map/graph.js'
// A tiny, valid, hand-built raw map for tests. Returns a FRESH object each call so tests can break it safely.
const ALL = ['length', 'width', 'stepFree', 'seating', 'crowd', 'approved']

const edge = (id, a, b, kind, extra = {}) => ({
  id, a, b, kind, nameKey: id,
  length: 10, width: 180, stepFree: kind !== 'stairs', seating: false, crowd: 0, approved: true,
  confirmed: false, provenance: 'simulated', simulated: [...ALL],
  ...extra,
})

export const tinyRaw = () => ({
  id: 'tiny',
  name: 'Tiny test map',
  basis: 'simulated-demo-data',
  physicallyVerified: false,
  nodes: [
    { id: 'a', floor: 1, x: 0, y: 0 },
    { id: 'b', floor: 1, x: 10, y: 0 },
    { id: 'c', floor: 2, x: 10, y: 0 },
    { id: 'd', floor: 2, x: 0, y: 0 },
  ],
  edges: [
    edge('ab', 'a', 'b', 'corridor'),
    edge('cd', 'c', 'd', 'corridor'),
    edge('lift', 'b', 'c', 'lift'),
    edge('stairs', 'a', 'd', 'stairs'),
  ],
  assets: [{ id: 'lift', edgeId: 'lift', kind: 'lift', nameKey: 'lift' }],
})

// ---------- helpers added for the Verifier tests ----------

/** A frozen graph built from the tiny map, optionally broken by `mutate(raw)` first. */
export const tinyGraph = (mutate) => {
  const raw = tinyRaw()
  if (mutate) mutate(raw)
  return createGraph(raw)
}

/** A tiny map whose every edge is physically confirmed (so it may claim basis "confirmed-data"). */
export const confirmedRaw = () => {
  const raw = tinyRaw()
  raw.basis = 'confirmed-data'
  raw.physicallyVerified = true
  for (const e of raw.edges) { e.confirmed = true; e.provenance = 'plan'; e.simulated = [] }
  return raw
}

/** One floor with a triangle (ab, bc, ca) and a tail (ad): lets a route revisit a node without repeating an edge. */
export const loopyRaw = () => {
  const e = (id, a, b) => ({
    id, a, b, kind: 'corridor', nameKey: id, length: 10, width: 180, stepFree: true, seating: false, crowd: 0, approved: true,
    confirmed: false, provenance: 'simulated', simulated: ['length', 'width', 'stepFree', 'seating', 'crowd', 'approved'],
  })
  return {
    id: 'loopy', name: 'Loopy test map', basis: 'simulated-demo-data', physicallyVerified: false,
    nodes: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, floor: 1, x: i, y: 0 })),
    edges: [e('ab', 'a', 'b'), e('bc', 'b', 'c'), e('ca', 'c', 'a'), e('ad', 'a', 'd')],
    assets: [],
  }
}

/** Open, freshly verified conditions for every closable asset of a graph. `overrides` is { assetId: {...fields} }. */
export const liveConditions = (graph, now, overrides = {}) =>
  Object.fromEntries(graph.assets.map((a) => [a.id, {
    id: a.id, edgeId: a.edgeId, kind: a.kind, nameKey: a.nameKey,
    status: 'open', lastVerifiedAt: now, source: 'test', ...overrides[a.id],
  }]))
