// rules.js  (Intent Agent, Phase 1)
//
// THE KEYWORD ENGINE: an improved version of the old KW lists that lived in backend.js.
// It never calls the internet, so it is fast, free and predictable. Phase 2 keeps it as
// the safety net: if the AI model is slow, down, or answers nonsense, this still works.
//
// HOW A MESSAGE IS ANALYSED (read top to bottom):
//   1. Clean the text and split it into words            (normalize.js)
//   2. Cut the words into CLAUSES ("..., and ..., but ...") so a "no" in one idea
//      cannot cancel a word in another idea.
//   3. DESTINATIONS: find directory words ("x-ray", "दवा*", custom names), ignore the ones
//      that are negated or are only the visitor's current location.
//   4. EMERGENCY: strong phrases first; then ambiguous words judged by context.
//   5. NEEDS: wheelchair / walker / rest / step-free, with negation handled.
//   6. Return { destination, needs, urgent, confidence } (+ extra info for tests and Phase 2).
//
// SAFETY BIAS (a deliberate design choice):
//   * A wrongly detected NEED just gives a more careful route; a missed need could send a
//     wheelchair user toward stairs. So negation only counts when it is clearly attached
//     to the word it cancels.
//   * A wrongly raised EMERGENCY only shows a banner the visitor can ignore; a missed one
//     could cost time. So we lean towards raising it. The banner never dispatches staff by
//     itself: a person must still tap the button (existing app behaviour).

import { normalizeText, tokenize } from './normalize.js'
import { LEXICON, NEED_KEYS } from './lexicon.js'
import { enabledEntries } from './directory.js'

const MAX_TEXT_LENGTH = 1000 // ignore anything past this; real requests are short

// ---------------------------------------------------------------------------
// Small word sets, built from lexicon.js (normalized so they compare equal to tokens)
// ---------------------------------------------------------------------------
const toSet = (list) => new Set(list.map(normalizeText))
const NEG = {
  before: toSet(LEXICON.negation.before),
  after: toSet(LEXICON.negation.after),
  without: toSet(LEXICON.negation.without),
  inability: toSet(LEXICON.negation.inability),
  needWords: toSet(LEXICON.negation.needWords),
}
const BREAKERS = toSet(LEXICON.clauseBreakers)
const STAIRS_CUES = toSet(LEXICON.stairs.cues)
const PROBLEM_WORDS = toSet(LEXICON.stairs.problemWords)
const ORIGIN_BEFORE = toSet(LEXICON.origin.before)
const ORIGIN_AFTER = toSet(LEXICON.origin.after)

// How many words around a match we look at for a negator: { before, after }.
const NEED_WINDOW = { before: 4, after: 2 }
const DEST_WINDOW = { before: 4, after: 1 }
const EMERGENCY_WINDOW = { before: 2, after: 2 }
const NEAR_GAP = 2 // words allowed between the two halves of an emergency pair

// ---------------------------------------------------------------------------
// 1. Finding terms in the word list
// ---------------------------------------------------------------------------
const compiled = new Map()

/** 'medicine*' -> { tokens: ['medicine'], prefix: true }   'x ray' -> { tokens: ['x','ray'], prefix: false } */
function compileTerm(raw) {
  if (!compiled.has(raw)) {
    const prefix = raw.endsWith('*')
    compiled.set(raw, { tokens: tokenize(prefix ? raw.slice(0, -1) : raw), prefix })
  }
  return compiled.get(raw)
}

/** All places where one term occurs. Whole words only, unless the term ends with *. */
function findTerm(tokens, raw) {
  const { tokens: want, prefix } = compileTerm(raw)
  const hits = []
  if (want.length === 0) return hits
  for (let i = 0; i + want.length <= tokens.length; i++) {
    let ok = true
    for (let j = 0; j < want.length && ok; j++) {
      const have = tokens[i + j]
      ok = prefix && j === want.length - 1 ? have.startsWith(want[j]) : have === want[j]
    }
    if (ok) hits.push({ start: i, end: i + want.length })
  }
  return hits
}

/** Occurrences of any term in a list. */
const findAny = (tokens, list) => list.flatMap((raw) => findTerm(tokens, raw))
const hasAny = (tokens, list) => list.some((raw) => findTerm(tokens, raw).length > 0)

/** Two terms close together in the same clause, in either order (emergency pairs). */
function findNear(ctx, a, b) {
  const hits = []
  for (const x of findTerm(ctx.tokens, a)) {
    for (const y of findTerm(ctx.tokens, b)) {
      if (x.start < y.end && y.start < x.end) continue // same word
      if (ctx.ids[x.start] !== ctx.ids[y.start]) continue // different clauses
      const between = x.start < y.start ? y.start - x.end : x.start - y.end
      if (between <= NEAR_GAP) hits.push({ start: Math.min(x.start, y.start), end: Math.max(x.end, y.end) })
    }
  }
  return hits
}

const span = (ctx, hit) => ctx.tokens.slice(hit.start, hit.end).join(' ')

// ---------------------------------------------------------------------------
// 2. Clauses and negation
// ---------------------------------------------------------------------------

/** Give every word a clause number. Separators ("|", "and", "but", "और"...) get their own number. */
function clauseIds(tokens) {
  let id = 0
  return tokens.map((t) => {
    if (t !== '|' && !BREAKERS.has(t)) return id
    id += 1
    const own = id
    id += 1
    return own
  })
}

/** "नहीं मिल रही" (can't find): the "nahi" belongs to the finding, not to the word before it. */
const isFindVerb = (word) => word !== undefined && LEXICON.negation.findVerbs.some((raw) => findTerm([word], raw).length > 0)

const clauseHas = (ctx, clause, set) => ctx.tokens.some((t, k) => ctx.ids[k] === clause && set.has(t))

/**
 * How many negators are attached to the match at [start, end)?
 * An odd number means "negated" (two negators cancel out).
 *
 *   "I do not need a wheelchair"             -> 1 negator  -> negated
 *   "I cannot walk without a wheelchair"     -> "without" is cancelled by "cannot" -> 0 -> NOT negated
 *   "व्हीलचेयर नहीं चाहिए"                     -> "नहीं" after the word -> negated
 */
function negationCount(ctx, start, end, window) {
  const { tokens, ids } = ctx
  const clause = ids[start]
  const sameClause = (k) => k >= 0 && k < tokens.length && ids[k] === clause
  const cancelledByInability = (word) => NEG.without.has(word) && clauseHas(ctx, clause, NEG.inability)

  let count = 0
  for (let k = start - 1; k >= start - window.before && sameClause(k); k--) {
    if (NEG.before.has(tokens[k]) && !cancelledByInability(tokens[k])) count++
  }
  // "…की जरूरत नहीं": after a "need" word the negator may be one word further away.
  let reach = window.after
  for (let k = end; k < end + 2 && sameClause(k); k++) if (NEG.needWords.has(tokens[k])) reach = window.after + 2
  for (let k = end; k < end + reach && sameClause(k); k++) {
    if (NEG.after.has(tokens[k]) && !cancelledByInability(tokens[k]) && !isFindVerb(tokens[k + 1])) count++
  }
  return count
}

const isNegated = (ctx, hit, window) => negationCount(ctx, hit.start, hit.end, window) % 2 === 1

// ---------------------------------------------------------------------------
// 3. Destinations
// ---------------------------------------------------------------------------

/**
 * Directory names become search terms too. "Radiology (X-ray, MRI, CT)" is searched as
 * "radiology", "x-ray", "mri" and "ct"; each language's name is included. This is how
 * custom destinations added by the admin are recognised.
 */
function nameTerms(names = []) {
  const terms = new Set()
  for (const name of names) {
    for (const part of [name, ...String(name).split(/[()/,;|&]|\band\b/i)]) {
      const norm = normalizeText(part)
      if (norm.includes('|') || norm.replace(/ /g, '').length < 3) continue
      const lastWord = norm.split(' ').pop()
      // Devanagari words take endings (कार्डियोलॉजीला), so allow them after the stem.
      terms.add(/[\u0900-\u097F]/.test(lastWord) ? `${norm}*` : norm)
    }
  }
  return [...terms]
}

function findDestinations(ctx, directory) {
  const candidates = []
  for (const entry of enabledEntries(directory)) {
    const terms = [...(LEXICON.destinations[entry.id] || []), ...nameTerms(entry.names)]
    for (const hit of findAny(ctx.tokens, terms)) {
      const before = (n) => ctx.tokens[hit.start - n]
      candidates.push({
        id: entry.id,
        ...hit,
        negated: isNegated(ctx, hit, DEST_WINDOW),
        // "I am AT reception" / "from radiology" / "रेडियोलॉजी से": where they are, not where they go
        origin: ORIGIN_BEFORE.has(before(1)) || ORIGIN_BEFORE.has(before(2)) || ORIGIN_AFTER.has(ctx.tokens[hit.end]),
        text: span(ctx, hit),
      })
    }
  }
  return candidates
}

/** Pick the destination: the earliest one mentioned, preferring ones that are not "where I am". */
function chooseDestination(candidates) {
  const live = candidates.filter((c) => !c.negated)
  const wanted = live.filter((c) => !c.origin)
  const pool = (wanted.length ? wanted : live).sort((a, b) => a.start - b.start)
  const ids = [...new Set(pool.map((c) => c.id))]
  return { ids, onlyOrigin: wanted.length === 0 && live.length > 0, evidence: pool[0]?.text ?? null }
}

// ---------------------------------------------------------------------------
// 4. Emergencies
// ---------------------------------------------------------------------------

/** Tier 1: clear danger phrases. Raised unless negated ("no chest pain"). */
function findStrongEmergency(ctx) {
  for (const entry of LEXICON.emergency.strong) {
    const hits = Array.isArray(entry) ? findNear(ctx, entry[0], entry[1]) : findTerm(ctx.tokens, entry)
    for (const hit of hits) {
      if (!isNegated(ctx, hit, EMERGENCY_WINDOW)) return span(ctx, hit)
    }
  }
  return null
}

/**
 * Tier 2: ambiguous words ("emergency", "accident"). Decided by context:
 *   - part of a destination name ("emergency department")  -> not urgent
 *   - "now" words (help, immediately, तुरंत...)              -> urgent
 *   - "past" words (yesterday, कल, काल...)                   -> not urgent
 *   - only accident/injury words AND a normal destination was asked
 *       ("I had an accident, need orthopaedics")             -> not urgent
 *   - otherwise                                              -> urgent (safety first)
 */
function findWeakEmergency(ctx, candidates) {
  const insideCasName = (hit) => candidates.some((c) => c.id === 'cas' && hit.start < c.end && c.start < hit.end)
  const usable = (hit) => !isNegated(ctx, hit, EMERGENCY_WINDOW) && !insideCasName(hit)
  const emergencyWords = findAny(ctx.tokens, LEXICON.emergency.weakEmergency).filter(usable)
  const incidentWords = findAny(ctx.tokens, LEXICON.emergency.weakIncident).filter(usable)
  const first = emergencyWords[0] ?? incidentWords[0]
  if (!first) return null

  if (hasAny(ctx.tokens, LEXICON.emergency.nowCues)) return span(ctx, first)
  if (hasAny(ctx.tokens, LEXICON.emergency.pastCues)) return null
  const askedNormalDestination = candidates.some((c) => c.id !== 'cas' && !c.negated)
  if (emergencyWords.length === 0 && askedNormalDestination) return null
  return span(ctx, first)
}

// ---------------------------------------------------------------------------
// 5. Accessibility needs
// ---------------------------------------------------------------------------

/** How many real "I can't" signals does this clause contain? ("no difficulty" / "दिक्कत नहीं" cancel out.) */
function countCues(words) {
  let n = 0
  words.forEach((w, k) => {
    if (!STAIRS_CUES.has(w)) return
    if (PROBLEM_WORDS.has(w) && (NEG.before.has(words[k - 1]) || NEG.after.has(words[k + 1]))) return
    if (NEG.after.has(w) && PROBLEM_WORDS.has(words[k - 1])) return
    n++
  })
  return n
}

/** "I cannot climb stairs": stairs word + inability word + climbing verb in ONE clause. */
function findStairsProblem(ctx) {
  for (const hit of findAny(ctx.tokens, LEXICON.stairs.words)) {
    const clause = ctx.ids[hit.start]
    const words = ctx.tokens.filter((_, k) => ctx.ids[k] === clause)
    if (countCues(words) > 0 && hasAny(words, LEXICON.stairs.verbs)) return words.join(' ')
  }
  return null
}

function findNeeds(ctx) {
  const needs = {}
  const evidence = {}
  for (const key of NEED_KEYS) {
    const hit = findAny(ctx.tokens, LEXICON.needs[key]).find((h) => !isNegated(ctx, h, NEED_WINDOW))
    if (hit) {
      needs[key] = true
      evidence[key] = span(ctx, hit)
    }
  }
  if (!needs.stepFree) {
    const why = findStairsProblem(ctx)
    if (why) {
      needs.stepFree = true
      evidence.stepFree = why
    }
  }
  if (needs.wheelchair && !needs.stepFree) {
    needs.stepFree = true // existing app rule: a wheelchair always means step-free
    evidence.stepFree = 'implied by wheelchair'
  }
  return { needs, evidence }
}

// ---------------------------------------------------------------------------
// 6. Putting it together
// ---------------------------------------------------------------------------
const emptyResult = () => ({
  destination: null,
  needs: {},
  urgent: false,
  confidence: 0,
  alternatives: [],
  evidence: {},
})

/**
 * @param {{ text: string, lang?: string, directory: Array }} input
 *   `lang` is accepted so the call looks like agents.intent.parse(), but matching does not depend
 *   on it: a Hindi speaker may well type English hospital words, so we always search all three
 *   languages. In Phase 2 the language is passed to the AI model as context.
 * @returns {{ destination, needs, urgent, confidence, alternatives, evidence }}
 */
export function analyzeWithRules({ text, directory = [] } = {}) {
  const tokens = tokenize(String(text ?? '').slice(0, MAX_TEXT_LENGTH))
  if (!tokens.some((t) => t !== '|')) return emptyResult()
  const ctx = { tokens, ids: clauseIds(tokens) }

  const candidates = findDestinations(ctx, directory)
  const chosen = chooseDestination(candidates)
  const destination = chosen.ids[0] ?? null

  const strong = findStrongEmergency(ctx)
  const weak = strong ? null : findWeakEmergency(ctx, candidates)
  const urgent = Boolean(strong || weak)

  const { needs, evidence: needEvidence } = findNeeds(ctx)

  // Confidence keeps the old meaning ("did we understand the destination?"):
  // 0.9 one clear destination, 0.6 several mentioned, 0.5 only a "where I am" mention, 0.2 none.
  let confidence = 0.2
  if (destination) confidence = chosen.ids.length > 1 ? 0.6 : chosen.onlyOrigin ? 0.5 : 0.9
  if (strong) confidence = Math.max(confidence, 0.95)
  else if (weak) confidence = Math.max(confidence, 0.8)

  return {
    destination,
    needs,
    urgent,
    confidence,
    alternatives: chosen.ids.slice(1), // other destinations mentioned: useful for a future "did you mean...?"
    evidence: { destination: chosen.evidence, needs: needEvidence, urgent: strong ?? weak },
  }
}
