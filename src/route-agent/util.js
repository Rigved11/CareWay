// Small dependency-free helpers shared inside the route-agent module.

/** True for plain objects ({} or Object.create(null)); false for arrays, Maps, class instances, null, etc. */
export function isPlainObject(v) {
  if (v === null || typeof v !== 'object') return false
  const proto = Object.getPrototypeOf(v)
  return proto === Object.prototype || proto === null
}

/** Deep copy of plain JSON-like data. Throws TypeError for anything else (functions, Maps, Dates, class instances, cycles). */
export function deepClone(value, seen = new WeakSet()) {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
      throw new TypeError(`deepClone: unsupported value of type ${typeof value}`)
    }
    return value
  }
  if (seen.has(value)) throw new TypeError('deepClone: cyclic data is not supported')
  seen.add(value)
  let out
  if (Array.isArray(value)) {
    out = value.map((v) => deepClone(v, seen))
  } else if (isPlainObject(value)) {
    out = {}
    for (const key of Object.keys(value)) {
      // defineProperty so a key literally named "__proto__" stays an ordinary own property
      Object.defineProperty(out, key, { value: deepClone(value[key], seen), enumerable: true, writable: true, configurable: true })
    }
  } else {
    throw new TypeError('deepClone: only plain objects and arrays are supported')
  }
  seen.delete(value)
  return out
}

/** Recursively freeze arrays and plain objects. Returns the same value. */
export function deepFreeze(value) {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const key of Object.keys(value)) deepFreeze(value[key])
  }
  return value
}
