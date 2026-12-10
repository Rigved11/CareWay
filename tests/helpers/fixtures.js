
import { ASSET_DEFS } from '../../src/data/hospital.js'

// Fixed time to make tests repeatable
export const NOW = 1_700_000_000_000

// Create live conditions for all hospital assets
export function makeConditions(overrides = {}) {
  return Object.fromEntries(
    ASSET_DEFS.map((a) => [
      a.id,
      {
        id: a.id,
        edgeId: a.edgeId,
        kind: a.kind,
        nameKey: a.nameKey,
        status: 'open',
        since: NOW,
        lastVerifiedAt: NOW,
        source: 'feed',
        note: '',
        expectedBack: '',
        by: '',
        ...overrides[a.id],
      },
    ]),
  )
}

// Accessibility requirements
export const WHEELCHAIR = {
  stepFree: true,
  wheelchair: true,
}

// Valid route created manually, independently of the Planner
export const HAND_ROUTE = {
  id: 'hand-made',
  from: 'ent',
  to: 'f_ortho',
  nodes: ['ent', 'rec', 'g_l1', 'f_l1', 'f_l2', 'f_ortho'],
  edgeIds: ['g_ent_rec', 'g_rec_l1', 'lift1', 'f_l1_l2', 'f_l2_ortho'],
}

