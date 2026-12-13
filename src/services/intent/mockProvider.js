// mockProvider.js  (Intent Agent, Phase 1)
//
// A FAKE AI model. It lets us test the complete flow (ask the model -> validate ->
// fall back) without an API key, without internet and without cost.
//
// It has the same shape a real Gemini provider will have in Phase 2:
//   { name, analyze({ text, lang, directory }) -> Promise<object | string> }
//
// Examples:
//   createMockProvider({ response: { destination: 'radio', needs: {}, urgent: false, confidence: 0.97 } })
//   createMockProvider({ response: '{"destination": "cardio"' })            // broken JSON
//   createMockProvider({ error: new Error('503 Service Unavailable') })     // API failure
//   createMockProvider({ response: {...}, delayMs: 5000 })                  // very slow API
//   createMockProvider({ response: (req) => ({ ... }) })                    // answer depends on the request

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function createMockProvider({ response = null, error = null, delayMs = 0, name = 'mock' } = {}) {
  const provider = {
    name,
    calls: 0, // how many times the agent asked us (tests check this)
    lastRequest: null,
    async analyze(request) {
      provider.calls += 1
      provider.lastRequest = request
      if (delayMs) await sleep(delayMs)
      if (error) throw error
      return typeof response === 'function' ? response(request) : response
    },
  }
  return provider
}
