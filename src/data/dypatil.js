// Two-floor DEMO map built from photographs of the D. Y. Patil Medical College Hospital (Pimpri) fire-escape plans.
//
// READ THIS BEFORE USING THE DATA
//  - Nothing here is physically verified. Every edge has `confirmed: false`.
//  - Only the corridor LAYOUT comes from the plan photographs. Positions are estimated by eye (pixels of the 1280x963 photos).
//  - All lengths, widths, step-free flags, seating, crowding, the lift and the stair link are SIMULATED demonstration data.
//  - `approved: true` means "usable in the simulated demo". It is NOT approval by the hospital.
//  - Closures are simulated by the demo, never read from a real building.
//
// Same shape as src/data/hospital.js so the routing engine can use it later, plus provenance fields.
// provenance: 'plan'           corridor layout read from the plan photograph
//             'plan-estimated' layout read from the photograph but the exact link is uncertain
//             'simulated'      invented for the demo (lift, stairs link)

export const MAP_META = {
  id: 'dypatil-demo-2floor',
  name: 'D. Y. Patil demo map (first and second floor)',
  basis: 'simulated-demo',
  physicallyVerified: false,
  image: { width: 1280, height: 963 },
  floors: [1, 2],
  disclaimer:
    'Simulated demonstration data. Layout estimated from floor-plan photographs. Not physically verified. Not a safety certification.',
}

/** SIMULATED scale: metres per photo pixel. Replace when a real dimension is known. */
export const SIM_METRES_PER_PX = 0.15

const N = (id, floor, x, y, type, label, basis = 'plan') => ({ id, floor, x, y, type, label, basis })

export const NODES = [
  // First floor
  N('p1_porch', 1, 540, 800, 'door', 'Main porch entrance'),
  N('p1_lobby', 1, 482, 600, 'room', 'Central lobby (large hall south of the junction, provisional)', 'plan-estimated'),
  N('p1_jS', 1, 482, 522, 'junction', 'Spine and lower corridor junction'),
  N('p1_jN', 1, 540, 472, 'junction', 'Lift lobby front junction'),
  N('p1_lift', 1, 540, 448, 'lift', 'Central lift lobby (lift simulated)', 'simulated'),
  N('p1_eu', 1, 860, 427, 'junction', 'East end of upper corridor'),
  N('p1_el', 1, 860, 526, 'junction', 'East end of lower corridor'),
  N('p1_east', 1, 880, 476, 'room', 'East wing (provisional)', 'plan-estimated'),
  N('p1_stair', 1, 400, 496, 'stairs', 'Interior stair block'),
  // Second floor
  N('p2_lift', 2, 517, 545, 'lift', 'Central lift lobby (lift simulated)', 'simulated'),
  N('p2_jS', 2, 447, 596, 'junction', 'West lane and lower corridor junction'),
  N('p2_jNe', 2, 592, 487, 'junction', 'East lane and upper corridor junction'),
  N('p2_jSe', 2, 592, 596, 'junction', 'East lane and lower corridor junction'),
  N('p2_eu', 2, 870, 487, 'junction', 'East end of upper corridor'),
  N('p2_el', 2, 870, 596, 'junction', 'East end of lower corridor'),
  N('p2_east', 2, 880, 542, 'room', 'East wing (provisional)', 'plan-estimated'),
  N('p2_stair', 2, 372, 565, 'stairs', 'Interior stair block'),
]

const nodeIndex = Object.fromEntries(NODES.map((n) => [n.id, n]))
const straight = (a, b) => [[nodeIndex[a].x, nodeIndex[a].y], [nodeIndex[b].x, nodeIndex[b].y]]
const pathLength = (pts) => {
  let s = 0
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return s
}

const CORRIDOR_SIMULATED = ['length', 'width', 'stepFree', 'seating', 'crowd', 'approved']

// Builds one edge. Every attribute below is simulated; only the layout (existence and path) can come from the plan.
function edge(id, a, b, kind, nameKey, label, o = {}) {
  const path = o.path ?? straight(a, b)
  const simulatedLink = kind !== 'corridor'
  return {
    id, a, b, kind, nameKey, label, path,
    length: o.length ?? Math.max(1, Math.round(pathLength(path) * SIM_METRES_PER_PX)),
    width: o.width ?? 180,
    stepFree: kind !== 'stairs',
    seating: false,
    crowd: 0,
    approved: true, // demo approval only, see header
    confirmed: false, // never physically verified
    provenance: simulatedLink ? 'simulated' : o.uncertain ? 'plan-estimated' : 'plan',
    simulated: simulatedLink ? ['existence', ...CORRIDOR_SIMULATED] : CORRIDOR_SIMULATED,
  }
}

const U = { uncertain: true }

export const EDGES = [
  // First floor
  edge('e1_porch_lobby', 'p1_porch', 'p1_lobby', 'corridor', 'spine', 'Spine from the porch', { ...U, path: [[540, 800], [490, 785], [482, 745], [482, 600]] }),
  edge('e1_lobby_jS', 'p1_lobby', 'p1_jS', 'corridor', 'spine', 'Spine to the lower corridor'),
  edge('e1_jS_jN', 'p1_jS', 'p1_jN', 'corridor', 'spine', 'Spine to the lift lobby', { path: [[482, 522], [482, 472], [540, 472]] }),
  edge('e1_jN_lift', 'p1_jN', 'p1_lift', 'corridor', 'core', 'Lift lobby approach'),
  edge('e1_jN_eu', 'p1_jN', 'p1_eu', 'corridor', 'upper1', 'First-floor upper corridor', { path: [[540, 472], [600, 472], [600, 427], [860, 427]] }),
  edge('e1_jS_el', 'p1_jS', 'p1_el', 'corridor', 'lower1', 'First-floor lower corridor', { path: [[482, 522], [600, 524], [860, 526]] }),
  edge('e1_eu_east', 'p1_eu', 'p1_east', 'corridor', 'wing', 'East wing link (upper)', { ...U, path: [[860, 427], [880, 445], [880, 476]] }),
  edge('e1_el_east', 'p1_el', 'p1_east', 'corridor', 'wing', 'East wing link (lower)', { ...U, path: [[860, 526], [880, 505], [880, 476]] }),
  edge('e1_jS_stair', 'p1_jS', 'p1_stair', 'corridor', 'core', 'Approach to the stair block', { path: [[482, 522], [400, 520], [400, 496]] }),

  // Between floors: both are simulated links
  edge('lift', 'p1_lift', 'p2_lift', 'lift', 'lift', 'Central lift (simulated)', { length: 6, width: 110 }),
  edge('stairs', 'p1_stair', 'p2_stair', 'stairs', 'stairs', 'Interior stairs (link inferred)', { length: 14, width: 120 }),

  // Second floor
  edge('e2_lift_jS', 'p2_lift', 'p2_jS', 'corridor', 'core', 'Lift lobby to west lane', { ...U, path: [[517, 545], [447, 545], [447, 596]] }),
  edge('e2_lift_jNe', 'p2_lift', 'p2_jNe', 'corridor', 'core', 'Lift lobby to east lane (north)', { ...U, path: [[517, 545], [592, 545], [592, 487]] }),
  edge('e2_lift_jSe', 'p2_lift', 'p2_jSe', 'corridor', 'core', 'Lift lobby to east lane (south)', { ...U, path: [[517, 545], [592, 545], [592, 596]] }),
  edge('e2_jNe_eu', 'p2_jNe', 'p2_eu', 'corridor', 'upper2', 'Second-floor upper corridor'),
  edge('e2_jSe_el', 'p2_jSe', 'p2_el', 'corridor', 'lower2', 'Second-floor lower corridor'),
  edge('e2_eu_east', 'p2_eu', 'p2_east', 'corridor', 'wing', 'East wing link (upper)', { ...U, path: [[870, 487], [880, 505], [880, 542]] }),
  edge('e2_el_east', 'p2_el', 'p2_east', 'corridor', 'wing', 'East wing link (lower)', { ...U, path: [[870, 596], [880, 570], [880, 542]] }),
  edge('e2_jS_stair', 'p2_jS', 'p2_stair', 'corridor', 'core', 'Approach to the stair block', { path: [[447, 596], [372, 596], [372, 565]] }),
]

// Assets the demo can close. The Verifier reads status and lastVerifiedAt from `conditions`, keyed by these ids.
export const ASSET_DEFS = [
  { id: 'lift', edgeId: 'lift', kind: 'lift', nameKey: 'lift', label: 'Central lift (simulated)' },
  { id: 'c1l', edgeId: 'e1_jS_el', kind: 'corridor', nameKey: 'lower1', label: 'First-floor lower corridor' },
  { id: 'c1u', edgeId: 'e1_jN_eu', kind: 'corridor', nameKey: 'upper1', label: 'First-floor upper corridor' },
  { id: 'c2u', edgeId: 'e2_jNe_eu', kind: 'corridor', nameKey: 'upper2', label: 'Second-floor upper corridor' },
  { id: 'c2l', edgeId: 'e2_jSe_el', kind: 'corridor', nameKey: 'lower2', label: 'Second-floor lower corridor' },
]

export const DEMO_START = 'p1_porch'

// Provisional labels only. They are not confirmed department names.
export const DEMO_DESTINATIONS = [
  { id: 'lobby1', node: 'p1_lobby', floor: 1, label: 'First-floor central lobby', provisional: true },
  { id: 'east1', node: 'p1_east', floor: 1, label: 'First-floor east wing', provisional: true },
  { id: 'east2', node: 'p2_east', floor: 2, label: 'Second-floor east wing', provisional: true },
]

export const nodeById = nodeIndex
export const edgeById = Object.fromEntries(EDGES.map((e) => [e.id, e]))
export const assetByEdge = Object.fromEntries(ASSET_DEFS.map((a) => [a.edgeId, a]))
export const assetById = Object.fromEntries(ASSET_DEFS.map((a) => [a.id, a]))
