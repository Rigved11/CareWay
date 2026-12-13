// lexicon.js  (Intent Agent, Phase 1)
//
// THIS FILE IS ONLY DATA. It is the "dictionary" the rules engine looks words up in.
// To teach the agent a new word you add it here; you do not need to touch any logic.
//
// HOW TO READ A TERM
//   'x ray'      matches exactly the two words "x" then "ray" (hyphens/case do not matter)
//   'ortho'      matches the WHOLE word "ortho" only, so it can never fire inside another word
//                (that is how we stop "rest" from matching "restroom")
//   'medicine*'  the * means "word STARTS with": medicine, medicines, ...
//                Hindi/Marathi words get many endings (हड्डी, हड्डियों; फार्मसी, फार्मसीला),
//                so we use * for those stems on purpose.
//   [a, b]       (emergency list only) both words must appear close together, in any order,
//                e.g. ['chest', 'pain*'] matches "chest pain" and "pain in my chest".
//
// Every term goes through normalize.js before use, so you may write them naturally
// (with hyphens, with or without the nukta dot, etc.).
//
// Native-speaker review is recommended for the Hindi / Marathi / Romanized lists.

export const NEED_KEYS = ['wheelchair', 'walker', 'rest', 'stepFree']

export const LEXICON = {
  // ---------------------------------------------------------------------------
  // DESTINATIONS. Keys are the existing destination IDs in src/data/hospital.js.
  // A built-in list is only used when that ID exists AND is enabled in the live directory.
  // (The directory's own names, in all three languages, are matched automatically too,
  // which is how admin-added custom destinations work. See rules.js.)
  // ---------------------------------------------------------------------------
  destinations: {
    ortho: [
      'ortho', 'orthopaed*', 'orthoped*', 'orthopad*', 'bone*', 'fracture*',
      'हड्ड*', 'अस्थि*', 'ऑर्थो*', 'ओर्थो*', 'आर्थो*', 'फ्रैक्चर*', 'फ्रेक्चर*', 'फ्रॅक्चर*',
      'हाड*',
      'haddi*', 'hadi', 'haad*', 'hadanch*',
    ],
    radio: [
      'x ray*', 'xray*', 'mri', 'ct', 'scan*', 'radiolog*', 'ultrasound*', 'sonograph*',
      'एक्स रे*', 'एक्सरे*', 'रेडियोलॉजी*', 'रेडिओलॉजी*', 'रेडियोलोजी*', 'स्कैन*', 'स्कॅन*',
      'एमआरआई', 'सोनोग्राफी*', 'अल्ट्रासाउंड*',
    ],
    pharm: [
      'pharmacy', 'pharmacies', 'pharmacist*', 'chemist*', 'medicine*', 'medical store*',
      'medical shop*', 'drug store*', 'drugstore*',
      'दवा*', 'फार्मेसी*', 'फार्मसी*', 'केमिस्ट*', 'मेडिकल स्टोर*', 'मेडिकल स्टोअर*',
      'मेडिकल शॉप*', 'औषध*',
      'dawa*', 'dava*', 'aushadh*', 'ausadh*',
    ],
    rec: [
      'reception*', 'billing*', 'bill', 'bills', 'payment*', 'cashier*',
      'रिसेप्शन*', 'बिलिंग*', 'बिल', 'बिले', 'बिलाच*', 'पेमेंट*', 'भुगतान*',
    ],
    cas: [
      'casualty', 'casualties', 'emergency department', 'emergency dept', 'emergency ward',
      'emergency room', 'emergency wing', 'emergency entrance', 'emergency vibhag*',
      'कैजुअल्टी*', 'कैज्युअल्टी*', 'कैजुअलिटी*', 'कॅज्युअल्टी*',
      'आपातकालीन विभाग', 'आपातकालीन वार्ड', 'आपातकालीन कक्ष',
      'इमरजेंसी विभाग', 'इमरजेंसी वार्ड', 'इमरजेंसी रूम',
      'इमर्जन्सी विभाग', 'इमर्जन्सी वार्ड', 'इमर्जन्सी रूम', 'इमरजन्सी वार्ड',
      'अपघात विभाग', 'आपत्कालीन विभाग', 'आपत्कालीन कक्ष', 'आणीबाणी विभाग',
      'इमर्जन्सी वॉर्ड', 'इमरजेंसी वॉर्ड',
    ],
  },

  // ---------------------------------------------------------------------------
  // ACCESSIBILITY NEEDS. Keys are the existing needs keys used across the app.
  // Negation ("I don't need a wheelchair") is handled in rules.js, not here.
  // ---------------------------------------------------------------------------
  needs: {
    wheelchair: [
      'wheelchair*', 'wheel chair*',
      'व्हीलचेयर*', 'व्हीलचेअर*', 'व्हील चेयर*', 'व्हील चेअर*', 'वीलचेयर*', 'वील चेयर*',
      'पहियादार कुर्सी*',
    ],
    walker: [
      'walker*', 'walking frame*', 'zimmer*', 'crutch*', 'walking stick*', 'cane', 'canes',
      'stick', 'sticks',
      'वॉकर*', 'वाकर*', 'बैसाख*', 'कुबड्या*', 'कुबडी*', 'काठी*', 'लाठी*', 'छड़ी*',
      'kathi*', 'lathi*', 'baisakhi*', 'kubdya*', 'kubadya*',
    ],
    rest: [
      'rest', 'resting', 'sit', 'sitting', 'seat*', 'seating', 'tire*', 'exhausted', 'fatigue*',
      'out of breath',
      'आराम*', 'थक*', 'बैठ*', 'विश्रांती*', 'विसावा*', 'दमत*', 'बसाय*', 'बसण्य*', 'बसाव*', 'बसू*',
      'aaram*', 'araam*', 'aram', 'thak*', 'baith*', 'vishranti*', 'visava', 'basaych*', 'basu',
    ],
    // Clear "I need a step-free route" statements. The softer case ("I cannot climb
    // stairs") is handled by the `stairs` rules below.
    stepFree: [
      'step free', 'stepfree', 'no stairs', 'no stair', 'no steps', 'without stairs',
      'without steps', 'avoid stairs', 'avoid steps', 'dont want stairs', 'dont need stairs',
      'lift only', 'by lift', 'use lift', 'take lift', 'need lift', 'prefer lift',
      'elevator only', 'ramp*',
      'बिना सीढ*', 'सीढ* के बिना', 'सीढ* से बच*', 'सीढ* नहीं चाहिए', 'सीढ* नही चाहिए',
      'लिफ्ट से', 'लिफ्ट वाला', 'लिफ्ट वाले', 'लिफ्ट ही', 'सिर्फ लिफ्ट', 'केवल लिफ्ट',
      'रैंप*', 'रेंप*',
      'पायऱ्यांशिवाय', 'पायऱ्यां शिवाय', 'पायऱ्या शिवाय', 'पायऱ्या नसलेल्या*', 'पायऱ्या नसल*',
      'पायऱ्या नको*', 'लिफ्टने', 'लिफ्टमधून', 'लिफ्ट वापर*', 'रॅम्प*', 'रँप*',
      'bina seedhi*', 'bina sidhi*', 'seedhi ke bina', 'sidhi ke bina', 'seedhi nahi chahiye',
      'bina payrya*', 'payrya shivay', 'pairya shivay', 'payrya nako', 'lift se', 'lift wala',
      'lift ne',
    ],
  },

  // "I cannot climb stairs" = a stairs word + an inability word + a climbing verb, all in
  // the SAME clause. Stairs alone ("where are the stairs?") or ability ("I can climb
  // stairs") never switch step-free on.
  stairs: {
    words: [
      'stairs', 'stair', 'staircase*', 'stairway', 'stairwell',
      'सीढ*', 'पायर*', 'जिना*',
      'seedhi*', 'sidhi*', 'payrya*', 'pairya*', 'payar*', 'zina', 'jina',
    ],
    verbs: [
      'climb*', 'use', 'using', 'take', 'taking', 'manage', 'walk*', 'go', 'going', 'up', 'do',
      'negotiate', 'handle',
      'चढ*', 'उतर*', 'इस्तेमाल', 'जा', 'जाना', 'वापर*', 'जमत*', 'जाता', 'जाणे',
      'chad*', 'utar*',
    ],
    cues: [
      'cant', 'cannot', 'unable', 'couldnt', 'difficulty', 'trouble', 'hard', 'difficult',
      'struggle', 'struggles', 'struggling', 'problem', 'problems',
      'नहीं', 'नही', 'मुश्किल', 'दिक्कत', 'तकलीफ', 'परेशानी', 'असमर्थ',
      'नाही', 'नाहीत', 'नको', 'अवघड', 'कठीण', 'त्रास',
      'nahi', 'nahin', 'nako', 'nahit', 'mushkil', 'dikkat', 'takleef', 'trass', 'awghad', 'kathin',
    ],
    // Words that are themselves cancelled by a "no": "no difficulty", "दिक्कत नहीं".
    problemWords: [
      'problem', 'problems', 'difficulty', 'trouble', 'hard', 'difficult',
      'मुश्किल', 'दिक्कत', 'तकलीफ', 'परेशानी', 'अवघड', 'कठीण', 'त्रास',
      'mushkil', 'dikkat', 'takleef', 'trass', 'awghad', 'kathin',
    ],
  },

  // ---------------------------------------------------------------------------
  // EMERGENCY. Two tiers (see rules.js for the decision order).
  //  strong = clear present-tense danger. Always raises the flag unless negated ("no chest pain").
  //  weak   = words that are ambiguous ("emergency", "accident"): context decides.
  // The flag only shows the existing emergency banner; a person must still tap the button.
  // ---------------------------------------------------------------------------
  emergency: {
    strong: [
      // English
      ['chest', 'pain*'], ['chest', 'hurt*'], ['chest', 'tight*'], ['chest', 'pressure'],
      ['cant', 'breath*'], ['cannot', 'breath*'], ['unable', 'breath*'], ['difficulty', 'breath*'],
      ['trouble', 'breath*'], ['hard', 'breath*'], ['short', 'breath'], ['not', 'breathing'],
      ['stopped', 'breathing'],
      'heart attack', 'cardiac arrest', 'stroke', 'seizure*', 'convulsion*', 'unconscious*',
      'unresponsive', 'not responding', 'faint*', 'collapse*', 'passed out', 'bleeding',
      'choking', 'poison*', 'overdose', 'vomiting blood', 'coughing blood',
      // Clinical review note: self-harm phrases are included on purpose (English only for now).
      'suicide', 'kill myself', 'want to die',
      // Hindi
      ['सीने', 'दर्द'], ['सीने', 'जकड़न'], ['सीने', 'भारीपन'], ['छाती', 'दर्द'],
      ['सांस', 'नहीं'], ['सांस', 'तकलीफ'], ['सांस', 'दिक्कत'], ['सांस', 'फूल*'],
      ['दम', 'घुट*'], ['खून', 'बह*'], ['खून', 'निकल*'], ['रक्त', 'बह*'], ['खून', 'उल्टी'],
      ['दौरा', 'पड*'],
      'दिल का दौरा', 'हार्ट अटैक', 'बेहोश*', 'लकवा*', 'जहर खा*',
      // Marathi
      ['छातीत', 'दुख*'], ['छातीत', 'वेदना*'], ['श्वास', 'त्रास'], ['श्वास', 'अडचण'],
      ['धाप', 'लागत*'], ['दम', 'कोंडत*'], ['रक्त', 'वाहत*'], ['रक्त', 'येत*'], ['खूप', 'रक्त'],
      'श्वास घेता येत नाही*', 'रक्तस्राव*', 'बेशुद्ध*', 'भोवळ*', 'हृदयविकार*', 'हार्ट अटॅक',
      'पक्षाघात*', 'विष प्राशन*', 'फिट आली', 'फिट येत*',
      // Romanized Hindi / Marathi
      ['seene', 'dard'], ['sine', 'dard'], ['seene', 'jakdan'], ['chhati', 'dard'],
      ['saans', 'nahi'], ['sans', 'nahi'], ['saans', 'takleef'], ['saans', 'dikkat'],
      ['saans', 'phool*'], ['khoon', 'beh*'], ['khoon', 'nikal*'], ['khun', 'beh*'],
      ['khun', 'nikal*'], ['daura', 'pad*'],
      'behosh*', 'dil ka daura',
      ['chhatit', 'dukh*'], ['chatit', 'dukh*'], ['chhatit', 'vedna'], ['dhap', 'lagt*'],
      ['rakta', 'yet*'], ['rakt', 'yet*'], 'shwas gheta yet nahi*', 'raktasrav*', 'beshuddh*',
      'beshud*', 'bhoval*',
    ],
    // Ambiguous "emergency" words. These alone are urgent, unless context says otherwise.
    weakEmergency: [
      'emergency', 'आपात*', 'इमरजेंसी', 'इमर्जन्सी', 'इमरजन्सी', 'एमरजेंसी', 'आणीबाणी*',
      'आपत्का*',
    ],
    // Words about an accident or injury. These are often a routine follow-up visit.
    weakIncident: [
      'accident*', 'injur*', 'एक्सीडेंट*', 'दुर्घटना*', 'हादस*', 'चोट*', 'घायल*',
      'अपघात*', 'जखम*', 'दुखापत*',
      'durghatna*', 'hadsa*', 'apghat*', 'chot', 'jakhm*', 'dukhapat*',
    ],
    // "Right now" words: they make a weak word urgent.
    nowCues: [
      'now', 'immediately', 'urgent*', 'quickly', 'quick', 'hurry', 'asap', 'help', 'suddenly',
      'badly', 'serious*', 'critical',
      'अभी', 'तुरंत', 'जल्दी', 'मदद', 'बचाओ', 'अचानक', 'फौरन', 'गंभीर',
      'आत्ता', 'लगेच', 'लवकर', 'मदत', 'वाचवा', 'ताबडतोब',
      'abhi', 'turant', 'jaldi', 'madad', 'bachao', 'achanak', 'foran', 'gambhir', 'atta',
      'lagech', 'lavkar', 'madat', 'vachva',
    ],
    // "A while ago" words: they make a weak word NOT urgent ("accident yesterday, need ortho").
    pastCues: [
      'yesterday', 'ago', 'earlier', 'previously', 'previous', 'last', 'before', 'weeks',
      'months', 'years', 'follow up', 'followup', 'check up', 'checkup', 'review',
      'कल', 'परसों', 'पिछले', 'पिछला', 'पहले', 'हफ्ते', 'महीने', 'साल',
      'काल', 'परवा', 'मागच्या', 'मागील', 'गेल्या', 'आधी', 'आठवड्य*', 'महिन्य*', 'वर्षां*',
      'kal', 'kaal', 'parso', 'pichle', 'pehle', 'pahle', 'magchya',
    ],
  },

  // ---------------------------------------------------------------------------
  // NEGATION. Single words, exact match.
  // ---------------------------------------------------------------------------
  negation: {
    // A negator in front of the word it cancels: "no wheelchair", "without a wheelchair".
    before: [
      'no', 'not', 'without', 'never', 'dont', 'doesnt', 'didnt', 'wont', 'isnt', 'arent',
      'neither', 'nor', 'बिना', 'बगैर', 'bina', 'bagair',
    ],
    // Hindi/Marathi put the negator AFTER the word: "व्हीलचेयर नहीं चाहिए", "व्हीलचेअर नको".
    after: ['नहीं', 'नही', 'नाही', 'नाहीत', 'नको', 'मत', 'शिवाय', 'nahi', 'nahin', 'nako', 'nahit', 'shivay'],
    // "without" flips meaning when the person also says they CANNOT do something:
    // "I cannot walk without a wheelchair" means they NEED it.
    without: ['without', 'बिना', 'बगैर', 'शिवाय', 'bina', 'bagair', 'shivay'],
    inability: [
      'cant', 'cannot', 'unable', 'couldnt', 'नहीं', 'नही', 'नाही', 'नाहीत', 'nahi', 'nahin', 'nahit',
    ],
    // "व्हीलचेयर की ज़रूरत नहीं": the negator can sit one word further away after these.
    needWords: ['जरूरत', 'जरुरत', 'आवश्यकता', 'गरज', 'zarurat', 'jarurat', 'jaroorat'],
    // "फार्मेसी नहीं मिल रही" means "I CAN'T FIND the pharmacy", not "not the pharmacy".
    // A "nahi" directly followed by one of these verbs is a complaint, not a negation.
    findVerbs: ['मिल*', 'मिळ*', 'सापड*', 'mil*', 'sapad*'],
  },

  // Which words show that a destination is where the person IS, not where they want to GO.
  origin: {
    before: ['from', 'at'],
    after: ['से', 'se', 'पासून', 'वरून', 'pasun', 'varun'],
  },

  // Words that start a new idea, so negation never leaks across them:
  // "I don't need a wheelchair BUT I need to rest".
  clauseBreakers: [
    'and', 'but', 'then', 'aur', 'और', 'phir', 'फिर', 'lekin', 'लेकिन', 'magar', 'मगर',
    'आणि', 'ani', 'aani', 'पण', 'pan', 'व', 'मग', 'परंतु',
  ],
}
