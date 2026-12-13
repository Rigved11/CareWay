// agent.test.js  (Intent Agent, Phase 1)
//
// Run with:  npm test
//
// These tests exercise the whole pipeline (agent.js) using FAKE AI providers
// (mockProvider.js). They prove, without any API key, that:
//   * a good model answer is used,
//   * every kind of bad answer or failure falls back to the keyword rules,
//   * emergencies never wait for the model,
//   * the patient app still receives exactly { destination, needs, urgent, confidence }.

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { DEST_SEED } from '../../data/hospital.js'
import S from '../../i18n/strings.js'
import { buildDirectory } from './directory.js'
import { parseIntent, toLegacyIntent } from './agent.js'
import { createMockProvider } from './mockProvider.js'
import { validateIntent } from './validate.js'

const directory = buildDirectory(DEST_SEED, S)
const CARDIO = { id: 'x-cardio', names: ['Cardiology'], enabled: true, custom: true }

const good = (over = {}) => ({ destination: 'radio', needs: {}, urgent: false, confidence: 0.97, ...over })
// A sentence the keyword rules understand differently from our fake model, so we can tell who answered.
const TEXT = 'I need an X-ray'

describe('no provider connected (Phase 1 behaviour)', () => {
  it('uses the keyword rules and says so', async () => {
    const r = await parseIntent({ text: TEXT, lang: 'en', directory })
    assert.equal(r.destination, 'radio')
    assert.equal(r.source, 'rules')
  })

  it('empty text is returned immediately, even with a provider', async () => {
    const provider = createMockProvider({ response: good() })
    const r = await parseIntent({ text: '   ', directory, provider })
    assert.deepEqual(toLegacyIntent(r), { destination: null, needs: {}, urgent: false, confidence: 0 })
    assert.equal(provider.calls, 0)
  })
})

describe('good model answers', () => {
  it('uses a valid model answer and passes it the directory and language', async () => {
    const provider = createMockProvider({ response: good({ destination: 'pharm', confidence: 0.91 }) })
    const r = await parseIntent({ text: TEXT, lang: 'hi', directory, provider })
    assert.equal(r.source, 'llm')
    assert.equal(r.destination, 'pharm') // the model's answer wins over the keyword result
    assert.equal(provider.calls, 1)
    assert.equal(provider.lastRequest.lang, 'hi')
    assert.deepEqual(provider.lastRequest.directory.map((d) => d.id), ['ortho', 'radio', 'pharm', 'rec', 'cas'])
  })

  it('accepts a JSON string, even wrapped in ```json fences', async () => {
    const provider = createMockProvider({ response: '```json\n' + JSON.stringify(good()) + '\n```' })
    const r = await parseIntent({ text: 'scan please', directory, provider })
    assert.equal(r.source, 'llm')
    assert.equal(r.destination, 'radio')
  })

  it('enforces wheelchair => stepFree and drops false needs', async () => {
    const provider = createMockProvider({ response: good({ needs: { wheelchair: true, walker: false } }) })
    const r = await parseIntent({ text: TEXT, directory, provider })
    assert.deepEqual(r.needs, { wheelchair: true, stepFree: true })
  })

  it('accepts an enabled custom destination', async () => {
    const provider = createMockProvider({ response: good({ destination: 'x-cardio' }) })
    const r = await parseIntent({ text: 'heart doctor', directory: [...directory, CARDIO], provider })
    assert.equal(r.source, 'llm')
    assert.equal(r.destination, 'x-cardio')
  })

  it('the model may raise urgent (it only shows the banner)', async () => {
    const provider = createMockProvider({ response: good({ destination: null, urgent: true }) })
    const r = await parseIntent({ text: 'my husband looks very unwell', directory, provider })
    assert.equal(r.source, 'llm')
    assert.equal(r.urgent, true)
  })
})

describe('bad model answers fall back to the keyword rules', () => {
  const bad = {
    'invented destination ID': good({ destination: 'cardiology' }),
    'a map node ID instead of a destination ID': good({ destination: 'f_ortho' }),
    'broken JSON': '{"destination": "radio", "needs": ',
    'not an object': 'radiology',
    'null': null,
    'unknown needs key': good({ needs: { blind: true } }),
    'needs value is not a boolean': good({ needs: { wheelchair: 'yes' } }),
    'urgent is a string': good({ urgent: 'false' }),
    'confidence above 1': good({ confidence: 1.7 }),
    'confidence is a string': good({ confidence: 'high' }),
    'confidence is NaN': good({ confidence: NaN }),
    'missing urgent': { destination: 'radio', needs: {}, confidence: 0.9 },
  }
  for (const [name, response] of Object.entries(bad)) {
    it(name, async () => {
      const r = await parseIntent({ text: TEXT, directory, provider: createMockProvider({ response }) })
      assert.equal(r.source, 'rules_fallback')
      assert.equal(r.fallbackReason, 'invalid_model_output')
      assert.ok(r.errors.length > 0)
      assert.equal(r.destination, 'radio') // the keyword rules still answered correctly
    })
  }

  it('a model answer naming a DISABLED destination is rejected', async () => {
    const dir = directory.map((d) => (d.id === 'pharm' ? { ...d, enabled: false } : d))
    const provider = createMockProvider({ response: good({ destination: 'pharm' }) })
    const r = await parseIntent({ text: TEXT, directory: dir, provider })
    assert.equal(r.source, 'rules_fallback')
    assert.equal(r.destination, 'radio')
  })
})

describe('API failures', () => {
  it('provider throws (e.g. 503)', async () => {
    const provider = createMockProvider({ error: new Error('503 Service Unavailable') })
    const r = await parseIntent({ text: TEXT, directory, provider })
    assert.equal(r.source, 'rules_fallback')
    assert.equal(r.fallbackReason, 'provider_error')
    assert.equal(r.destination, 'radio')
  })

  it('provider is too slow (timeout)', async () => {
    const provider = createMockProvider({ response: good(), delayMs: 300 })
    const started = Date.now()
    const r = await parseIntent({ text: TEXT, directory, provider, timeoutMs: 30 })
    assert.equal(r.source, 'rules_fallback')
    assert.equal(r.fallbackReason, 'timeout')
    assert.equal(r.destination, 'radio')
    assert.ok(Date.now() - started < 250, 'must not wait for the slow provider')
  })

  it('provider returns a rejected promise', async () => {
    const provider = { name: 'broken', analyze: () => Promise.reject(new Error('network down')) }
    const r = await parseIntent({ text: TEXT, directory, provider })
    assert.equal(r.fallbackReason, 'provider_error')
  })

  it('provider throws synchronously', async () => {
    const provider = { name: 'broken', analyze: () => { throw new Error('bad config') } }
    const r = await parseIntent({ text: TEXT, directory, provider })
    assert.equal(r.fallbackReason, 'provider_error')
  })
})

describe('emergencies never wait for the model', () => {
  it('rules detect an emergency: the provider is not even called', async () => {
    const provider = createMockProvider({ response: good({ urgent: false }), delayMs: 1000 })
    const started = Date.now()
    const r = await parseIntent({ text: 'I am having chest pain', directory, provider })
    assert.equal(r.urgent, true)
    assert.equal(r.source, 'rules')
    assert.equal(provider.calls, 0)
    assert.ok(Date.now() - started < 100)
  })

  it('a model that says "not urgent" cannot cancel a rules emergency', async () => {
    const provider = createMockProvider({ response: good({ destination: null, urgent: false }) })
    const r = await parseIntent({ text: 'मुझे सीने में दर्द हो रहा है', directory, provider })
    assert.equal(r.urgent, true)
  })

  it('works with no provider and when the provider is down', async () => {
    const down = createMockProvider({ error: new Error('offline') })
    assert.equal((await parseIntent({ text: 'ते बेशुद्ध पडले', directory })).urgent, true)
    assert.equal((await parseIntent({ text: 'he collapsed', directory, provider: down })).urgent, true)
  })

  it('"Where is the emergency department?" is a destination request, not an emergency', async () => {
    const r = await parseIntent({ text: 'Where is the emergency department?', directory })
    assert.equal(r.urgent, false)
    assert.equal(r.destination, 'cas')
  })
})

describe('compatibility with the existing patient flow', () => {
  it('toLegacyIntent returns exactly the four existing fields', async () => {
    const r = await parseIntent({ text: 'I need an X-ray and I use a wheelchair', directory })
    const legacy = toLegacyIntent(r)
    assert.deepEqual(Object.keys(legacy).sort(), ['confidence', 'destination', 'needs', 'urgent'])
    assert.equal(validateIntent(legacy, directory).ok, true)
  })

  it('replays flow.js parseText merge: only true keys are added, wheelchair => stepFree', async () => {
    // Same lines as src/features/patient/flow.js parseText:
    //   Object.keys(r.needs).forEach((k) => (n[k] = true)); if (n.wheelchair) n.stepFree = true
    const start = { stepFree: true, wheelchair: false, walker: false, rest: false } // DEFAULT_NEEDS
    const r = toLegacyIntent(await parseIntent({ text: "I don't need a wheelchair but I need to rest", directory }))
    const n = { ...start }
    Object.keys(r.needs).forEach((k) => (n[k] = true))
    if (n.wheelchair) n.stepFree = true
    assert.deepEqual(n, { stepFree: true, wheelchair: false, walker: false, rest: true })
  })

  it('every needs value returned is the boolean true (flow.js sets every key present to true)', async () => {
    for (const text of ['wheelchair and a stick and I need to rest', 'मला व्हीलचेअर लागेल', 'step free route']) {
      const { needs } = toLegacyIntent(await parseIntent({ text, directory }))
      for (const v of Object.values(needs)) assert.equal(v, true)
    }
  })

  it('never returns a destination that is not enabled in the directory', async () => {
    const dir = directory.map((d) => (d.id === 'radio' ? { ...d, enabled: false } : d))
    const r = await parseIntent({ text: 'x-ray please', directory: dir })
    assert.equal(r.destination, null)
  })
})
