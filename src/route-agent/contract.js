// Input validators for the route-agent contract. They only check STRUCTURE (types, presence, shape).
// What is "known", "open" or "safe" is decided by the Planner and Verifier against the map, never here.
// Every validator returns { ok, errors: [{ field, code }] } and never throws.

import { isPlainObject, deepFreeze } from './util.js'

export const NEED_KEYS = Object.freeze(['stepFree', 'wheelchair', 'walker', 'rest'])

const err = (field, code) => ({ field, code })
const result = (errors, extra = {}) => ({ ok: errors.length === 0, errors, ...extra })
const isMissing = (v) => v === undefined || v === null
const isId = (v) => typeof v === 'string' && v.length > 0

/** needs: an object whose keys are a subset of NEED_KEYS with boolean values. `value` is the completed frozen needs. */
export function validateNeeds(needs, field = 'needs') {
  if (isMissing(needs)) return result([err(field, 'missing')])
  if (!isPlainObject(needs)) return result([err(field, 'not_object')])
  const errors = []
  for (const key of Object.keys(needs)) {
    if (!NEED_KEYS.includes(key)) errors.push(err(`${field}.${key}`, 'unknown_key'))
    else if (typeof needs[key] !== 'boolean') errors.push(err(`${field}.${key}`, 'not_boolean'))
  }
  if (errors.length) return result(errors)
  const value = {}
  for (const key of NEED_KEYS) value[key] = needs[key] === true
  return result([], { value: deepFreeze(value) })
}

/** request: { from, to, needs }. Missing (undefined, null or empty) and invalid (wrong type) are reported separately. */
export function validateRequest(request) {
  if (isMissing(request)) return result([err('request', 'missing')])
  if (!isPlainObject(request)) return result([err('request', 'not_object')])
  const errors = []
  for (const field of ['from', 'to']) {
    const v = request[field]
    if (isMissing(v) || v === '') errors.push(err(field, 'missing'))
    else if (typeof v !== 'string') errors.push(err(field, 'invalid'))
  }
  errors.push(...validateNeeds(request.needs).errors)
  return result(errors)
}

/** conditions: an object keyed by asset id. Entries are judged later, per asset, by the Planner and Verifier. */
export function validateConditions(conditions) {
  if (isMissing(conditions)) return result([err('conditions', 'missing')])
  if (!isPlainObject(conditions)) return result([err('conditions', 'not_object')])
  return result([])
}

/** route: structural shape only. Whether the ids exist in a map is checked by the Verifier. */
export function validateRouteShape(route) {
  if (isMissing(route)) return result([err('route', 'missing')])
  if (!isPlainObject(route)) return result([err('route', 'not_object')])
  const errors = []
  if (!isId(route.from)) errors.push(err('from', 'invalid'))
  if (!isId(route.to)) errors.push(err('to', 'invalid'))
  const nodesOk = Array.isArray(route.nodes) && route.nodes.length >= 2 && route.nodes.every(isId)
  const edgesOk = Array.isArray(route.edgeIds) && route.edgeIds.length >= 1 && route.edgeIds.every(isId)
  if (!nodesOk) errors.push(err('nodes', 'invalid'))
  if (!edgesOk) errors.push(err('edgeIds', 'invalid'))
  if (nodesOk && edgesOk) {
    if (route.nodes.length !== route.edgeIds.length + 1) errors.push(err('edgeIds', 'length_mismatch'))
    if (isId(route.from) && route.nodes[0] !== route.from) errors.push(err('nodes', 'start_mismatch'))
    if (isId(route.to) && route.nodes[route.nodes.length - 1] !== route.to) errors.push(err('nodes', 'end_mismatch'))
  }
  return result(errors)
}

/** now: epoch milliseconds, supplied by the caller so results are reproducible. */
export function validateNow(now) {
  return result(typeof now === 'number' && Number.isFinite(now) ? [] : [err('now', 'invalid')])
}
