// Read-only adapters that expose the existing map data files to the route-agent module.
//
// The data files (src/data/hospital.js, src/data/dypatil.js) are imported by name and COPIED. They are never modified,
// never frozen, and never shared with the graphs built here. applyDirectory (which mutates hospital data) is not used.

import { NODES as H_NODES, EDGES as H_EDGES, ASSET_DEFS as H_ASSETS } from '../../data/hospital.js'
import {
  NODES as D_NODES, EDGES as D_EDGES, ASSET_DEFS as D_ASSETS, MAP_META as D_META, DEMO_DESTINATIONS as D_DEST,
} from '../../data/dypatil.js'
import { createGraph, validateMap } from './graph.js'
import { BASIS, DISCLAIMER_SIMULATED } from '../policy.js'

// The legacy mock map has no provenance fields. Everything in it is mock data, so it is marked as such.
const ALL_MOCK_FIELDS = ['existence', 'length', 'width', 'stepFree', 'seating', 'crowd', 'approved']

function hospitalMock() {
  return {
    id: 'hospital-mock',
    name: 'Mock hospital (ground and first floor)',
    basis: BASIS.SIMULATED,
    physicallyVerified: false,
    disclaimer: DISCLAIMER_SIMULATED,
    nodes: H_NODES,
    edges: H_EDGES.map((e) => ({ ...e, confirmed: false, provenance: 'mock', simulated: [...ALL_MOCK_FIELDS] })),
    assets: H_ASSETS,
    destinations: [],
  }
}

function dypatilDemo() {
  return {
    id: 'dypatil-demo',
    name: D_META.name,
    basis: BASIS.SIMULATED,
    physicallyVerified: D_META.physicallyVerified,
    disclaimer: DISCLAIMER_SIMULATED,
    meta: D_META,
    nodes: D_NODES,
    edges: D_EDGES,
    assets: D_ASSETS,
    destinations: D_DEST,
  }
}

const BUILDERS = new Map([
  ['hospital-mock', hospitalMock],
  ['dypatil-demo', dypatilDemo],
])
const cache = new Map()

/** The read-only graph for a registered map id, or null for an unknown id. Throws if a registered map is invalid. */
export function getGraph(mapId) {
  if (typeof mapId !== 'string' || !BUILDERS.has(mapId)) return null
  if (!cache.has(mapId)) {
    const graph = createGraph(BUILDERS.get(mapId)())
    const check = validateMap(graph)
    if (!check.ok) throw new Error(`map "${mapId}" failed validation: ${check.errors.map((e) => e.code).join(', ')}`)
    cache.set(mapId, graph)
  }
  return cache.get(mapId)
}

/** Summary of every registered map. */
export function listMaps() {
  return [...BUILDERS.keys()].map((id) => {
    const g = getGraph(id)
    return Object.freeze({ id: g.id, name: g.name, basis: g.basis, physicallyVerified: g.physicallyVerified })
  })
}
