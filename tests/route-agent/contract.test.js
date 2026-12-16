import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  NEED_KEYS, validateNeeds, validateRequest, validateConditions, validateRouteShape, validateNow,
} from '../../src/route-agent/contract.js'

const codes = (r) => r.errors.map((e) => `${e.field}:${e.code}`)

test('contract: the needs keys are frozen to the four agreed names', () => {
  assert.deepEqual([...NEED_KEYS], ['stepFree', 'wheelchair', 'walker', 'rest'])
  assert.throws(() => { NEED_KEYS.push('x') }, TypeError)
})

test('contract: validateNeeds table', () => {
  const cases = [
    [undefined, ['needs:missing']],
    [null, ['needs:missing']],
    ['wheelchair', ['needs:not_object']],
    [[], ['needs:not_object']],
    [42, ['needs:not_object']],
    [{ foo: true }, ['needs.foo:unknown_key']],
    [{ stepFree: 'yes' }, ['needs.stepFree:not_boolean']],
    [{ stepFree: 1, rest: null }, ['needs.stepFree:not_boolean', 'needs.rest:not_boolean']],
    [{ wheelchair: true, extra: 1, walker: 'no' }, ['needs.walker:not_boolean', 'needs.extra:unknown_key']],
  ]
  for (const [input, expected] of cases) {
    const r = validateNeeds(input)
    assert.equal(r.ok, false, JSON.stringify(input))
    assert.deepEqual([...codes(r)].sort(), [...expected].sort(), JSON.stringify(input))
  }
})

test('contract: validateNeeds accepts partial or empty needs and returns a complete frozen value', () => {
  const r = validateNeeds({})
  assert.equal(r.ok, true)
  assert.deepEqual({ ...r.value }, { stepFree: false, wheelchair: false, walker: false, rest: false })
  const w = validateNeeds({ wheelchair: true })
  assert.deepEqual({ ...w.value }, { stepFree: false, wheelchair: true, walker: false, rest: false })
  assert.throws(() => { w.value.rest = true }, TypeError)
})

test('contract: validateRequest table', () => {
  const ok = { from: 'a', to: 'b', needs: { wheelchair: true } }
  assert.equal(validateRequest(ok).ok, true)
  assert.equal(validateRequest({ ...ok, from: 'a', to: 'a' }).ok, true, 'same start and destination is a planner matter, not a contract error')

  const cases = [
    [undefined, ['request:missing']],
    [null, ['request:missing']],
    ['a>b', ['request:not_object']],
    [[], ['request:not_object']],
    [{}, ['from:missing', 'to:missing', 'needs:missing']],
    [{ from: 'a', to: 'b' }, ['needs:missing']],
    [{ from: 'a', needs: {} }, ['to:missing']],
    [{ to: 'b', needs: {} }, ['from:missing']],
    [{ from: '', to: 'b', needs: {} }, ['from:missing']],
    [{ from: 'a', to: '', needs: {} }, ['to:missing']],
    [{ from: null, to: 'b', needs: {} }, ['from:missing']],
    [{ from: 5, to: 'b', needs: {} }, ['from:invalid']],
    [{ from: 'a', to: ['b'], needs: {} }, ['to:invalid']],
    [{ from: 'a', to: 'b', needs: { stepFree: 'x' } }, ['needs.stepFree:not_boolean']],
  ]
  for (const [input, expected] of cases) {
    const r = validateRequest(input)
    assert.equal(r.ok, false, JSON.stringify(input))
    assert.deepEqual(codes(r), expected, JSON.stringify(input))
  }
})

test('contract: validateConditions table', () => {
  assert.equal(validateConditions({}).ok, true)
  assert.equal(validateConditions({ lift: { status: 'open', lastVerifiedAt: 1 } }).ok, true)
  assert.equal(validateConditions(Object.create(null)).ok, true)
  assert.deepEqual(codes(validateConditions(undefined)), ['conditions:missing'])
  assert.deepEqual(codes(validateConditions(null)), ['conditions:missing'])
  for (const bad of [[], 'open', 7, true, new Map()]) {
    assert.deepEqual(codes(validateConditions(bad)), ['conditions:not_object'], String(bad))
  }
})

test('contract: validateRouteShape accepts a well-formed route', () => {
  const r = validateRouteShape({ from: 'a', to: 'c', nodes: ['a', 'b', 'c'], edgeIds: ['ab', 'bc'] })
  assert.equal(r.ok, true)
  assert.deepEqual(r.errors, [])
})

test('contract: validateRouteShape rejects empty and malformed routes without throwing', () => {
  const good = { from: 'a', to: 'c', nodes: ['a', 'b', 'c'], edgeIds: ['ab', 'bc'] }
  const cases = [
    [undefined, ['route:missing']],
    [null, ['route:missing']],
    ['a>b>c', ['route:not_object']],
    [42, ['route:not_object']],
    [[], ['route:not_object']],
    [Object.create(null), ['from:invalid', 'to:invalid', 'nodes:invalid', 'edgeIds:invalid']],
    [{}, ['from:invalid', 'to:invalid', 'nodes:invalid', 'edgeIds:invalid']],
    [{ ...good, nodes: [], edgeIds: [] }, ['nodes:invalid', 'edgeIds:invalid']],
    [{ ...good, nodes: ['a'], edgeIds: [], to: 'a' }, ['nodes:invalid', 'edgeIds:invalid']],
    [{ ...good, edgeIds: [] }, ['edgeIds:invalid']],
    [{ ...good, nodes: 'abc' }, ['nodes:invalid']],
    [{ ...good, nodes: ['a', 7, 'c'] }, ['nodes:invalid']],
    [{ ...good, edgeIds: ['ab', null] }, ['edgeIds:invalid']],
    [{ ...good, nodes: ['a', '', 'c'] }, ['nodes:invalid']],
    [{ ...good, from: undefined }, ['from:invalid']],
    [{ ...good, to: 3 }, ['to:invalid']],
    [{ ...good, edgeIds: ['ab'] }, ['edgeIds:length_mismatch']],
    [{ ...good, nodes: ['a', 'b', 'c', 'd'] }, ['edgeIds:length_mismatch', 'nodes:end_mismatch']],
    [{ ...good, from: 'b' }, ['nodes:start_mismatch']],
    [{ ...good, to: 'b' }, ['nodes:end_mismatch']],
    [{ ...good, from: 'x', to: 'y' }, ['nodes:start_mismatch', 'nodes:end_mismatch']],
  ]
  for (const [input, expected] of cases) {
    const r = validateRouteShape(input)
    assert.equal(r.ok, false, JSON.stringify(input))
    assert.deepEqual(codes(r), expected, JSON.stringify(input))
  }
})

test('contract: validateRouteShape does not judge ids (the map decides what is known)', () => {
  const r = validateRouteShape({ from: 'constructor', to: '__proto__', nodes: ['constructor', '__proto__'], edgeIds: ['toString'] })
  assert.equal(r.ok, true)
})

test('contract: validateNow accepts finite numbers only', () => {
  assert.equal(validateNow(1_700_000_000_000).ok, true)
  assert.equal(validateNow(0).ok, true)
  for (const bad of [undefined, null, NaN, Infinity, -Infinity, '1700000000000', {}, true]) {
    const r = validateNow(bad)
    assert.equal(r.ok, false, String(bad))
    assert.deepEqual(codes(r), ['now:invalid'])
  }
})
