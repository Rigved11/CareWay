import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..')
const moduleDir = path.join(root, 'src', 'route-agent')
const DATA_HOSPITAL = path.join(root, 'src', 'data', 'hospital.js')
const DATA_DYPATIL = path.join(root, 'src', 'data', 'dypatil.js')

function listJs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name)
    return d.isDirectory() ? listJs(p) : p.endsWith('.js') ? [p] : []
  })
}

// Source text with comments removed, so checks look at code only.
function codeOf(file) {
  return fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

function importsOf(file) {
  const src = codeOf(file)
  const found = []
  for (const m of src.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) found.push(m[1])
  for (const m of src.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) found.push(m[1])
  for (const m of src.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)) found.push(m[1])
  return found
}

test('boundaries: the module exists and has source files', () => {
  assert.ok(fs.existsSync(moduleDir))
  assert.ok(listJs(moduleDir).length >= 5)
})

test('boundaries: route-agent depends only on itself, node built-ins, and (in map/maps.js) the two read-only data files', () => {
  for (const file of listJs(moduleDir)) {
    const rel = path.relative(root, file)
    for (const spec of importsOf(file)) {
      if (spec.startsWith('node:')) continue
      assert.ok(spec.startsWith('.'), `${rel} imports a package "${spec}". The module must have no dependencies`)
      const target = path.resolve(path.dirname(file), spec)
      assert.ok(target.endsWith('.js'), `${rel}: import "${spec}" must name the .js file`)
      if (target.startsWith(moduleDir + path.sep)) continue
      const allowedData = [DATA_HOSPITAL, DATA_DYPATIL].includes(target) && file === path.join(moduleDir, 'map', 'maps.js')
      assert.ok(allowedData, `${rel} imports "${spec}" which is outside the route-agent module`)
    }
  }
})

test('boundaries: nothing in route-agent touches the application, legacy engine, backend or UI', () => {
  const banned = ['engine/routing', 'services/backend', 'features/', 'App.jsx', 'react', 'simulation']
  for (const file of listJs(moduleDir)) {
    for (const spec of importsOf(file)) {
      for (const b of banned) assert.ok(!spec.includes(b), `${path.relative(root, file)} imports "${spec}"`)
    }
  }
})

test('boundaries: the map adapter never calls the mutating applyDirectory helper', () => {
  const src = codeOf(path.join(moduleDir, 'map', 'maps.js'))
  assert.ok(!src.includes('applyDirectory'))
})

test('boundaries: only named data exports are imported (no namespace import of the legacy map)', () => {
  const src = codeOf(path.join(moduleDir, 'map', 'maps.js'))
  assert.ok(!/import\s+\*\s+as/.test(src))
  assert.ok(!/from\s+['"][^'"]*routing/.test(src))
})

// ---------- Verifier independence ----------

const verifierDir = path.join(moduleDir, 'verifier')
const plannerDir = path.join(moduleDir, 'planner')
const VERIFIER_MAY_IMPORT = [
  path.join(moduleDir, 'contract.js'), path.join(moduleDir, 'policy.js'), path.join(moduleDir, 'util.js'), path.join(moduleDir, 'map', 'graph.js'),
]

test('independence: the Verifier imports only its own files, the contract, policy, util and the graph type', () => {
  const files = listJs(verifierDir)
  assert.ok(files.length >= 2, 'verifier files exist')
  for (const file of files) {
    for (const spec of importsOf(file)) {
      if (spec.startsWith('node:')) continue
      const target = path.resolve(path.dirname(file), spec)
      const own = target.startsWith(verifierDir + path.sep)
      assert.ok(own || VERIFIER_MAY_IMPORT.includes(target), `${path.relative(root, file)} imports "${spec}", which the Verifier may not depend on`)
    }
  }
})

test('independence: nothing in the Verifier imports the Planner, pipeline, agent or map registry, and the Planner never imports the Verifier', () => {
  for (const file of listJs(verifierDir)) {
    for (const spec of importsOf(file)) {
      for (const banned of ['planner', 'pipeline', 'agent', 'maps.js']) assert.ok(!spec.includes(banned), `${path.relative(root, file)} imports "${spec}"`)
    }
  }
  if (fs.existsSync(plannerDir)) {
    for (const file of listJs(plannerDir)) {
      for (const spec of importsOf(file)) assert.ok(!spec.includes('verifier'), `${path.relative(root, file)} imports "${spec}"`)
    }
  }
})

test('independence: the Verifier is a pure function of its inputs (no clock, randomness, environment or file access)', () => {
  for (const file of listJs(verifierDir)) {
    const code = codeOf(file)
    for (const banned of ['Date.now', 'new Date', 'Math.random', 'process.', 'require(', 'fs.', 'fetch(', 'globalThis']) {
      assert.ok(!code.includes(banned), `${path.relative(root, file)} uses ${banned}`)
    }
  }
})
