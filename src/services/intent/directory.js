// directory.js  (Intent Agent, Phase 1)
//
// The Intent Agent never imports the hospital directory directly, because the admin can
// add, rename, disable and remove destinations while the app is running.
// Instead the caller hands it a SNAPSHOT: a plain list like
//
//   [{ id: 'ortho', names: ['Orthopaedic OPD', 'हड्डी रोग OPD', 'अस्थिरोग OPD'], enabled: true, custom: false }, ...]
//
// This makes the agent easy to test (pass any list) and easy to move to a server in
// Phase 2 (the browser sends the snapshot along with the visitor's text).

/**
 * Build a snapshot from the project's directory entries.
 * @param {Array} entries  items like { id, nameKey, enabled, custom } (src/data/hospital.js shape)
 * @param {Object} strings the translation table S from src/i18n/strings.js ([en, hi, mr] per key)
 */
export function buildDirectory(entries = [], strings = {}) {
  return entries.map((d) => ({
    id: d.id,
    names: (strings[d.nameKey] || []).filter(Boolean),
    enabled: d.enabled !== false, // same rule the old mock used
    custom: !!d.custom,
  }))
}

/** Only the destinations a visitor is allowed to be sent to right now. */
export const enabledEntries = (directory = []) => directory.filter((d) => d.enabled !== false)

/** The set of IDs the agent may return. */
export const enabledIds = (directory = []) => new Set(enabledEntries(directory).map((d) => d.id))
