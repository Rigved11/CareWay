// normalize.js  (Intent Agent, Phase 1)
//
// WHY THIS FILE EXISTS
// People type the same words in many slightly different ways:
//   "X-ray" / "x ray" / "XRAY"      "can't" / "cant"      "दवाइयाँ" / "दवाइयां"
// If we clean the text FIRST, the matching code only has to deal with one spelling.
//
// The same cleaning is applied to the visitor's message AND to every word in
// lexicon.js, so both sides always agree.
//
// This file has no imports and no side effects, so it runs in the browser and in Node.

// Characters that look different but mean the same thing in Devanagari (Hindi/Marathi):
const NUKTA = /\u093C/g // the dot under a letter: ज़ ढ़ क़  -> we drop it (people often skip it)
const CHANDRABINDU = /\u0901/g // ँ  -> treated like ं  (दवाइयाँ == दवाइयां)
const MARATHI_RA = /\u0931/g // ऱ  -> र  (पायऱ्या == पायर्या)
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g // zero-width characters
const APOSTROPHES = /['’‘ʼ`´]/g // "can't" -> "cant"
// Marks that end a clause. We keep them as a "|" token so the matcher knows
// where one idea stops and the next begins.
const CLAUSE_MARKS = /[.,;:!?।॥\n\r\u2026]+/g

// English filler words that only get in the way of phrase matching
// ("avoid the stairs" should match "avoid stairs").
const STOPWORDS = new Set(['a', 'an', 'the', 'any'])

// Spellings that must be glued together or unified BEFORE we split into words.
// Each pair is [what people type, what we turn it into]; both sides are padded with spaces.
const PHRASE_FIXES = [
  [' rest room ', ' restroom '], // so "rest" is never found inside "rest room"
  [' wash room ', ' washroom '],
  [' bath room ', ' bathroom '],
  [' rest of ', ' restof '], // "the rest of my family" is not a request to rest
  [' can not ', ' cannot '],
  [' could not ', ' couldnt '],
  [' not able ', ' unable '],
]

/** Fold the Devanagari spelling variants described above. */
export function foldDevanagari(text) {
  return text.replace(NUKTA, '').replace(CHANDRABINDU, '\u0902').replace(MARATHI_RA, '\u0930')
}

/**
 * Turn any visitor text into a clean, lowercase string where words are separated
 * by single spaces and clause ends are the token "|".
 *   normalizeText("I can't climb stairs, and need X-ray!")
 *   -> "i cant climb stairs | and need x ray |"  (the final "|" is trimmed away in practice)
 */
export function normalizeText(input) {
  let s = String(input ?? '').normalize('NFC').toLowerCase()
  s = s.replace(INVISIBLE, '').replace(APOSTROPHES, '')
  s = foldDevanagari(s)
  s = s.replace(/&/g, ' and ')
  s = s.replace(CLAUSE_MARKS, ' | ')
  // Anything that is not a letter, a combining mark (Devanagari vowel signs), a digit,
  // a space or "|" becomes a space. This is what turns "x-ray" into "x ray".
  s = s.replace(/[^\p{L}\p{M}\p{N}\s|]/gu, ' ')
  s = ` ${s.replace(/\s+/g, ' ').trim()} `
  for (const [from, to] of PHRASE_FIXES) s = s.split(from).join(to)
  return s.replace(/\s+/g, ' ').trim()
}

/** normalizeText + split into words (the "|" clause marker stays as its own token). */
export function tokenize(input) {
  return normalizeText(input)
    .split(' ')
    .filter((t) => t && !STOPWORDS.has(t))
}
