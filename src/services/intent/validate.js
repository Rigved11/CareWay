// validate.js  (Intent Agent, Phase 1)
//
// THE GATEKEEPER. Nothing reaches the patient app unless it passes through here.
//
// It is used on the keyword engine's output today, and in Phase 2 it will also check
// whatever the AI model sends back. A model can return wrong types, invented
// destination IDs or broken JSON, so we never trust it: we check, and if anything is
// wrong we say so (ok: false) and the caller falls back to the keyword engine.
//
// A valid result has exactly this shape (the existing contract of agents.intent.parse):
//   { destination: string | null, needs: { wheelchair?, walker?, rest?, stepFree? : true },
//     urgent: boolean, confidence: number between 0 and 1 }

import { NEED_KEYS } from './lexicon.js'
import { enabledIds } from './directory.js'

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Models often wrap JSON in ```json fences. Remove them before parsing. */
function stripFences(text) {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
}

const fail = (errors) => ({ ok: false, errors })

/**
 * @param {unknown} raw        an object, or a JSON string
 * @param {Array}   directory  the directory snapshot (see directory.js)
 * @returns {{ok: true, value: object} | {ok: false, errors: string[]}}
 */
export function validateIntent(raw, directory) {
  let data = raw
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(stripFences(raw))
    } catch {
      return fail(['response is not valid JSON'])
    }
  }
  if (!isPlainObject(data)) return fail(['response must be a JSON object'])

  const errors = []

  // destination: null, or the ID of a destination that is enabled right now
  const destination = data.destination ?? null
  if (destination !== null) {
    if (typeof destination !== 'string') errors.push('destination must be a string or null')
    else if (!enabledIds(directory).has(destination)) {
      errors.push(`destination "${destination}" is not an enabled directory entry`)
    }
  }

  // needs: only the four known keys, only booleans
  const needsIn = data.needs ?? {}
  const needs = {}
  if (!isPlainObject(needsIn)) {
    errors.push('needs must be an object')
  } else {
    for (const [key, value] of Object.entries(needsIn)) {
      if (!NEED_KEYS.includes(key)) errors.push(`unknown needs key "${key}"`)
      else if (typeof value !== 'boolean') errors.push(`needs.${key} must be true or false`)
      else if (value) needs[key] = true // the patient flow only ever ADDS needs, so keep true keys only
    }
  }

  if (typeof data.urgent !== 'boolean') errors.push('urgent must be true or false')

  const c = data.confidence
  if (typeof c !== 'number' || !Number.isFinite(c) || c < 0 || c > 1) {
    errors.push('confidence must be a number between 0 and 1')
  }

  if (errors.length) return fail(errors)

  // The existing rule, enforced here too: a wheelchair user always needs a step-free route.
  if (needs.wheelchair) needs.stepFree = true

  return { ok: true, value: { destination, needs, urgent: data.urgent, confidence: c } }
}
