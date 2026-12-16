// Route Verifier. Decides whether a proposed route may be shown, using only: the map, the request, the live conditions,
// a policy and an injected clock. It never trusts the route's own flags and never shares code with the Planner.
//
// Verdicts:
//   passed        every check passed (on simulated data only if allowSimulated was explicitly true)
//   rejected      the route was examined and at least one check failed (or was skipped because of an earlier failure)
//   unverifiable  the inputs were not good enough to judge at all (missing request, bad map, no live state, ...)
// "passed" means "no check failed on the data given". It is NOT a claim of physical safety or hospital approval.

import { isPlainObject, deepFreeze } from '../util.js'
import { BASIS, DISCLAIMER_SIMULATED, createPolicy, isValidPolicy, assumptionsFor } from '../policy.js'
import { validateRequest, validateNeeds, validateConditions, validateRouteShape, validateNow } from '../contract.js'
import { validateMap } from '../map/graph.js'
import { requirementsFor } from './requirements.js'

export const VERDICT = deepFreeze({ PASSED: 'passed', REJECTED: 'rejected', UNVERIFIABLE: 'unverifiable' })
export const CHECK_IDS = deepFreeze([
  'ck_continuity', 'ck_approved', 'ck_open', 'ck_step', 'ck_width', 'ck_fresh',
  'ck_shape', 'ck_known', 'ck_endpoints', 'ck_simple', 'ck_confirmed', 'ck_claims',
])

// Self-assessments a Planner may attach to a route. They are reported as ignored and never believed.
const SELF_ASSESSMENT_FIELDS = ['verified', 'verification', 'status', 'safe', 'approved', 'accepted', 'certified']
const CLAIM_TOLERANCE = 1e-6
const OPTION_KEYS = ['allowSimulated', 'policy']
const isId = (v) => typeof v === 'string' && v.length > 0

// ---------- the Verifier's own index of a graph (built from the graph's data, not from its helper functions) ----------

const indexCache = new WeakMap()
function indexOf(graph) {
  let idx = indexCache.get(graph)
  if (idx) return idx
  idx = { nodes: new Set(), edges: new Map(), assetByEdge: new Map() }
  for (const n of graph.nodes) if (isPlainObject(n) && isId(n.id)) idx.nodes.add(n.id)
  for (const e of graph.edges) if (isPlainObject(e) && isId(e.id) && !idx.edges.has(e.id)) idx.edges.set(e.id, e)
  for (const a of graph.assets) if (isPlainObject(a) && isId(a.edgeId) && !idx.assetByEdge.has(a.edgeId)) idx.assetByEdge.set(a.edgeId, a)
  indexCache.set(graph, idx)
  return idx
}

// ---------- result builders ----------

const unique = (list) => [...new Set(list)]

function finish(parts) {
  const simulated = parts.basis === null ? null : parts.basis !== BASIS.CONFIRMED
  return deepFreeze({
    verdict: parts.verdict,
    basis: parts.basis,
    simulated,
    disclaimer: simulated ? DISCLAIMER_SIMULATED : null,
    mapId: parts.mapId,
    checkedAt: parts.checkedAt,
    options: { allowSimulated: parts.allowSimulated },
    checks: parts.checks ?? [],
    reasons: unique(parts.reasons ?? []),
    advisories: parts.advisories ?? [],
    facts: parts.facts ?? {},
    assumptionsUsed: parts.assumptionsUsed ?? {},
  })
}

const unverifiable = (reasons, ctx = {}) => finish({
  verdict: VERDICT.UNVERIFIABLE, reasons,
  basis: ctx.basis ?? null, mapId: ctx.mapId ?? null, checkedAt: ctx.checkedAt ?? null, allowSimulated: ctx.allowSimulated ?? null,
})

// ---------- argument checks ----------

function readOptions(options) {
  const raw = options === undefined ? {} : options
  if (!isPlainObject(raw)) return null
  if (!Object.keys(raw).every((k) => OPTION_KEYS.includes(k))) return null
  const allow = raw.allowSimulated
  if (allow !== undefined && typeof allow !== 'boolean') return null
  const policy = raw.policy === undefined ? createPolicy() : raw.policy
  if (!isValidPolicy(policy)) return null
  return { allowSimulated: allow === true, policy }
}

function requestReasons(request) {
  const out = []
  for (const { field, code } of validateRequest(request).errors) {
    if (field === 'request') out.push(code === 'missing' ? 'missing_request' : 'invalid_request')
    else if (field === 'from' || field === 'to') out.push(`${code === 'missing' ? 'missing' : 'invalid'}_${field}`)
    else out.push(field === 'needs' && code === 'missing' ? 'missing_needs' : 'invalid_needs')
  }
  return out
}

// ---------- the checks ----------

const check = (id, details = [], edgeIds = []) => ({
  id, status: details.length ? 'failed' : 'passed', ok: details.length === 0,
  reason: details.length ? details[0].code : null, edgeIds: unique(edgeIds), details,
})
const skipped = (id) => ({ id, status: 'skipped', ok: false, reason: null, edgeIds: [], details: [] })

/** Copy a route once, so that every check sees the same values even if the caller's object is a live view. */
function snapshotRoute(route) {
  if (!isPlainObject(route)) return { shapeInput: route }
  const arr = (v) => (Array.isArray(v) ? Array.from(v) : v)
  const snap = { from: route.from, to: route.to, nodes: arr(route.nodes), edgeIds: arr(route.edgeIds) }
  const claims = { distanceMetres: route.distanceMetres, lifts: route.lifts }
  const ignored = SELF_ASSESSMENT_FIELDS.filter((f) => Object.hasOwn(route, f)).sort()
  return { shapeInput: snap, snap, claims, ignored }
}

function conditionFor(conditions, asset) {
  const c = Object.hasOwn(conditions, asset.id) ? conditions[asset.id] : undefined
  return isPlainObject(c) ? c : null
}

const STATUS_REASON = { closed: 'closed', out: 'out_of_service', restricted: 'restricted' }

function run(args) {
  if (!isPlainObject(args)) return unverifiable(['invalid_arguments'])
  const { graph, route, request, conditions, now, options } = args

  const reasons = []
  const opts = readOptions(options)
  if (!opts) reasons.push('invalid_options')
  const mapOk = validateMap(graph).ok && Object.isFrozen(graph)
  if (!mapOk) reasons.push('map_unavailable')
  reasons.push(...requestReasons(request))
  const nowOk = validateNow(now).ok
  if (!nowOk) reasons.push('invalid_now')
  if (!validateConditions(conditions).ok) reasons.push('conditions_unavailable')

  const ctx = {
    basis: mapOk ? graph.basis : null, mapId: mapOk ? graph.id : null, checkedAt: nowOk ? now : null,
    allowSimulated: opts ? opts.allowSimulated : null,
  }
  if (reasons.length) return unverifiable(unique(reasons), ctx)

  const { allowSimulated, policy } = opts
  const needs = validateNeeds(request.needs).value
  const need = requirementsFor(needs, policy)
  const idx = indexOf(graph)
  const { shapeInput, snap, claims, ignored = [] } = snapshotRoute(route)

  const shape = validateRouteShape(shapeInput)
  const checks = new Map()
  let known = false

  if (!shape.ok) {
    checks.set('ck_shape', check('ck_shape', shape.errors.map((e) => ({ code: 'malformed_route', field: e.field, problem: e.code }))))
  } else {
    checks.set('ck_shape', check('ck_shape'))
    const { nodes, edgeIds } = snap

    // existence
    const unknownNodes = unique(nodes.filter((n) => !idx.nodes.has(n)))
    const unknownEdges = unique(edgeIds.filter((e) => !idx.edges.has(e)))
    checks.set('ck_known', check('ck_known',
      [...unknownNodes.map((nodeId) => ({ code: 'unknown_node', nodeId })), ...unknownEdges.map((edgeId) => ({ code: 'unknown_segment', edgeId }))],
      unknownEdges))
    known = unknownNodes.length === 0 && unknownEdges.length === 0

    // the route must answer THIS request
    const endpoints = []
    if (nodes[0] !== request.from) endpoints.push({ code: 'wrong_start', expected: request.from, found: nodes[0] })
    if (nodes[nodes.length - 1] !== request.to) endpoints.push({ code: 'wrong_destination', expected: request.to, found: nodes[nodes.length - 1] })
    checks.set('ck_endpoints', check('ck_endpoints', endpoints))

    // no walking back and forth
    const seenNodes = new Set(); const dupNodes = new Set()
    for (const n of nodes) (seenNodes.has(n) ? dupNodes : seenNodes).add(n)
    const seenEdges = new Set(); const dupEdges = new Set()
    for (const e of edgeIds) (seenEdges.has(e) ? dupEdges : seenEdges).add(e)
    checks.set('ck_simple', check('ck_simple',
      [...[...dupNodes].map((nodeId) => ({ code: 'repeated_node', nodeId })), ...[...dupEdges].map((edgeId) => ({ code: 'repeated_segment', edgeId }))],
      [...dupEdges]))
  }

  let facts = { liveStateSource: 'caller-supplied', ignoredRouteFields: ignored, liveAssets: [] }
  let basis = graph.basis
  let advisories = []

  if (shape.ok && known) {
    const { nodes, edgeIds } = snap
    const edges = edgeIds.map((id) => idx.edges.get(id))
    const uniqueEdges = [...new Map(edges.map((e) => [e.id, e])).values()]

    // continuity: segment i must join node i and node i+1
    const broken = []
    edges.forEach((e, i) => {
      const ok = (e.a === nodes[i] && e.b === nodes[i + 1]) || (e.b === nodes[i] && e.a === nodes[i + 1])
      if (!ok) broken.push(e.id)
    })
    checks.set('ck_continuity', check('ck_continuity', unique(broken).map((edgeId) => ({ code: 'discontinuous', edgeId })), broken))

    const bad = (pred, code) => { const hit = uniqueEdges.filter(pred); return check('', hit.map((e) => ({ code, edgeId: e.id })), hit.map((e) => e.id)) }
    const named = (id, c) => ({ ...c, id })

    checks.set('ck_approved', named('ck_approved', bad((e) => e.approved !== true, 'unapproved')))
    checks.set('ck_step', named('ck_step', need.requireStepFree ? bad((e) => e.stepFree !== true, 'not_step_free') : check('')))
    checks.set('ck_width', named('ck_width', need.minWidthCm === null ? check('') : bad((e) => !(typeof e.width === 'number' && e.width >= need.minWidthCm), 'too_narrow')))
    checks.set('ck_confirmed', named('ck_confirmed', allowSimulated ? check('') : bad((e) => e.confirmed !== true, 'unconfirmed_data')))

    // live state: one condition per closable asset on the route
    const openDetails = []; const freshDetails = []; const liveAssets = []
    for (const e of uniqueEdges) {
      const asset = idx.assetByEdge.get(e.id)
      if (!asset) continue
      const where = { assetId: asset.id, edgeId: e.id }
      const c = conditionFor(conditions, asset)
      if (!c) {
        openDetails.push({ code: 'condition_missing', ...where })
        freshDetails.push({ code: 'condition_missing', ...where })
        continue
      }
      if (c.edgeId !== undefined && c.edgeId !== e.id) openDetails.push({ code: 'condition_mismatch', ...where })
      else if (c.status !== 'open') openDetails.push({ code: typeof c.status === 'string' && Object.hasOwn(STATUS_REASON, c.status) ? STATUS_REASON[c.status] : 'unknown_status', ...where })
      const stamp = c.lastVerifiedAt
      let ageMs = null
      if (typeof stamp !== 'number' || !Number.isFinite(stamp)) freshDetails.push({ code: 'invalid_timestamp', ...where })
      else {
        ageMs = now - stamp
        if (ageMs < -policy.values.futureSkewMs) freshDetails.push({ code: 'future_timestamp', ...where })
        else if (ageMs > policy.values.freshnessMs) freshDetails.push({ code: 'stale', ...where })
      }
      liveAssets.push({ assetId: asset.id, edgeId: e.id, status: typeof c.status === 'string' ? c.status : null, ageMs })
    }
    checks.set('ck_open', check('ck_open', openDetails, openDetails.map((d) => d.edgeId)))
    checks.set('ck_fresh', check('ck_fresh', freshDetails, freshDetails.map((d) => d.edgeId)))

    // the route's own claims must match what is recomputed here
    const distance = edges.reduce((sum, e) => sum + e.length, 0)
    const lifts = edges.filter((e) => e.kind === 'lift').length
    const claimDetails = []
    if (claims.distanceMetres !== undefined &&
        !(typeof claims.distanceMetres === 'number' && Math.abs(claims.distanceMetres - distance) <= CLAIM_TOLERANCE)) claimDetails.push({ code: 'claims_mismatch', field: 'distanceMetres' })
    if (claims.lifts !== undefined && claims.lifts !== lifts) claimDetails.push({ code: 'claims_mismatch', field: 'lifts' })
    checks.set('ck_claims', check('ck_claims', claimDetails))

    basis = edges.every((e) => e.confirmed === true) ? BASIS.CONFIRMED : BASIS.SIMULATED
    facts = { distanceMetres: distance, lifts, stairs: edges.filter((e) => e.kind === 'stairs').length, edgeCount: edges.length, ...facts, liveAssets }

    if (need.assessRest) {
      const confirmed = edges.every((e) => e.confirmed === true && Array.isArray(e.simulated) && !e.simulated.includes('seating'))
      if (confirmed) {
        let streak = 0; let longest = 0
        for (const e of edges) { streak = e.seating === true ? 0 : streak + e.length; longest = Math.max(longest, streak) }
        advisories = [{ id: 'adv_rest', status: 'informational', reason: 'no_approved_threshold', longestUnseatedMetres: longest }]
      } else advisories = [{ id: 'adv_rest', status: 'cannot_assess', reason: 'seating_not_confirmed' }]
    }
  } else if (need.assessRest) {
    advisories = [{ id: 'adv_rest', status: 'cannot_assess', reason: 'route_not_assessable' }]
  }

  const ordered = CHECK_IDS.map((id) => checks.get(id) ?? skipped(id))
  const failedChecks = ordered.filter((c) => c.status === 'failed')
  const passed = ordered.every((c) => c.status === 'passed')
  return finish({
    verdict: passed ? VERDICT.PASSED : VERDICT.REJECTED,
    basis, mapId: graph.id, checkedAt: now, allowSimulated,
    checks: ordered,
    reasons: failedChecks.flatMap((c) => c.details.map((d) => d.code)),
    advisories, facts,
    assumptionsUsed: assumptionsFor(policy, need.assumptionKeys),
  })
}

/**
 * Verify one candidate route. Pure: the same arguments always give the same result. Never throws; any internal failure
 * becomes an `unverifiable` result with reason `internal_error`.
 *
 * @param {{graph: object, route: object, request: {from: string, to: string, needs: object}, conditions: object,
 *          now: number, options?: {allowSimulated?: boolean, policy?: object}}} args
 */
export function verifyRoute(args) {
  try {
    return run(args)
  } catch {
    return unverifiable(['internal_error'])
  }
}
