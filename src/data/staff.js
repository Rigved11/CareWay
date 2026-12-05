// Static staff-side reference data (roster, quick replies, outcomes). A real deployment loads these from the hospital directory.
// No personal names: staff are shown by role and desk, visitors by anonymous journey ID.
export const ROSTER = [
  { id: 'nurse1', label: 'Floor 1 Nurse Station', short: 'N1', roleKey: 'role_nurse', role: 'Nurse', unit: 'Floor 1' },
  { id: 'porter1', label: 'Wheelchair Porter P-12', short: 'P12', roleKey: 'role_porter', role: 'Porter', unit: 'Ground' },
  { id: 'porter2', label: 'Wheelchair Porter P-07', short: 'P07', roleKey: 'role_porter', role: 'Porter', unit: 'Floor 1' },
  { id: 'support1', label: 'Patient Support Desk', short: 'PS', roleKey: 'role_support', role: 'Patient support', unit: 'Ground' },
  { id: 'security1', label: 'Security Desk', short: 'SD', roleKey: 'role_security', role: 'Security', unit: 'Ground' },
  { id: 'demo', label: 'Demo responder (simulated)', short: 'DR', roleKey: 'role_support', role: 'Simulated', unit: 'Prototype', hidden: true },
]
export const rosterById = Object.fromEntries(ROSTER.map((r) => [r.id, r]))
export const SELECTABLE = ROSTER.filter((r) => !r.hidden)

// Quick replies are the only messages staff can send. Each key exists in the visitor string table (EN/HI/MR),
// so the visitor reads them in their own language. No free text: nothing here can become medical advice.
export const QUICK_MESSAGES = [
  { key: 'msg_stay', label: 'Stay where you are' },
  { key: 'msg_wait2', label: 'Reaching you in about 2 minutes' },
  { key: 'msg_lift', label: 'Wait at the lift lobby' },
  { key: 'msg_desk', label: 'Come to the nearest information desk' },
]

export const OUTCOMES = {
  help: [
    { id: 'helped', label: 'Visitor helped on the spot' },
    { id: 'escorted', label: 'Escorted to destination' },
    { id: 'wheelchair', label: 'Wheelchair or porter arranged' },
    { id: 'referred', label: 'Referred to information desk' },
    { id: 'left', label: 'Visitor no longer needed help' },
  ],
  emergency: [
    { id: 'clinical', label: 'Handed to clinical team' },
    { id: 'casualty', label: 'Taken to Casualty' },
    { id: 'false_alarm', label: 'Stood down, no emergency' },
  ],
}
export const outcomeLabel = (id) => [...OUTCOMES.help, ...OUTCOMES.emergency].find((o) => o.id === id)?.label ?? '—'

// Hospital emergency codes are activated by authorised staff on this number. CareWay never triggers them.
export const CODE_LINE = '5994'
export const HOSPITAL_CODES = ['Code Blue', 'Code Red', 'Code Black', 'Other code']

export const REASONS = {
  asked: 'Visitor asked for help',
  no_verified_route: 'No verified route',
  missed_turns: 'Repeated missed turns',
  emergency: 'Emergency',
}
export const LANG_NAME = { en: 'English', hi: 'Hindi', mr: 'Marathi' }
export const NEED_LABELS = { stepFree: 'Step-free', wheelchair: 'Wheelchair', walker: 'Walker / crutches', rest: 'Rest stops' }
