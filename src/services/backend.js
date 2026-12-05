// MOCK BACKEND. Every function here has the same async shape the multi-agent backend will expose.
// To connect the real orchestrator later: keep the `agents.*` signatures, replace the bodies with fetch()/WebSocket calls,
// and replace `store` subscriptions with the live status feed. Patient and staff UIs import nothing else.
import { ASSET_DEFS, DEST_SEED, applyDirectory, destById, nodeById } from '../data/hospital'
import S from '../i18n/strings'
import { seedHistory, seedAudit } from './analyticsSeed'
import { rosterById } from '../data/staff'
import { findRoutes, verifyRoute } from '../engine/routing'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const rid = (n = 4) => Array.from({ length: n }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('')
export const TERMINAL = ['resolved', 'cancelled']

// ---------- live store (conditions, requests, journeys, event log) ----------
const initialConditions = () => Object.fromEntries(ASSET_DEFS.map((a) => [a.id, { id: a.id, edgeId: a.edgeId, kind: a.kind, nameKey: a.nameKey, status: 'open', since: Date.now(), lastVerifiedAt: Date.now(), source: 'feed', note: '', expectedBack: '', by: '' }]))

const MIN = 60_000
function seedRequests() {
  const now = Date.now()
  const tl = (list) => list.map(([m, status, by, note]) => ({ t: now - m * MIN, status, by, note }))
  const base = { simulated: true, messages: [], consent: true }
  const open = [
    { ...base, id: 'REQ-7C21', journey: 'anon-3d9a', kind: 'help', urgent: false, reason: 'asked', status: 'received', location: 'rec', destination: 'ortho', needs: { stepFree: true, wheelchair: true }, completedSteps: 1, language: 'mr', createdAt: now - 3 * MIN, updatedAt: now - 3 * MIN, timeline: tl([[3, 'received', 'visitor', 'Request sent with visitor consent']]) },
    { ...base, id: 'REQ-91B4', journey: 'anon-91de', kind: 'help', urgent: false, reason: 'no_verified_route', status: 'on_way', assignee: 'porter1', etaMin: 1, location: 'g_l1', destination: 'pharm', needs: { stepFree: true, walker: true, rest: true }, completedSteps: 2, language: 'hi', createdAt: now - 8 * MIN, updatedAt: now - 2 * MIN, timeline: tl([[8, 'received', 'visitor', 'Request sent with visitor consent'], [6, 'assigned', 'Patient Support Desk', 'Accepted and assigned to Wheelchair Porter P-12'], [2, 'on_way', 'Wheelchair Porter P-12', 'On the way, about 1 min']]) },
  ]
  const done = (id, journey, reason, loc, dest, needs, lang, startedAgo, ackMin, hereMin, resMin, assignee, outcome, kind = 'help') => ({
    ...base, id, journey, kind, urgent: kind === 'emergency', reason, status: 'resolved', assignee, outcome, location: loc, destination: dest, needs, completedSteps: 2, language: lang,
    createdAt: now - startedAgo * MIN, updatedAt: now - (startedAgo - resMin) * MIN, resolvedAt: now - (startedAgo - resMin) * MIN, acknowledgedAt: now - (startedAgo - ackMin) * MIN,
    timeline: tl([[startedAgo, kind === 'emergency' ? 'alerted' : 'received', 'visitor', kind === 'emergency' ? 'Emergency tapped. Sent directly to staff, no consent step.' : 'Request sent with visitor consent'], [startedAgo - ackMin, kind === 'emergency' ? 'acknowledged' : 'assigned', 'Patient Support Desk', 'Accepted'], [startedAgo - hereMin, 'here', 'Staff', 'Arrived with visitor'], [startedAgo - resMin, 'resolved', 'Staff', 'Resolved']]),
  })
  const history = [
    done('REQ-4A10', 'anon-c5e2', 'asked', 'ent', 'radio', { stepFree: true, wheelchair: true }, 'en', 190, 1, 6, 14, 'porter1', 'escorted'),
    done('REQ-3F88', 'anon-0b71', 'no_verified_route', 'f_l1', 'ortho', { stepFree: true, walker: true }, 'hi', 150, 2, 7, 12, 'nurse1', 'wheelchair'),
    done('EMG-52D7', 'anon-7e04', 'emergency', 'g_l2', null, { stepFree: true }, 'mr', 120, 1, 3, 9, 'security1', 'clinical', 'emergency'),
    done('REQ-2B63', 'anon-a9f1', 'asked', 'rec', 'pharm', { stepFree: true, rest: true }, 'mr', 95, 2, 5, 11, 'support1', 'referred'),
    done('REQ-1E47', 'anon-48cc', 'missed_turns', 'rad', 'ortho', { stepFree: true }, 'en', 60, 1, 4, 8, 'porter2', 'helped'),
    done('REQ-0D12', 'anon-d230', 'asked', 'ent', 'rec', { stepFree: true, wheelchair: true }, 'hi', 35, 3, 8, 13, 'porter1', 'escorted'),
  ]
  return [...open, ...history]
}

const defaultConfig = () => ({
  hospital: { name: '', address: '12 Hospital Road, Pune (sample address)', helpline: '5994 (sample line)' },
  languages: { enabled: { en: true, hi: true, mr: true }, default: 'en' },
  a11y: { large: false, contrast: false, readAloud: false },
  notify: { requestToasts: true, staleFeed: true, noRoute: true, waitWarnMin: 5 },
  retention: { journeys: 14, requests: 90, audit: 365 },
  access: { staffUpdateAssets: true, staffViewHistory: true, adminViewRecords: true, adminEditDirectory: true, adminEditAssets: true },
})
const seedDirectory = () => DEST_SEED.map((d) => ({ ...d, access: { ...d.access } }))

let state = { conditions: initialConditions(), requests: seedRequests(), journeys: [], events: [], stale: false, settings: { autoStaff: true },
  directory: seedDirectory(), config: defaultConfig(), staffDuty: {}, audit: seedAudit(), journeyLog: [], feedback: [], plans: { total: 0, verified: 0 }, history: seedHistory() }
const listeners = new Set()
const emit = () => { state = { ...state }; listeners.forEach((l) => l()) }
const audit = (actor, action, detail = '', cat = 'system') => { state.audit = [{ t: Date.now(), actor, action, detail, cat }, ...state.audit].slice(0, 300) }
const ACTOR = (src, by) => (src === 'admin' ? 'Administrator' : src === 'staff' ? by || 'Staff' : 'Simulated feed')
const log = (type, data = {}) => { state.events = [{ t: Date.now(), type, ...data }, ...state.events].slice(0, 120) }

function patchRequest(id, patch, entry) {
  const r = state.requests.find((x) => x.id === id)
  if (!r) return null
  const now = Date.now()
  const timeline = entry ? [...(r.timeline || []), { t: now, ...entry }] : r.timeline
  const next = { ...r, ...patch, timeline, updatedAt: now }
  state.requests = state.requests.map((x) => (x.id === id ? next : x))
  log('request', { id, kind: r.kind, status: next.status, by: entry?.by, note: patch.status && patch.status !== r.status ? undefined : entry?.note })
  if (entry) audit(entry.by === 'visitor' ? 'Visitor (anonymous)' : entry.by === 'system' ? 'System' : entry.by || 'Staff', `${r.kind === 'emergency' ? 'Emergency' : 'Request'} ${next.status.replace('_', ' ')}`, `${id} (${r.journey}): ${entry.note ?? ''}`, r.kind === 'emergency' ? 'emergency' : 'request')
  emit()
  return next
}

function logJourney(j, outcome) {
  if (state.journeyLog.some((x) => x.id === j.id)) return
  const rs = state.requests.filter((r) => r.journey === j.id)
  const minutes = Math.max(1, Math.round((j.route?.minutes ?? 5) + (j.replans || 0)))
  state.journeyLog = [{ id: j.id, language: j.language, needs: j.needs, dest: j.dest, start: j.start, endedAt: Date.now(), minutes, replans: j.replans || 0, wrong: j.wrong || 0, outcome, helped: rs.some((r) => r.kind === 'help'), emergency: rs.some((r) => r.kind === 'emergency'), simulated: !!j.simulated }, ...state.journeyLog].slice(0, 500)
}

export const store = {
  getState: () => state,
  subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn) },
  setSetting(k, v) { if (state.settings[k] === v) return; state.settings = { ...state.settings, [k]: v }; emit() },

  /** Staff, admin or the demo panel: set lift or corridor status ('open' | 'out' | 'closed' | 'restricted'). */
  setAssetStatus(id, status, meta = {}) {
    const c = state.conditions[id]; if (!c || (c.status === status && !meta.note)) return
    state.conditions = { ...state.conditions, [id]: { ...c, status, since: c.status === status ? c.since : Date.now(), lastVerifiedAt: Date.now(), source: meta.source ?? 'feed', note: status === 'open' ? '' : meta.note ?? '', expectedBack: status === 'open' ? '' : meta.expectedBack ?? '', by: meta.by ?? '' } }
    log('asset', { id, status, by: meta.by, source: meta.source ?? 'feed', note: meta.note })
    audit(ACTOR(meta.source, meta.by), 'Lift/corridor status changed', `${S[c.nameKey]?.[0] ?? id} set to ${status}${meta.note ? ` (${meta.note})` : ''}`, 'lift'); emit()
  },
  /** Staff physically confirms an asset's status. Refreshes its "last verified" stamp. */
  confirmAsset(id, by = 'Staff') {
    const c = state.conditions[id]; if (!c) return
    state.conditions = { ...state.conditions, [id]: { ...c, lastVerifiedAt: Date.now(), source: 'staff', by } }
    log('asset', { id, status: c.status, by, source: 'staff', note: 'Confirmed on site' }); audit(by, 'Status confirmed on site', S[c.nameKey]?.[0] ?? id, 'lift'); emit()
  },
  reopenAll() { state.conditions = initialConditions(); state.stale = false; log('asset', { id: 'all', status: 'open' }); audit('Administrator / staff', 'All lifts and corridors reopened', '', 'lift'); emit() },
  /** Simulate a feed outage: lift data stops refreshing, so the Verifier must refuse routes that depend on it. */
  setStale(on) {
    state.stale = on
    const stamp = on ? Date.now() - 200_000 : Date.now()
    state.conditions = Object.fromEntries(Object.entries(state.conditions).map(([k, c]) => [k, { ...c, lastVerifiedAt: stamp }]))
    log('feed', { stale: on }); audit('Simulation control', on ? 'Lift feed frozen (simulated outage)' : 'Lift feed restored', '', 'lift'); emit()
  },

  /** Phase 1 API (visitor side and demo panel). Appends to the request timeline when the status changes. */
  updateRequest(id, patch) {
    const r = state.requests.find((x) => x.id === id); if (!r) return
    const note = patch.status === 'assigned' ? 'Assigned (simulated responder)' : patch.status === 'on_way' ? `On the way, about ${patch.etaMin ?? 2} min` : patch.status === 'here' ? 'Arrived with visitor' : patch.status === 'acknowledged' ? 'Acknowledged (simulated responder)' : patch.status === 'cancelled' ? 'Cancelled by visitor' : undefined
    patchRequest(id, { assignee: patch.status === 'assigned' || patch.status === 'acknowledged' ? 'demo' : r.assignee, ...patch }, patch.status ? { status: patch.status, by: patch.status === 'cancelled' ? 'visitor' : 'system', note } : null)
  },
  addRequest(req) { state.requests = [req, ...state.requests]; log('request', { id: req.id, kind: req.kind, status: req.status }); emit() },
  getRequest: (id) => state.requests.find((r) => r.id === id),

  /** Staff actions. Every action is validated here so the UI cannot skip a step. */
  staffAct(id, action, p = {}) {
    const r = state.requests.find((x) => x.id === id); if (!r) return false
    const by = p.by || 'Staff'
    const em = r.kind === 'emergency'
    const dead = TERMINAL.includes(r.status)
    const who = (a) => rosterById[a]?.label ?? 'Staff'
    if (dead && !['note'].includes(action)) return false
    switch (action) {
      case 'accept':
        if (!['received', 'alerted'].includes(r.status)) return false
        patchRequest(id, { status: em ? 'acknowledged' : 'assigned', assignee: p.assignee, acknowledgedAt: Date.now() }, { status: em ? 'acknowledged' : 'assigned', by, note: em ? `Emergency acknowledged. ${who(p.assignee)} taking over.` : `Accepted and assigned to ${who(p.assignee)}` })
        return true
      case 'reassign':
        patchRequest(id, { assignee: p.assignee }, { by, note: `Reassigned to ${who(p.assignee)}` }); return true
      case 'enroute':
        if (!['assigned', 'acknowledged', 'on_way'].includes(r.status)) return false
        patchRequest(id, { status: 'on_way', etaMin: p.etaMin ?? 2 }, { status: 'on_way', by, note: `On the way, about ${p.etaMin ?? 2} min` }); return true
      case 'here':
        if (!['assigned', 'acknowledged', 'on_way'].includes(r.status)) return false
        patchRequest(id, { status: 'here' }, { status: 'here', by, note: 'Arrived with visitor' }); return true
      case 'resolve':
        patchRequest(id, { status: 'resolved', outcome: p.outcome, resolvedAt: Date.now() }, { status: 'resolved', by, note: `Resolved${p.outcome ? ': ' + p.outcome : ''}` }); return true
      case 'message':
        patchRequest(id, { messages: [...(r.messages || []), { t: Date.now(), key: p.key, by }] }, { by, note: `Quick reply sent to visitor (${p.label ?? p.key})` }); return true
      case 'security':
        patchRequest(id, {}, { by, note: 'Security desk alerted to visitor location (simulated notification)' }); return true
      case 'code':
        patchRequest(id, { codeLog: [...(r.codeLog || []), { t: Date.now(), code: p.code, by }] }, { by, note: `Staff logged: ${p.code} activated by authorised staff on ${p.line}. Not triggered by CareWay.` }); return true
      case 'note':
        patchRequest(id, {}, { by, note: p.note }); return true
      default: return false
    }
  },

  /** Journeys: visitor app publishes its own; the simulator publishes the rest. */
  publishJourney(j) {
    const i = state.journeys.findIndex((x) => x.id === j.id)
    const prev = i >= 0 ? state.journeys[i] : null
    const next = { ...(prev || {}), ...j, updatedAt: Date.now() }
    state.journeys = i >= 0 ? state.journeys.map((x, k) => (k === i ? next : x)) : [next, ...state.journeys]
    if (next.status === 'arrived' && prev?.status !== 'arrived') logJourney(next, 'arrived')
    emit()
  },
  removeJourney(id) {
    const j = state.journeys.find((x) => x.id === id); if (!j) return
    if (j.status !== 'arrived') logJourney(j, j.status === 'emergency' ? 'emergency' : 'abandoned')
    state.journeys = state.journeys.filter((x) => x.id !== id); emit()
  },
  /** Planner/Verifier outcome counter (feeds the "verified-route %" KPI). */
  recordPlan(verified) { state.plans = { total: state.plans.total + 1, verified: state.plans.verified + (verified ? 1 : 0) } },

  /* ---------- Phase 3: administration ---------- */
  setConfig(section, patch, note) {
    state.config = { ...state.config, [section]: { ...state.config[section], ...patch } }
    audit('Administrator', 'Settings changed', note ?? `${section}: ${Object.entries(patch).map(([k, v]) => `${k} = ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ')}`, section === 'retention' || section === 'access' ? 'privacy' : 'config'); emit()
  },
  setDuty(id, on) { state.staffDuty = { ...state.staffDuty, [id]: on }; audit('Administrator', 'Staff availability changed', `${rosterById[id]?.label ?? id}: ${on ? 'on duty' : 'off duty'}`, 'config'); emit() },
  addAudit(actor, action, detail, cat) { audit(actor, action, detail, cat); emit() },
  /** Directory management. Custom entries attach to an existing checkpoint on the approved floor plan. */
  directoryAct(action, p = {}) {
    const find = (id) => state.directory.find((d) => d.id === id)
    const sync = () => { applyDirectory(state.directory); emit() }
    if (action === 'add') {
      const en = (p.names?.en ?? '').trim(); if (!en || !nodeById[p.node]) return false
      let id = 'x-' + en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (find(id)) id += '-' + rid(2).toLowerCase()
      S['d_' + id] = [en, (p.names.hi || en).trim(), (p.names.mr || en).trim()]
      state.directory = [...state.directory, { id, node: p.node, nameKey: 'd_' + id, floor: nodeById[p.node].floor, icon: p.icon || 'Building2', category: p.category || 'Clinic', enabled: true, custom: true, access: { stepFreeEntrance: true, wheelchair: true, restroom: false, seating: false, note: '', ...p.access } }]
      audit('Administrator', 'Directory entry added', `${en} on ${nodeById[p.node].floor === 0 ? 'Ground' : 'Floor 1'}`, 'directory'); sync(); return id
    }
    const d = find(p.id); if (!d) return false
    if (action === 'update') {
      if (p.names) { const row = S[d.nameKey] ?? ['', '', '']; S[d.nameKey] = [p.names.en?.trim() || row[0], p.names.hi?.trim() || p.names.en?.trim() || row[1], p.names.mr?.trim() || p.names.en?.trim() || row[2]] }
      const node = p.node && nodeById[p.node] ? p.node : d.node
      state.directory = state.directory.map((x) => (x.id === d.id ? { ...x, node, floor: nodeById[node].floor, icon: p.icon ?? x.icon, category: p.category ?? x.category, access: { ...x.access, ...p.access } } : x))
      audit('Administrator', 'Directory entry edited', `${S[d.nameKey][0]}`, 'directory'); sync(); return true
    }
    if (action === 'toggle') {
      if (d.locked) return false
      state.directory = state.directory.map((x) => (x.id === d.id ? { ...x, enabled: !x.enabled } : x))
      audit('Administrator', d.enabled ? 'Directory entry disabled' : 'Directory entry enabled', `${S[d.nameKey][0]}: ${d.enabled ? 'hidden from visitors' : 'visible to visitors'}`, 'directory'); sync(); return true
    }
    if (action === 'remove') {
      if (!d.custom) return false
      state.directory = state.directory.filter((x) => x.id !== d.id)
      audit('Administrator', 'Directory entry removed', S[d.nameKey][0], 'directory'); sync(); return true
    }
    return false
  },
  /** Simulated retention job. Removes anonymous records older than the configured retention. */
  purge(dry = false) {
    const { journeys, requests: rq, audit: au } = state.config.retention, now = Date.now(), D = 86_400_000
    const keepJ = state.journeyLog.filter((x) => now - x.endedAt <= journeys * D), keepF = state.feedback.filter((x) => now - x.t <= journeys * D)
    const keepR = state.requests.filter((x) => !TERMINAL.includes(x.status) || now - (x.resolvedAt ?? x.updatedAt) <= rq * D)
    const keepA = state.audit.filter((x) => now - x.t <= au * D)
    const n = { journeys: state.journeyLog.length - keepJ.length + state.feedback.length - keepF.length, requests: state.requests.length - keepR.length, audit: state.audit.length - keepA.length }
    if (!dry) { state.journeyLog = keepJ; state.feedback = keepF; state.requests = keepR; state.audit = keepA; audit('Administrator', 'Retention purge run', `Removed ${n.journeys} journey/feedback, ${n.requests} request and ${n.audit} audit records`, 'privacy'); emit() }
    return n
  },
}

// The live monitor re-stamps healthy assets regularly (stops while the feed is "stale").
if (typeof window !== 'undefined' && !window.__cwHeartbeat) {
  window.__cwHeartbeat = setInterval(() => {
    if (state.stale) return
    state.conditions = Object.fromEntries(Object.entries(state.conditions).map(([k, c]) => [k, c.source === 'staff' && c.status !== 'open' ? c : { ...c, lastVerifiedAt: Date.now() }]))
    emit()
  }, 10_000)
}

// ---------- agents ----------
const KW = {
  dest: {
    ortho: ['ortho', 'bone', 'fracture', 'हड्डी', 'अस्थि', 'ऑर्थो', 'ऑर्थोपेडिक'],
    radio: ['x-ray', 'xray', 'x ray', 'mri', 'radiology', 'scan', ' ct', 'एक्स-रे', 'एक्सरे', 'एक्स रे', 'रेडियोलॉजी', 'रेडिओलॉजी', 'स्कैन', 'स्कॅन'],
    pharm: ['pharmacy', 'medicine', 'chemist', 'दवा', 'दवाई', 'फार्मेसी', 'फार्मसी', 'औषध'],
    rec: ['reception', 'billing', 'bill', 'payment', 'रिसेप्शन', 'बिलिंग', 'बिल'],
    cas: ['casualty', 'कैज़ुअल्टी', 'कैजुअल्टी', 'कॅज्युअल्टी'],
  },
  needs: {
    wheelchair: ['wheelchair', 'wheel chair', 'व्हीलचेयर', 'व्हील चेयर', 'व्हीलचेअर', 'व्हील चेअर'],
    walker: ['walker', 'crutch', 'walking stick', 'वॉकर', 'बैसाखी', 'कुबड्या', 'काठी'],
    rest: ['tire', 'tired', 'rest', 'sit down', 'थक', 'आराम', 'थकतो', 'दमतो', 'विश्रांती'],
    stepFree: ['no stairs', 'step-free', 'step free', 'without stairs', 'सीढ़ी', 'पायऱ्या', 'पायऱ्यां'],
  },
  urgent: ['emergency', 'accident', 'chest pain', 'bleeding', 'आपात', 'आपातकाल', 'आणीबाणी', 'अपघात', 'खून', 'रक्त'],
}
const has = (text, words) => words.some((w) => text.includes(w))

export const agents = {
  intent: {
    /** Intent agent: free text (EN/HI/MR) -> structured selection. Replace with the LLM call; keep the return shape. */
    async parse({ text }) {
      await wait(650)
      const s = ` ${text.toLowerCase()} `
      const on = (k) => destById[k] && destById[k].enabled !== false
      const custom = state.directory.filter((d) => d.custom && d.enabled).find((d) => (S[d.nameKey] || []).some((n) => n && s.includes(n.toLowerCase())))
      const destination = Object.keys(KW.dest).find((k) => on(k) && has(s, KW.dest[k])) || custom?.id || null
      const needs = {}
      for (const k in KW.needs) if (has(s, KW.needs[k])) needs[k] = true
      const urgent = has(s, KW.urgent)
      return { destination, needs, urgent, confidence: destination ? 0.9 : 0.2 }
    },
  },
  planner: {
    async plan({ from, to, needs }) {
      await wait(750)
      return findRoutes({ from, to, needs, conditions: state.conditions })
    },
  },
  verifier: {
    /** Always evaluates against the CURRENT live conditions, never a cached result. */
    async verify({ route, needs }) {
      await wait(650)
      return verifyRoute(route, needs, state.conditions, Date.now())
    },
    verifyNow({ route, needs }) { return verifyRoute(route, needs, state.conditions, Date.now()) },
  },
  assistance: {
    /** Staff request, only after explicit visitor consent. Payload contains no name, phone or medical data. */
    async requestHelp({ journey, location, destination, needs, completedSteps, language, reason = 'asked' }) {
      await wait(500)
      const id = `REQ-${rid(4)}`
      const req = { id, journey: journey ?? `anon-${rid(4).toLowerCase()}`, kind: 'help', urgent: false, reason, status: 'received', location, destination, needs, completedSteps, language, createdAt: Date.now(), updatedAt: Date.now(), consent: true, simulated: false, messages: [], timeline: [{ t: Date.now(), status: 'received', by: 'visitor', note: 'Request sent with visitor consent' }] }
      state.requests = [req, ...state.requests]; log('request', { id, status: 'received', kind: 'help' }); audit('Visitor (anonymous)', 'Assistance requested', `${id} (${req.journey}), visitor consent given`, 'request'); emit()
      // Demo auto-responder. Only fires while "simulate staff" is on (patient-only view); staff using the dashboard turn it off.
      setTimeout(() => { const r = store.getRequest(id); if (state.settings.autoStaff && r && r.status === 'received') store.updateRequest(id, { status: 'assigned' }) }, 2200)
      setTimeout(() => { const r = store.getRequest(id); if (state.settings.autoStaff && r && r.status === 'assigned' && r.assignee === 'demo') store.updateRequest(id, { status: 'on_way', etaMin: 2 }) }, 5200)
      return req
    },
    /** Emergency handover: sent straight to staff (no consent step). Never gives medical advice or triggers hospital codes. */
    async emergency({ journey, location, destination, needs, completedSteps, language }) {
      await wait(300)
      const id = `EMG-${rid(4)}`
      const req = { id, journey: journey ?? `anon-${rid(4).toLowerCase()}`, kind: 'emergency', urgent: true, reason: 'emergency', status: 'alerted', location, destination, needs, completedSteps, language, createdAt: Date.now(), updatedAt: Date.now(), simulated: false, messages: [], timeline: [{ t: Date.now(), status: 'alerted', by: 'visitor', note: 'Emergency tapped. Sent directly to staff, no consent step.' }] }
      state.requests = [req, ...state.requests]; log('request', { id, status: 'alerted', kind: 'emergency' }); audit('Visitor (anonymous)', 'Emergency alert sent', `${id} (${req.journey}), sent directly to staff`, 'emergency'); emit()
      setTimeout(() => { const r = store.getRequest(id); if (state.settings.autoStaff && r && r.status === 'alerted') store.updateRequest(id, { status: 'acknowledged' }) }, 4500)
      return req
    },
    cancel(id) { store.updateRequest(id, { status: 'cancelled' }) },
  },
  feedback: {
    async submit(payload) { await wait(400); log('feedback', { rating: payload.rating }); state.feedback = [{ t: Date.now(), simulated: false, ...payload }, ...state.feedback]; audit('Visitor (anonymous)', 'Feedback submitted', `${payload.rating}/5 confidence`, 'request'); emit(); return { ok: true } },
  },
}
