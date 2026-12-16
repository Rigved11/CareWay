// Policy numbers and fixed wording for the Route Planner and Route Verifier.
//
// EVERY number below is an ASSUMPTION, not a project requirement or a hospital rule.
// Each entry says where it came from and that it still needs validation. Results that use these values report them
// (see assumptionsFor), so nobody mistakes them for validated accessibility or safety standards.

import { deepFreeze, isPlainObject } from './util.js'

/** What the data behind a result is worth. */
export const BASIS = deepFreeze({ CONFIRMED: 'confirmed-data', SIMULATED: 'simulated-demo-data' })

/** Must be shown with any result that relied on simulated data. */
export const DISCLAIMER_SIMULATED =
  'Simulated demonstration data. Not physically verified. Not hospital-approved. Not a safety certification.'

const VALIDATION = 'Needs validation by the hospital and the applicable accessibility standards before any real use.'
const assumption = (value, source) => ({ value, status: 'assumption', source, validation: VALIDATION })

export const ASSUMPTIONS = deepFreeze({
  wheelchairMinWidthCm: assumption(90, 'Inherited from the legacy engine (profileFrom in src/engine/routing.js). Not validated against NBC 2016 or hospital facilities.'),
  walkerMinWidthCm: assumption(80, 'Inherited from the legacy engine (profileFrom in src/engine/routing.js). Not validated against NBC 2016 or hospital facilities.'),
  freshnessMs: assumption(90_000, 'Inherited from the legacy engine (FRESH_MS = 90 s). No documented basis.'),
  futureSkewMs: assumption(5_000, 'New in route-agent: tolerance for small clock differences before a future-dated timestamp is rejected.'),
  maxDetourRatio: assumption(1.5, 'New in route-agent: an alternative may be at most this many times the length of the shortest route.'),
  maxAlternatives: assumption(3, 'Inherited from the legacy engine (findRoutes default max = 3).'),
})

const positive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0
const RULES = {
  wheelchairMinWidthCm: [positive, 'a positive finite number'],
  walkerMinWidthCm: [positive, 'a positive finite number'],
  freshnessMs: [positive, 'a positive finite number'],
  futureSkewMs: [(v) => typeof v === 'number' && Number.isFinite(v) && v >= 0, 'a finite number >= 0'],
  maxDetourRatio: [(v) => typeof v === 'number' && Number.isFinite(v) && v >= 1, 'a finite number >= 1'],
  maxAlternatives: [(v) => Number.isInteger(v) && v >= 1, 'an integer >= 1'],
}

/**
 * Build a policy: { values, assumptions }. `values` holds the numbers; `assumptions` keeps each one's label and says
 * whether it was overridden. Throws TypeError for an unknown key and RangeError for an invalid value.
 */
export function createPolicy(overrides = {}) {
  if (!isPlainObject(overrides)) throw new TypeError('createPolicy: overrides must be a plain object')
  for (const key of Object.keys(overrides)) {
    if (!Object.hasOwn(ASSUMPTIONS, key)) throw new TypeError(`createPolicy: unknown policy key "${key}"`)
    const [ok, expected] = RULES[key]
    if (!ok(overrides[key])) throw new RangeError(`createPolicy: ${key} must be ${expected}`)
  }
  const values = {}
  const assumptions = {}
  for (const [key, a] of Object.entries(ASSUMPTIONS)) {
    const overridden = Object.hasOwn(overrides, key)
    values[key] = overridden ? overrides[key] : a.value
    assumptions[key] = { ...a, value: values[key], overridden }
  }
  return deepFreeze({ values, assumptions })
}

/** The labelled assumptions behind the named policy values, for echoing in results. */
export function assumptionsFor(policy, keys) {
  if (!policy || !isPlainObject(policy.assumptions)) throw new TypeError('assumptionsFor: not a policy')
  const out = {}
  for (const key of keys) {
    if (!Object.hasOwn(policy.assumptions, key)) throw new TypeError(`assumptionsFor: unknown policy key "${key}"`)
    out[key] = { ...policy.assumptions[key] }
  }
  return deepFreeze(out)
}

/**
 * True only for a complete, well-formed policy (as built by createPolicy): exactly the known keys, every value inside its
 * allowed range, and every assumption still labelled "assumption" and agreeing with its value. Never throws.
 */
export function isValidPolicy(policy) {
  if (!isPlainObject(policy) || !isPlainObject(policy.values) || !isPlainObject(policy.assumptions)) return false
  const keys = Object.keys(ASSUMPTIONS)
  for (const bag of [policy.values, policy.assumptions]) {
    const own = Object.keys(bag)
    if (own.length !== keys.length || !keys.every((k) => own.includes(k))) return false
  }
  return keys.every((k) => {
    const a = policy.assumptions[k]
    return RULES[k][0](policy.values[k]) && isPlainObject(a) && a.status === 'assumption' && a.value === policy.values[k]
  })
}
