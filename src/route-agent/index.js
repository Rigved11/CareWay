// Public entry point of the route-agent module. Integrators import from here only.
// (Foundation: policy, contract validators and read-only maps. Verifier: verifyRoute. Planner and pipeline follow in R3-R5.)

export { ASSUMPTIONS, BASIS, DISCLAIMER_SIMULATED, createPolicy, assumptionsFor } from './policy.js'
export { NEED_KEYS, validateNeeds, validateRequest, validateConditions, validateRouteShape, validateNow } from './contract.js'
export { createGraph, validateMap } from './map/graph.js'
export { getGraph, listMaps } from './map/maps.js'
export { verifyRoute, VERDICT, CHECK_IDS } from './verifier/verifier.js'
