// agent.js  (Intent Agent, Phase 1)
//
// THE PIPELINE. This is the one function the rest of the app calls: parseIntent().
//
//   visitor text
//      │
//      ▼
//   1. Keyword rules (rules.js)      always run, instant, free
//      │  emergency found? ──► return at once. The AI is never allowed to delay this.
//      ▼
//   2. AI provider (OPTIONAL)        Phase 1: none is connected, so this step is skipped.
//      │                             Phase 2: a Gemini "provider" plugs in here.
//      ▼
//   3. Validation (validate.js)      the AI's answer is checked, never trusted
//      │  bad answer / timeout / error ──► fall back to step 1's result
//      ▼
//   result { destination, needs, urgent, confidence, source, ... }
//
// A "provider" is any object shaped like:
//   { name: 'gemini', analyze({ text, lang, directory }) -> Promise<object | JSON string> }
// See mockProvider.js for fake ones used in tests, so no API key is needed yet.

import { analyzeWithRules } from './rules.js'
import { validateIntent } from './validate.js'
import { enabledEntries } from './directory.js'

export const DEFAULT_TIMEOUT_MS = 4000

/** Reject if `promise` takes longer than `ms`. The timer is always cleaned up. */
function withTimeout(promise, ms) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(`provider timed out after ${ms} ms`), { code: 'TIMEOUT' })), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/**
 * @param {object}   input
 * @param {string}   input.text       what the visitor typed or said
 * @param {string}   [input.lang]     'en' | 'hi' | 'mr' (UI language; context only)
 * @param {Array}    input.directory  directory snapshot (see directory.js)
 * @param {object}   [input.provider] optional AI provider; omit for keyword-only mode
 * @param {number}   [input.timeoutMs]
 * @returns {Promise<{destination, needs, urgent, confidence, source, fallbackReason?, errors?, alternatives?}>}
 *   source: 'rules' | 'llm' | 'rules_fallback'
 */
export async function parseIntent({ text, lang, directory = [], provider = null, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  // Step 1: keyword rules, then double-check our own output with the validator.
  const rules = analyzeWithRules({ text, lang, directory })
  const checked = validateIntent(rules, directory)
  if (!checked.ok) {
    // This would be a bug in rules.js. Fail safe: understand nothing rather than guess.
    return { destination: null, needs: {}, urgent: false, confidence: 0, source: 'rules', errors: checked.errors }
  }
  const base = { ...checked.value, alternatives: rules.alternatives }

  // Nothing to interpret, or no AI connected: the keyword result is the answer.
  if (rules.confidence === 0 || !provider) return { ...base, source: 'rules' }

  // Emergencies never wait for the AI.
  if (base.urgent) return { ...base, source: 'rules' }

  // Step 2 + 3: ask the AI, validate, fall back on any problem.
  try {
    const request = { text, lang, directory: enabledEntries(directory).map(({ id, names }) => ({ id, names })) }
    const answer = await withTimeout(Promise.resolve(provider.analyze(request)), timeoutMs)
    const verdict = validateIntent(answer, directory)
    if (!verdict.ok) {
      return { ...base, source: 'rules_fallback', fallbackReason: 'invalid_model_output', errors: verdict.errors }
    }
    // The AI may RAISE the urgent flag (it only shows the banner), but it can never clear one
    // the rules raised. That case returned above, so here the AI's value is used as is.
    return { ...verdict.value, alternatives: base.alternatives, source: 'llm' }
  } catch (error) {
    const reason = error?.code === 'TIMEOUT' ? 'timeout' : 'provider_error'
    return { ...base, source: 'rules_fallback', fallbackReason: reason, errors: [String(error?.message ?? error)] }
  }
}

/**
 * The patient app expects exactly { destination, needs, urgent, confidence }.
 * Extra information (source, alternatives, ...) stays inside the agent.
 */
export function toLegacyIntent({ destination, needs, urgent, confidence }) {
  return { destination, needs, urgent, confidence }
}
