// rules.test.js  (Intent Agent, Phase 1)
//
// Run with:  npm test
//
// Each row below is ONE realistic visitor request and what we expect back.
// Columns:  [text, expected destination ID or null, expected needs (array of keys), urgent?]
// `wheelchair` automatically implies `stepFree` (the app's existing rule), see needs().
//
// These tests use the REAL project data (src/data/hospital.js + src/i18n/strings.js),
// so if someone renames a destination ID, the tests notice.

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { DEST_SEED } from '../../data/hospital.js'
import S from '../../i18n/strings.js'
import { buildDirectory } from './directory.js'
import { analyzeWithRules } from './rules.js'
import { normalizeText } from './normalize.js'
import { validateIntent } from './validate.js'

// ---- test helpers ---------------------------------------------------------
const directory = buildDirectory(DEST_SEED, S)

const CARDIO = { id: 'x-cardio', names: ['Cardiology', 'कार्डियोलॉजी', 'हृदयरोग विभाग'], enabled: true, custom: true }
const withCustom = [...directory, CARDIO]
const withoutPharmacy = directory.map((d) => (d.id === 'pharm' ? { ...d, enabled: false } : d))
const withDisabledCustom = [...directory, { ...CARDIO, enabled: false }]

/** Expected needs object: only true keys, and wheelchair implies stepFree. */
function needs(...keys) {
  const out = {}
  for (const k of keys) out[k] = true
  if (out.wheelchair) out.stepFree = true
  return out
}

function check(rows, dir = directory) {
  for (const [text, dest, keys = [], urgent = false] of rows) {
    it(`"${text}"`, () => {
      const r = analyzeWithRules({ text, directory: dir })
      assert.equal(r.destination, dest, `destination (evidence: ${JSON.stringify(r.evidence)})`)
      assert.deepEqual(r.needs, needs(...keys), `needs (evidence: ${JSON.stringify(r.evidence)})`)
      assert.equal(r.urgent, urgent, `urgent (evidence: ${JSON.stringify(r.evidence)})`)
    })
  }
}

// ---- English --------------------------------------------------------------
describe('English requests', () => {
  check([
    ['I need to visit orthopaedics.', 'ortho'],
    ['I have a fracture and need to visit the bone specialist.', 'ortho'],
    ['I need an X-ray and I use a wheelchair.', 'radio', ['wheelchair']],
    ['I need to collect medicines.', 'pharm'],
    ['Where can I collect my medicines?', 'pharm'],
    ['I need to pay my hospital bill.', 'rec'],
    ['Take me to the reception please', 'rec'],
    ['I want an MRI scan', 'radio'],
    ['I cannot climb stairs and need somewhere to rest.', null, ['stepFree', 'rest']],
    ['I need a wheelchair and a route without stairs.', null, ['wheelchair']],
    ['I am walking with a stick and need somewhere to rest.', null, ['walker', 'rest']],
    ['My father cannot climb stairs and needs a wheelchair.', null, ['stepFree', 'wheelchair']],
    ['Please take me to the pharmacy, I get tired easily', 'pharm', ['rest']],
    ['I use a walker, take me to radiology', 'radio', ['walker']],
    ['Is there a ramp to the pharmacy?', 'pharm', ['stepFree']],
  ])
})

// ---- Hindi (Devanagari) ---------------------------------------------------
describe('Hindi requests', () => {
  check([
    ['मुझे हड्डियों के डॉक्टर को दिखाना है।', 'ortho'],
    ['मुझे एक्स-रे करवाना है', 'radio'],
    ['मुझे दवाइयां लेनी हैं।', 'pharm'],
    ['मुझे दवाइयाँ लेनी हैं', 'pharm'], // chandrabindu spelling
    ['मुझे बिल जमा करना है', 'rec'],
    ['मुझे व्हीलचेयर चाहिए और सीढ़ियां नहीं चढ़ सकता।', null, ['wheelchair', 'stepFree']],
    ['मुझे व्हीलचेयर चाहिए और बिना सीढ़ियों वाला रास्ता चाहिए।', null, ['wheelchair']],
    ['मैं बैसाखी से चलता हूँ', null, ['walker']],
    ['थोड़ा आराम करना है', null, ['rest']],
    ['मैं जल्दी थक जाता हूँ, रेडियोलॉजी जाना है', 'radio', ['rest']],
    ['कैज़ुअल्टी कहाँ है?', 'cas'],
  ])
})

// ---- Marathi (Devanagari) -------------------------------------------------
describe('Marathi requests', () => {
  check([
    ['मला एक्स-रे काढायचा आहे.', 'radio'],
    ['मला फार्मसीला जायचे आहे', 'pharm'],
    ['मला औषधे घ्यायची आहेत', 'pharm'],
    ['मला बिल भरायचे आहे', 'rec'],
    ['मला हाडांच्या डॉक्टरांकडे जायचे आहे', 'ortho'],
    ['मला व्हीलचेअर लागेल आणि पायऱ्या चढता येत नाहीत.', null, ['wheelchair', 'stepFree']],
    ['मला थोडी विश्रांती हवी आहे.', null, ['rest']],
    ['मला चालण्यासाठी काठी लागते आणि मध्ये विश्रांती हवी आहे.', null, ['walker', 'rest']],
    ['कॅज्युअल्टी कुठे आहे?', 'cas'],
  ])
})

// ---- Romanized Hindi / Marathi and mixed-language -------------------------
describe('Romanized and mixed-language requests', () => {
  check([
    ['mujhe pharmacy jana hai', 'pharm'],
    ['mujhe dawai leni hai', 'pharm'],
    ['mujhe haddi ke doctor ko dikhana hai', 'ortho'],
    ['mujhe X-ray karwana hai, wheelchair chahiye', 'radio', ['wheelchair']],
    ['wheelchair chahiye aur seedhiyan nahi chadh sakta', null, ['wheelchair', 'stepFree']],
    ['mala x-ray sathi jaycha ahe', 'radio'],
    ['mala aushadh ghyaycha aahe', 'pharm'],
    ['mala wheelchair lagel ani payrya chadhta yet nahit', null, ['wheelchair', 'stepFree']],
    ['mala vishranti pahije', null, ['rest']],
    ['मुझे pharmacy जाना है और wheelchair चाहिए', 'pharm', ['wheelchair']],
    ['मला X-ray साठी जायचे आहे, पायऱ्या चढता येत नाहीत', 'radio', ['stepFree']],
  ])
})

// ---- Negation and context -------------------------------------------------
describe('Negation and context', () => {
  check([
    ['I can walk without assistance, take me to the pharmacy', 'pharm'],
    ["I don't need a wheelchair, I can walk. I want radiology", 'radio'],
    ['I do not need a wheelchair', null],
    ['No wheelchair needed, just show me the way to reception', 'rec'],
    ['I can walk without a wheelchair', null],
    ['I cannot walk without a wheelchair, please take me to orthopaedics', 'ortho', ['wheelchair']],
    ["I don't need a wheelchair but I need to rest", null, ['rest']],
    ['I can climb stairs, where is radiology?', 'radio'],
    ['I have no difficulty climbing stairs', null],
    ['मुझे व्हीलचेयर नहीं चाहिए', null],
    ['मुझे व्हीलचेयर की जरूरत नहीं है, रेडियोलॉजी जाना है', 'radio'],
    ['मैं बिना व्हीलचेयर के चल सकता हूँ', null],
    ['मैं बिना व्हीलचेयर के चल नहीं सकता', null, ['wheelchair']],
    ['सीढ़ियां चढ़ने में कोई दिक्कत नहीं है', null],
    ['मला व्हीलचेअर नको', null],
    ['mujhe wheelchair nahi chahiye', null],
    ['मुझे फार्मेसी नहीं मिल रही', 'pharm'], // "I can't find the pharmacy", not "not the pharmacy"
    ['मुझे व्हीलचेयर नहीं मिल रही', null, ['wheelchair']], // can't find one = still needs one
    ['pharmacy nahi mil rahi', 'pharm'],
    ['फार्मसी सापडत नाही', 'pharm'],
    ["I don't need the pharmacy, take me to reception", 'rec'],
    ['I am at reception, take me to radiology', 'radio'],
    ['take me from radiology to the pharmacy', 'pharm'],
  ])
})

// ---- False friends: a word hiding inside another word ---------------------
describe('False matches are avoided', () => {
  check([
    ['Where is the restroom?', null],
    ['Where is the rest room near the lift?', null],
    ['the rest of my family is outside', null],
    ['हाँ बिलकुल', null], // "bilkul" (absolutely) must not match "bill"
    ['I want to book a blood test', null],
    ['मुझे रक्त जांच करानी है', null], // blood TEST is not bleeding
    ['hello', null],
    ['I need to see a doctor', null],
  ])
})

// ---- Emergencies ----------------------------------------------------------
describe('Emergency detection', () => {
  check([
    ['I am experiencing chest pain.', null, [], true],
    ['There is a lot of bleeding, please help', null, [], true],
    ['my father collapsed', null, [], true],
    ["he can't breathe", null, [], true],
    ['emergency', null, [], true],
    ['There has been an accident, please help!', null, [], true],
    ['Where is the emergency department?', 'cas'],
    ['Where is the emergency ward', 'cas'],
    ['I had an accident yesterday and need orthopaedics.', 'ortho'],
    ['I have an injury and need orthopaedics', 'ortho'],
    ['I do not have chest pain, I need the pharmacy', 'pharm'],
    ['no bleeding, just a check up at radiology', 'radio'],
    ['Take me to casualty, my son is bleeding', 'cas', [], true],
    ['मुझे सीने में दर्द हो रहा है', null, [], true],
    ['बहुत खून बह रहा है', null, [], true],
    ['वह बेहोश हो गया है', null, [], true],
    ['मुझे सांस नहीं आ रही', null, [], true],
    ['इमरजेंसी वार्ड कहाँ है?', 'cas'],
    ['कल एक्सीडेंट हुआ था, ऑर्थो दिखाना है', 'ortho'],
    ['एक्सीडेंट हो गया है, मदद करो', null, [], true],
    ['सीने में दर्द नहीं है, दवा लेनी है', 'pharm'],
    ['छातीत दुखतंय', null, [], true],
    ['रक्तस्राव होत आहे', null, [], true],
    ['ते बेशुद्ध पडले', null, [], true],
    ['श्वास घेता येत नाही', null, [], true],
    ['अपघात झालाय, मदत करा', null, [], true],
    ['काल अपघात झाला होता, हाडांच्या डॉक्टरांना दाखवायचे आहे', 'ortho'],
    ['seene mein dard ho raha hai', null, [], true],
    ['khoon beh raha hai', null, [], true],
    ['chhatit dukhtay', null, [], true],
  ])
})

// ---- Destinations from the live directory ---------------------------------
describe('Directory handling', () => {
  check([['I want to go to cardiology', null]], directory) // not in the directory: never invented
  check([['I want to go to cardiology', 'x-cardio']], withCustom) // custom destination
  check([['मुझे कार्डियोलॉजी जाना है', 'x-cardio']], withCustom) // custom, Hindi name
  check([['मला कार्डियोलॉजीला जायचे आहे', 'x-cardio']], withCustom) // custom, Marathi ending
  check([['I want to go to cardiology', null]], withDisabledCustom) // disabled custom
  check([['I need to collect medicines', null]], withoutPharmacy) // disabled built-in
})

describe('Ambiguous and unclear requests', () => {
  it('returns no destination for vague text', () => {
    for (const text of ['take me there', 'asdfgh', 'I need help finding something', '???']) {
      const r = analyzeWithRules({ text, directory })
      assert.equal(r.destination, null, text)
      assert.ok(r.confidence <= 0.2, `${text}: low confidence`)
    }
  })

  it('empty or whitespace input gives an empty, zero-confidence result', () => {
    for (const text of ['', '   ', null, undefined]) {
      const r = analyzeWithRules({ text, directory })
      assert.deepEqual([r.destination, r.needs, r.urgent, r.confidence], [null, {}, false, 0])
    }
  })

  it('several destinations: picks the first mentioned, lowers confidence, keeps the rest', () => {
    const r = analyzeWithRules({ text: 'First pay the bill and then collect my medicines', directory })
    assert.equal(r.destination, 'rec')
    assert.deepEqual(r.alternatives, ['pharm'])
    assert.equal(r.confidence, 0.6)
  })

  it('one clear destination keeps the old 0.9 confidence; none keeps 0.2', () => {
    assert.equal(analyzeWithRules({ text: 'x-ray', directory }).confidence, 0.9)
    assert.equal(analyzeWithRules({ text: 'hello there', directory }).confidence, 0.2)
  })

  it('very long input is handled without crashing', () => {
    const r = analyzeWithRules({ text: 'pharmacy '.repeat(5000), directory })
    assert.equal(r.destination, 'pharm')
  })
})

// ---- Contract: every result passes the validator and uses the real IDs ------
describe('Output contract', () => {
  it('every sentence above produces a result the validator accepts', () => {
    const samples = ['I need an X-ray and I use a wheelchair.', 'chest pain', '', 'मला एक्स-रे काढायचा आहे.', 'xyz']
    for (const text of samples) {
      const r = analyzeWithRules({ text, directory })
      const v = validateIntent(r, directory)
      assert.ok(v.ok, `${text}: ${v.errors}`)
      assert.deepEqual(Object.keys(v.value).sort(), ['confidence', 'destination', 'needs', 'urgent'])
    }
  })
})

// ---- normalize.js ---------------------------------------------------------
describe('normalizeText', () => {
  it('unifies spellings', () => {
    assert.equal(normalizeText("Can't  climb X-RAY!"), 'cant climb x ray |')
    assert.equal(normalizeText('दवाइयाँ'), normalizeText('दवाइयां'))
    assert.equal(normalizeText('सीढ़ी'), normalizeText('सीढ़ी'.normalize('NFD')))
    assert.equal(normalizeText('पायऱ्या'), normalizeText('पायर्या'))
  })
  it('keeps "restroom" as one word', () => {
    assert.ok(normalizeText('rest room').split(' ').includes('restroom'))
  })
  it('survives odd input', () => {
    assert.equal(normalizeText(null), '')
    assert.equal(normalizeText(12345), '12345')
  })
})
