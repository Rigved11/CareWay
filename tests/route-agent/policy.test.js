import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ASSUMPTIONS, createPolicy, assumptionsFor, isValidPolicy, BASIS, DISCLAIMER_SIMULATED } from '../../src/route-agent/policy.js'

test('policy: every assumption is labelled as an unvalidated assumption with a source', () => {
  const entries = Object.entries(ASSUMPTIONS)
  assert.ok(entries.length > 0)
  for (const [key, a] of entries) {
    assert.equal(a.status, 'assumption', `${key}: status`)
    assert.ok(typeof a.value === 'number' && Number.isFinite(a.value), `${key}: value`)
    assert.ok(typeof a.source === 'string' && a.source.length > 10, `${key}: source`)
    assert.ok(/validat/i.test(a.validation), `${key}: validation note`)
  }
})

test('policy: the registry holds exactly the agreed values (changing one must be deliberate)', () => {
  const values = Object.fromEntries(Object.entries(ASSUMPTIONS).map(([k, a]) => [k, a.value]))
  assert.deepEqual(values, {
    wheelchairMinWidthCm: 90,
    walkerMinWidthCm: 80,
    freshnessMs: 90_000,
    futureSkewMs: 5_000,
    maxDetourRatio: 1.5,
    maxAlternatives: 3,
  })
})

test('policy: the registry is deeply frozen', () => {
  assert.throws(() => { ASSUMPTIONS.freshnessMs.value = 1 }, TypeError)
  assert.throws(() => { ASSUMPTIONS.extra = {} }, TypeError)
  assert.throws(() => { delete ASSUMPTIONS.freshnessMs }, TypeError)
})

test('policy: createPolicy() defaults match the registry and nothing is flagged overridden', () => {
  const p = createPolicy()
  for (const [key, a] of Object.entries(ASSUMPTIONS)) {
    assert.equal(p.values[key], a.value)
    assert.equal(p.assumptions[key].value, a.value)
    assert.equal(p.assumptions[key].status, 'assumption')
    assert.equal(p.assumptions[key].overridden, false)
  }
})

test('policy: overrides are applied, flagged, and still labelled as assumptions', () => {
  const p = createPolicy({ freshnessMs: 30_000, maxAlternatives: 5 })
  assert.equal(p.values.freshnessMs, 30_000)
  assert.equal(p.values.maxAlternatives, 5)
  assert.equal(p.assumptions.freshnessMs.overridden, true)
  assert.equal(p.assumptions.maxAlternatives.overridden, true)
  assert.equal(p.assumptions.freshnessMs.status, 'assumption')
  assert.equal(p.values.walkerMinWidthCm, 80)
  assert.equal(p.assumptions.walkerMinWidthCm.overridden, false)
})

test('policy: createPolicy rejects unknown keys and invalid values', () => {
  assert.throws(() => createPolicy({ nope: 1 }), { name: 'TypeError', message: /unknown policy key "nope"/ })
  assert.throws(() => createPolicy('x'), { name: 'TypeError', message: /plain object/ })
  const bad = [
    ['wheelchairMinWidthCm', 0], ['wheelchairMinWidthCm', -1], ['wheelchairMinWidthCm', NaN], ['wheelchairMinWidthCm', '90'],
    ['walkerMinWidthCm', Infinity], ['walkerMinWidthCm', null],
    ['freshnessMs', 0], ['freshnessMs', -5], ['freshnessMs', undefined],
    ['futureSkewMs', -1], ['futureSkewMs', NaN],
    ['maxDetourRatio', 0.5], ['maxDetourRatio', NaN],
    ['maxAlternatives', 0], ['maxAlternatives', 2.5], ['maxAlternatives', '3'],
  ]
  for (const [key, value] of bad) {
    assert.throws(() => createPolicy({ [key]: value }), RangeError, `${key}=${String(value)} should be rejected`)
  }
  assert.doesNotThrow(() => createPolicy({ futureSkewMs: 0, maxDetourRatio: 1, maxAlternatives: 1 }))
})

test('policy: a policy object is frozen', () => {
  const p = createPolicy()
  assert.throws(() => { p.values.freshnessMs = 1 }, TypeError)
  assert.throws(() => { p.assumptions.freshnessMs.value = 1 }, TypeError)
})

test('policy: assumptionsFor returns only the requested keys and rejects unknown ones', () => {
  const p = createPolicy({ freshnessMs: 1000 })
  const used = assumptionsFor(p, ['freshnessMs', 'walkerMinWidthCm'])
  assert.deepEqual(Object.keys(used).sort(), ['freshnessMs', 'walkerMinWidthCm'])
  assert.equal(used.freshnessMs.value, 1000)
  assert.equal(used.freshnessMs.overridden, true)
  assert.equal(used.freshnessMs.status, 'assumption')
  assert.throws(() => assumptionsFor(p, ['nope']), { name: 'TypeError', message: /unknown policy key "nope"/ })
  assert.throws(() => assumptionsFor({}, ['freshnessMs']), TypeError)
  assert.throws(() => { used.freshnessMs.value = 2 }, TypeError)
})

test('policy: basis values and the simulated disclaimer are fixed wording', () => {
  assert.deepEqual({ ...BASIS }, { CONFIRMED: 'confirmed-data', SIMULATED: 'simulated-demo-data' })
  for (const phrase of ['Simulated', 'Not physically verified', 'Not hospital-approved', 'Not a safety certification']) {
    assert.ok(DISCLAIMER_SIMULATED.includes(phrase), `disclaimer must contain "${phrase}"`)
  }
})

test('policy: isValidPolicy accepts what createPolicy builds and rejects everything else', () => {
  assert.equal(isValidPolicy(createPolicy()), true)
  assert.equal(isValidPolicy(createPolicy({ freshnessMs: 10, futureSkewMs: 0, maxDetourRatio: 1, maxAlternatives: 1 })), true)
  const good = createPolicy()
  const bad = [
    undefined, null, 'policy', 5, [], {}, { values: {} }, { assumptions: {} },
    { values: good.values },
    { assumptions: good.assumptions },
    { values: { ...good.values, futureSkewMs: -1 }, assumptions: good.assumptions },
    { values: { ...good.values, freshnessMs: 0 }, assumptions: good.assumptions },
    { values: { ...good.values, freshnessMs: NaN }, assumptions: good.assumptions },
    { values: { ...good.values, wheelchairMinWidthCm: '90' }, assumptions: good.assumptions },
    { values: { ...good.values, maxAlternatives: 2.5 }, assumptions: good.assumptions },
    { values: { ...good.values, extra: 1 }, assumptions: good.assumptions },
    { values: { ...good.values, walkerMinWidthCm: undefined }, assumptions: good.assumptions },
    { values: good.values, assumptions: { ...good.assumptions, freshnessMs: { ...good.assumptions.freshnessMs, status: 'validated' } } },
    { values: good.values, assumptions: { ...good.assumptions, freshnessMs: undefined } },
  ]
  for (const p of bad) assert.equal(isValidPolicy(p), false, JSON.stringify(p))
})
