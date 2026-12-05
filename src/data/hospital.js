// Mock hospital graph: Ground + Floor 1. Same shape the backend "approved floor plan" JSON will use.
// Map coordinates are SVG units (viewBox 340 x 150 per floor). Lengths in metres, widths in cm.
export const FLOORS = [0, 1]

export const NODES = [
  { id: 'ent', floor: 0, x: 30, y: 75, type: 'door' },
  { id: 'rec', floor: 0, x: 100, y: 75, type: 'room' },
  { id: 'g_l1', floor: 0, x: 160, y: 75, type: 'lift' },
  { id: 'rad', floor: 0, x: 209, y: 75, type: 'room' },
  { id: 'g_l2', floor: 0, x: 262, y: 75, type: 'lift', through: true },
  { id: 'cas', floor: 0, x: 310, y: 75, type: 'room' },
  { id: 'f_ph', floor: 1, x: 50, y: 75, type: 'room' },
  { id: 'f_opd', floor: 1, x: 115, y: 75, type: 'room', through: true },
  { id: 'f_l1', floor: 1, x: 160, y: 75, type: 'lift' },
  { id: 'f_l2', floor: 1, x: 262, y: 75, type: 'lift', through: true },
  { id: 'f_ortho', floor: 1, x: 306, y: 75, type: 'room' },
]

// kind: corridor | lift | stairs. approved=false means staff-only (never used for visitors).
export const EDGES = [
  { id: 'g_ent_rec', a: 'ent', b: 'rec', kind: 'corridor', nameKey: 'a_main', length: 38, width: 180, stepFree: true, seating: false, crowd: 1, approved: true },
  { id: 'g_rec_l1', a: 'rec', b: 'g_l1', kind: 'corridor', nameKey: 'a_main', length: 33, width: 180, stepFree: true, seating: true, crowd: 1, approved: true },
  { id: 'g_l1_rad', a: 'g_l1', b: 'rad', kind: 'corridor', nameKey: 'a_main', length: 27, width: 170, stepFree: true, seating: false, crowd: 2, approved: true },
  { id: 'g_rad_l2', a: 'rad', b: 'g_l2', kind: 'corridor', nameKey: 'a_main', length: 31, width: 170, stepFree: true, seating: false, crowd: 1, approved: true },
  { id: 'g_l2_cas', a: 'g_l2', b: 'cas', kind: 'corridor', nameKey: 'a_main', length: 26, width: 190, stepFree: true, seating: false, crowd: 0, approved: true },
  { id: 'g_rad_cas_staff', a: 'rad', b: 'cas', kind: 'corridor', nameKey: 'a_staff', length: 22, width: 160, stepFree: true, seating: false, crowd: 0, approved: false, path: [[209, 75], [209, 112], [310, 112], [310, 75]] },
  { id: 'lift1', a: 'g_l1', b: 'f_l1', kind: 'lift', nameKey: 'a_lift1', length: 6, width: 110, stepFree: true, seating: false, crowd: 0, approved: true },
  { id: 'lift2', a: 'g_l2', b: 'f_l2', kind: 'lift', nameKey: 'a_lift2', length: 6, width: 110, stepFree: true, seating: false, crowd: 0, approved: true },
  { id: 'stairsA', a: 'rec', b: 'f_opd', kind: 'stairs', nameKey: 'a_stairs', length: 14, width: 120, stepFree: false, seating: false, crowd: 0, approved: true },
  { id: 'f_ph_opd', a: 'f_ph', b: 'f_opd', kind: 'corridor', nameKey: 'a_main', length: 36, width: 160, stepFree: true, seating: false, crowd: 1, approved: true },
  { id: 'f_opd_l1', a: 'f_opd', b: 'f_l1', kind: 'corridor', nameKey: 'a_main', length: 25, width: 160, stepFree: true, seating: true, crowd: 1, approved: true },
  { id: 'f_l1_l2', a: 'f_l1', b: 'f_l2', kind: 'corridor', nameKey: 'a_east', length: 56, width: 170, stepFree: true, seating: false, crowd: 0, approved: true },
  { id: 'f_l2_ortho', a: 'f_l2', b: 'f_ortho', kind: 'corridor', nameKey: 'a_east', length: 24, width: 170, stepFree: true, seating: false, crowd: 1, approved: true },
  { id: 'f_south', a: 'f_l1', b: 'f_ortho', kind: 'corridor', nameKey: 'a_south', length: 104, width: 150, stepFree: true, seating: false, crowd: 0, approved: true, path: [[160, 75], [160, 102], [306, 102], [306, 75]] },
]

// Live-status assets (lifts and closable corridors). The Verifier reads these.
export const ASSET_DEFS = [
  { id: 'lift1', edgeId: 'lift1', kind: 'lift', nameKey: 'a_lift1' },
  { id: 'lift2', edgeId: 'lift2', kind: 'lift', nameKey: 'a_lift2' },
  { id: 'east', edgeId: 'f_l2_ortho', kind: 'corridor', nameKey: 'a_east' },
  { id: 'south', edgeId: 'f_south', kind: 'corridor', nameKey: 'a_south' },
]

// Directory seed. The live directory is owned by the store (admin can add, edit and disable entries) and mirrored into the
// DESTINATIONS / destById registry below with applyDirectory(), so every screen keeps reading the same two exports.
const acc = (o) => ({ stepFreeEntrance: true, wheelchair: true, restroom: false, seating: false, note: '', ...o })
export const DEST_SEED = [
  { id: 'ortho', node: 'f_ortho', nameKey: 'd_ortho', floor: 1, icon: 'Bone', category: 'Clinic', enabled: true, access: acc({ restroom: true, seating: true, note: 'Reached by Lift 2 or the east corridor. Priority seating in the waiting area.' }) },
  { id: 'radio', node: 'rad', nameKey: 'd_radio', floor: 0, icon: 'ScanLine', category: 'Diagnostics', enabled: true, access: acc({ seating: true, note: 'Step-free entrance. Wheelchair-height reception counter.' }) },
  { id: 'pharm', node: 'f_ph', nameKey: 'd_pharm', floor: 1, icon: 'Pill', category: 'Pharmacy', enabled: true, access: acc({ restroom: true, note: 'Reached from Lift 1 along the main corridor.' }) },
  { id: 'rec', node: 'rec', nameKey: 'd_rec', floor: 0, icon: 'Receipt', category: 'Services', enabled: true, access: acc({ seating: true, note: 'Lowered counter section for wheelchair users.' }) },
  { id: 'cas', node: 'cas', nameKey: 'd_cas', floor: 0, icon: 'Cross', category: 'Emergency', enabled: true, locked: true, access: acc({ note: 'Always available. Emergency destination, cannot be disabled.' }) },
]
export const DESTINATIONS = DEST_SEED.map((d) => ({ ...d, access: { ...d.access } }))
export const START_NODES = ['ent', 'rec', 'rad']
export const CASUALTY_NODE = 'cas'

// Decorative rooms and lift boxes for the floor maps. label = i18n key (optional).
export const ROOMS = {
  0: [
    { x: 66, y: 14, w: 70, h: 42, node: 'rec', label: 'n_rec' },
    { x: 178, y: 14, w: 62, h: 42, node: 'rad', label: 'n_rad' },
    { x: 280, y: 14, w: 52, h: 42, node: 'cas', label: 'n_cas', tone: 'alert' },
    { x: 8, y: 96, w: 62, h: 42, node: 'ent', label: 'n_ent' },
    { x: 90, y: 96, w: 50, h: 36, label: 'r_restroom', muted: true },
    { x: 150, y: 96, w: 80, h: 36, label: 'r_seating', muted: true },
    { x: 240, y: 96, w: 92, h: 36, label: 'r_info', muted: true },
  ],
  1: [
    { x: 10, y: 14, w: 80, h: 42, node: 'f_ph', label: 'n_f_ph' },
    { x: 96, y: 14, w: 48, h: 42, node: 'f_opd', label: 'n_f_opd' },
    { x: 178, y: 14, w: 66, h: 42, label: 'r_opds', muted: true },
    { x: 278, y: 14, w: 54, h: 42, node: 'f_ortho', label: 'n_f_ortho' },
    { x: 10, y: 116, w: 140, h: 26, label: 'r_wait', muted: true },
    { x: 176, y: 116, w: 66, h: 26, label: 'r_restroom', muted: true },
  ],
}
export const LIFT_BOXES = [
  { asset: 'lift1', x: 148, w: 24, short: 'L1' },
  { asset: 'lift2', x: 250, w: 24, short: 'L2' },
]

export const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]))
export const edgeById = Object.fromEntries(EDGES.map((e) => [e.id, e]))
export const assetByEdge = Object.fromEntries(ASSET_DEFS.map((a) => [a.edgeId, a]))
export const assetById = Object.fromEntries(ASSET_DEFS.map((a) => [a.id, a]))
export const destById = Object.fromEntries(DESTINATIONS.map((d) => [d.id, d]))
/** Mirror the store's directory into the shared registry (mutates in place so existing imports stay valid). */
export function applyDirectory(list) {
  DESTINATIONS.length = 0; DESTINATIONS.push(...list)
  Object.keys(destById).forEach((k) => delete destById[k])
  list.forEach((d) => { destById[d.id] = d })
}
export const isOpenDest = (d) => d && d.enabled !== false
