import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isPlainObject, deepClone, deepFreeze } from '../../src/route-agent/util.js'

test('util: isPlainObject accepts plain and null-prototype objects only', () => {
  assert.equal(isPlainObject({}), true)
  assert.equal(isPlainObject(Object.create(null)), true)
  for (const v of [null, undefined, [], 'x', 1, true, new Map(), new Date(), new (class A {})(), () => {}]) {
    assert.equal(isPlainObject(v), false)
  }
})

test('util: deepClone copies nested data without sharing references', () => {
  const src = { a: 1, b: [1, { c: 2 }], d: { e: null, f: undefined, g: 'x' } }
  const out = deepClone(src)
  assert.deepEqual(out, src)
  assert.notEqual(out, src)
  assert.notEqual(out.b, src.b)
  assert.notEqual(out.b[1], src.b[1])
  out.b[1].c = 99
  assert.equal(src.b[1].c, 2)
})

test('util: deepClone refuses data that is not plain JSON-like data', () => {
  for (const bad of [new Map(), new Date(), () => {}, Symbol('s'), new (class A {})(), { f() {} }]) {
    assert.throws(() => deepClone(bad), TypeError)
  }
  const cyclic = {}
  cyclic.self = cyclic
  assert.throws(() => deepClone(cyclic), TypeError)
})

test('util: deepFreeze freezes every nested object and array', () => {
  const o = deepFreeze({ a: [1, { b: 2 }], c: { d: [3] } })
  assert.equal(Object.isFrozen(o), true)
  assert.equal(Object.isFrozen(o.a), true)
  assert.equal(Object.isFrozen(o.a[1]), true)
  assert.equal(Object.isFrozen(o.c.d), true)
  assert.throws(() => { o.a.push(1) }, TypeError)
  assert.throws(() => { o.c.d[0] = 9 }, TypeError)
})
