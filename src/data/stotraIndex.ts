export type StotraCategoryId =
  | 'all'
  | 'swami_datta'
  | 'hanuman_ram'
  | 'shiv'
  | 'vishnu_venkatesh'
  | 'ganesh_devi';

export type StotraScriptLanguage = 'marathi' | 'sanskrit' | 'awadhi';

export interface StotraCategoryOption {
  id: StotraCategoryId;
  labelMr: string;
  labelEn: string;
}

export interface StotraMeta {
  id: string;
  category: Exclude<StotraCategoryId, 'all'>;
  titleMr: string;
  titleEn: string;
  subtitleMr: string;
  subtitleEn: string;
  scriptLanguage: StotraScriptLanguage;
  scriptLabelMr: string;
  scriptLabelEn: string;
  verseCount: number;
  verseUnitMr: string;
  verseUnitEn: string;
  openingPreview: string;
  recommendedDayMr?: string;
  recommendedDayEn?: string;
  searchKeywords: string[];
}

export interface StotraSection {
  heading?: string;
  verses: string[];
  isProse?: boolean;
}

export interface StotraContent {
  id: string;
  invocation?: string;
  introNote?: string;
  sections: StotraSection[];
  closing?: string;
}

export const STOTRA_CATEGORIES: StotraCategoryOption[] = [
  { id: 'all', labelMr: 'सर्व (१९)', labelEn: 'All (19)' },
  { id: 'swami_datta', labelMr: 'स्वामी व दत्त', labelEn: 'Swami & Datta' },
  { id: 'shiv', labelMr: 'शिव व भैरव', labelEn: 'Shiv & Bhairav' },
  { id: 'ganesh_devi', labelMr: 'गणेश व देवी', labelEn: 'Ganesh & Devi' },
  { id: 'hanuman_ram', labelMr: 'हनुमान व राम', labelEn: 'Hanuman & Ram' },
  { id: 'vishnu_venkatesh', labelMr: 'विष्णू व व्यंकटेश', labelEn: 'Vishnu & Venkatesh' },
];

export const FEATURED_STOTRA_IDS: readonly string[] = [
  'swami-samarth-stavan',
  'kalabhairava-ashtakam',
  'ganpati-atharvashirsha',
  'saraswati-mantra',
  'mahalakshmi-mantra',
];

export const STOTRA_INDEX: StotraMeta[] = [
  {
    id: 'swami-samarth-manas-puja',
    category: 'swami_datta',
    titleMr: 'श्री स्वामी समर्थ मानस पूजा',
    titleEn: 'Shree Swami Samarth Manas Puja',
    subtitleMr: 'संपूर्ण मानसपूजा व भावार्पण पठण',
    subtitleEn: 'Complete devotional mental worship of Shree Swami Samarth',
    scriptLanguage: 'marathi',
    scriptLabelMr: 'मराठी',
    scriptLabelEn: 'Marathi',
    verseCount: 23,
    verseUnitMr: 'कडवी',
    verseUnitEn: 'stanzas',
    openingPreview: 'नमो स्वामीराजम् दत्तावताराम् । श्री विष्णू ब्रम्हा शिवशक्तिरूपम् ॥',
    recommendedDayMr: 'गुरुवार व नित्य सेवा',
    recommendedDayEn: 'Thursday & Daily Seva',
    searchKeywords: ['swami', 'samarth', 'manas', 'puja', 'स्वामी', 'समर्थ', 'मानस', 'पूजा', 'दत्तावतार'],
  },
  {
    id: 'ghorkashtodharan-stotra',
    category: 'swami_datta',
    titleMr: 'घोरकष्टोद्धरण स्तोत्रम्',
    titleEn: 'Ghorakashtodharan Stotram',
    subtitleMr: 'संकटनिवारक श्रीपाद श्रीवल्लभ व दत्त स्तोत्र',
    subtitleEn: 'Sacred Datta hymn for removing severe distress',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 5,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'श्रीपाद श्रीवल्लभ त्वम् सदैव । श्रीदत्तास्मान्पाहि देवाधिदेव ॥',
    recommendedDayMr: 'गुरुवार व नित्य पठण',
    recommendedDayEn: 'Thursday & Daily Path',
    searchKeywords: ['ghorkashtodharan', 'ghor', 'kashta', 'datta', 'sripada', 'घोरकष्टोद्धरण', 'दत्त', 'श्रीपाद'],
  },
  {
    id: 'siddha-mangal-stotra',
    category: 'swami_datta',
    titleMr: 'सिद्ध मंगल स्तोत्र',
    titleEn: 'Siddha Mangal Stotra',
    subtitleMr: 'श्रीपाद श्रीवल्लभ मंगल चरित्र व विजय मंत्र',
    subtitleEn: 'Auspicious hymn praising Sripada Srivallabha',
    scriptLanguage: 'marathi',
    scriptLabelMr: 'मराठी / संस्कृत',
    scriptLabelEn: 'Marathi / Sanskrit',
    verseCount: 9,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'verses',
    openingPreview: 'श्री मदनंत श्रीविभुषीत अप्पल लक्ष्मी नरसिंह राजा । जय विजयीभव...',
    recommendedDayMr: 'गुरुवार व पारायण',
    recommendedDayEn: 'Thursday & Parayan',
    searchKeywords: ['siddha', 'mangal', 'sripada', 'vijayibhava', 'datta', 'सिद्ध', 'मंगल', 'विजयीभव', 'श्रीपाद'],
  },
  {
    id: 'swami-samarth-stavan',
    category: 'swami_datta',
    titleMr: 'श्री स्वामी समर्थ स्तवन',
    titleEn: 'Shree Swami Samarth Stavan',
    subtitleMr: 'सद्गुरू श्री स्वामी समर्थ नित्य प्रार्थना स्तवन',
    subtitleEn: 'Daily devotional prayer hymn to Shree Swami Samarth',
    scriptLanguage: 'marathi',
    scriptLabelMr: 'मराठी',
    scriptLabelEn: 'Marathi',
    verseCount: 9,
    verseUnitMr: 'कडवी',
    verseUnitEn: 'verses',
    openingPreview: 'जय जय सद्गुरू स्वामी समर्था । भवभयहरणा दीनानाथा । तव चरणी मी ठेवितो माथा...',
    recommendedDayMr: 'गुरुवार व नित्य सेवा',
    recommendedDayEn: 'Thursday & Daily Seva',
    searchKeywords: ['swami', 'samarth', 'stavan', 'stotra', 'prayer', 'स्वामी', 'समर्थ', 'स्तवन', 'सद्गुरू'],
  },
  {
    id: 'hanuman-chalisa',
    category: 'hanuman_ram',
    titleMr: 'हनुमान चालीसा',
    titleEn: 'Hanuman Chalisa',
    subtitleMr: 'गोस्वामी तुलसीदास विरचित संपूर्ण ४० चौपाया व दोहे',
    subtitleEn: 'Complete 40 Chaupais & Dohas by Sant Tulsidas',
    scriptLanguage: 'awadhi',
    scriptLabelMr: 'अवधी / देवनागरी',
    scriptLabelEn: 'Awadhi / Devanagari',
    verseCount: 40,
    verseUnitMr: 'चौपाया',
    verseUnitEn: 'chaupais',
    openingPreview: 'श्रीगुरु चरन सरोज रज निज मनु मुकुरु सुधारि । जय हनुमान ज्ञान गुन सागर...',
    recommendedDayMr: 'शनिवार व मंगळवार',
    recommendedDayEn: 'Saturday & Tuesday',
    searchKeywords: ['hanuman', 'chalisa', 'bajrang', 'tulsidas', 'हनुमान', 'चालीसा', 'बजरंगी', 'पवनसुत'],
  },
  {
    id: 'maruti-stotra',
    category: 'hanuman_ram',
    titleMr: 'मारुती स्तोत्र (भीमरूपी महारुद्रा)',
    titleEn: 'Maruti Stotra (Bhimrupi Maharudra)',
    subtitleMr: 'श्री समर्थ रामदास स्वामी कृत संकटनिरसन स्तोत्र',
    subtitleEn: 'Bhimrupi Maharudra Stotra by Samarth Ramdas Swami',
    scriptLanguage: 'marathi',
    scriptLabelMr: 'मराठी',
    scriptLabelEn: 'Marathi',
    verseCount: 17,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'verses',
    openingPreview: 'भीमरूपी महारुद्रा वज्र हनुमान मारुती । वनारि अंजनीसूता रामदूता प्रभंजना ॥',
    recommendedDayMr: 'शनिवार व मंगळवार',
    recommendedDayEn: 'Saturday & Tuesday',
    searchKeywords: ['maruti', 'bhimrupi', 'ramdas', 'hanuman', 'मारुती', 'भीमरूपी', 'महारुद्रा', 'रामदास'],
  },
  {
    id: 'ram-raksha-stotra',
    category: 'hanuman_ram',
    titleMr: 'श्री राम रक्षा स्तोत्र',
    titleEn: 'Shree Ram Raksha Stotra',
    subtitleMr: 'बुधकौशिक ऋषी विरचित विनियोग, ध्यान व ३८ श्लोक',
    subtitleEn: 'Protective shield hymn to Lord Ram with Viniyog & Dhyanam',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 38,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'चरितं रघुनाथस्य शतकोटिप्रविस्तरम् । एकैकमक्षरं पुंसां महापातकनाशनम् ॥',
    recommendedDayMr: 'रामनवमी व नित्य पठण',
    recommendedDayEn: 'Ram Navami & Daily Path',
    searchKeywords: ['ram', 'raksha', 'raghunath', 'sita', 'राम', 'रक्षा', 'रघुनाथ', 'बुधकौशिक'],
  },
  {
    id: 'shiv-raksha-stotra',
    category: 'shiv',
    titleMr: 'शिव रक्षा स्तोत्र',
    titleEn: 'Shiv Raksha Stotra',
    subtitleMr: 'याज्ञवल्क्य ऋषी विरचित विनियोग व १२ श्लोक',
    subtitleEn: 'Protective Shiv Kavacham revealed to Sage Yajnavalkya',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 12,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'चरितम् देवदेवस्य महादेवस्य पावनम् । अपारम् परमोदारम् चतुर्वर्गस्य साधनम् ॥',
    recommendedDayMr: 'सोमवार व प्रदोष',
    recommendedDayEn: 'Monday & Pradosh',
    searchKeywords: ['shiv', 'shiva', 'raksha', 'mahadev', 'शिव', 'रक्षा', 'महादेव', 'सदाशिव'],
  },
  {
    id: 'shree-shivastuti',
    category: 'shiv',
    titleMr: 'श्री शिवस्तुती',
    titleEn: 'Shree Shivastuti',
    subtitleMr: 'तुजवीण शंभो मज कोण तारी — संपूर्ण ३१ कडवी',
    subtitleEn: 'Classic Marathi Shivastuti — 31 devotional verses',
    scriptLanguage: 'marathi',
    scriptLabelMr: 'मराठी',
    scriptLabelEn: 'Marathi',
    verseCount: 31,
    verseUnitMr: 'कडवी',
    verseUnitEn: 'verses',
    openingPreview: 'कैलासराणा शिवचंद्रमौळी । फणींद्र माथां मुकुटी झळाळी । तुजवीण शंभो मज कोण तारी ॥',
    recommendedDayMr: 'सोमवार व श्रावण मास',
    recommendedDayEn: 'Monday & Shravan',
    searchKeywords: ['shivastuti', 'shiva', 'kailasrana', 'shambho', 'शिवस्तुती', 'कैलासराणा', 'शंभो'],
  },
  {
    id: 'kalabhairava-ashtakam',
    category: 'shiv',
    titleMr: 'श्री कालभैरवाष्टकम् स्तोत्र',
    titleEn: 'Kalabhairava Ashtakam Stotra',
    subtitleMr: 'आद्य शंकराचार्य विरचित संपूर्ण ८ श्लोक व फलश्रुती',
    subtitleEn: 'Complete 8 verses & Phalashruti by Adi Shankaracharya',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 8,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'देवराजसेव्यमानपावनाङ्घ्रिपङ्कजं व्यालयज्ञसूत्रमिन्दुशेखरं कृपाकरम् ।',
    recommendedDayMr: 'कालाष्टमी व शनिवार',
    recommendedDayEn: 'Kalashtami & Saturday',
    searchKeywords: ['kalabhairava', 'kalbharav', 'kaal', 'bhairav', 'ashtakam', 'astakam', 'shiva', 'कालभैरव', 'अष्टकम', 'भैरव'],
  },
  {
    id: 'venkatesh-stotra-marathi',
    category: 'vishnu_venkatesh',
    titleMr: 'श्री व्यंकटेश स्तोत्र (मराठी)',
    titleEn: 'Shree Venkatesh Stotra (Marathi)',
    subtitleMr: 'देवीदास विरचित संपूर्ण १०८ ओव्यांचे प्रार्थनाशतक',
    subtitleEn: 'Complete 108 Marathi Ovis by Sant Devidas',
    scriptLanguage: 'marathi',
    scriptLabelMr: 'मराठी',
    scriptLabelEn: 'Marathi',
    verseCount: 108,
    verseUnitMr: 'ओव्या',
    verseUnitEn: 'ovis',
    openingPreview: 'ॐ नमो जी हेरंबा । सकळादि तू प्रारंभा । आठवूनी तुझी स्वरूपशोभा...',
    recommendedDayMr: 'शनिवार व एकादशी',
    recommendedDayEn: 'Saturday & Ekadashi',
    searchKeywords: ['venkatesh', 'venkatesha', 'marathi', 'devidas', 'balaji', 'व्यंकटेश', 'मराठी', 'देवीदास', 'बालाजी'],
  },
  {
    id: 'venkatesh-stotram-sanskrit',
    category: 'vishnu_venkatesh',
    titleMr: 'श्री वेङ्कटेश स्तोत्रम् (संस्कृत)',
    titleEn: 'Shree Venkatesh Stotram (Sanskrit)',
    subtitleMr: 'ब्रह्माण्डपुराणोक्त ब्रह्मनारदसंवादे १६ श्लोक',
    subtitleEn: '16 Sanskrit shlokas from Brahmanda Purana',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 16,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'वेङ्कटेशो वासुदेवः प्रद्युम्नोऽमितविक्रमः । सङ्कर्षणोऽनिरुद्धश्च शेषाद्रिपतिरेव च ॥',
    recommendedDayMr: 'शनिवार व एकादशी',
    recommendedDayEn: 'Saturday & Ekadashi',
    searchKeywords: ['venkatesh', 'venkateshastotram', 'sanskrit', 'srinivasa', 'balaji', 'वेङ्कटेश', 'व्यंकटेश', 'संस्कृत'],
  },
  {
    id: 'vishnu-sahasranam-stotra',
    category: 'vishnu_venkatesh',
    titleMr: 'श्री विष्णु सहस्रनाम स्तोत्रम्',
    titleEn: 'Shree Vishnu Sahasranam Stotram',
    subtitleMr: 'भगवान श्री विष्णूंची १००० पवित्र नामे — संपूर्ण १०७ श्लोक',
    subtitleEn: '1,000 Sacred Names of Lord Vishnu — Complete 107 Shlokas',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 107,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'विश्वं विष्णुर्वषट्कारो भूतभव्यभवत्प्रभुः । भूतकृद्भूतभृद्भावो भूतात्मा भूतभावनः ॥',
    recommendedDayMr: 'एकादशी व गुरुवार',
    recommendedDayEn: 'Ekadashi & Thursday',
    searchKeywords: ['vishnu', 'sahasranam', 'sahasranama', 'vasudeva', 'विष्णू', 'विष्णु', 'सहस्रनाम', 'सहस्त्रनाम'],
  },
  {
    id: 'sankat-nashan-ganesh-stotra',
    category: 'ganesh_devi',
    titleMr: 'संकट नाशन गणेश स्तोत्रम्',
    titleEn: 'Sankat Nashan Ganesh Stotram',
    subtitleMr: 'नारद उवाच — श्री गणेशाची द्वादश नामे व ८ श्लोक',
    subtitleEn: 'Twelve sacred names of Lord Ganesha by Narada Muni',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 8,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'प्रणम्य शिरसा देवं गौरीपुत्रं विनायकम् । भक्तावासं स्मरेन्नित्यमायुःकामार्थसिद्धये ॥',
    recommendedDayMr: 'संकष्टी चतुर्थी व बुधवार',
    recommendedDayEn: 'Sankashti & Wednesday',
    searchKeywords: ['sankat', 'nashan', 'ganesh', 'ganpati', 'narad', 'संकट', 'नाशन', 'गणेश', 'गणपती'],
  },
  {
    id: 'shree-devi-sukta',
    category: 'ganesh_devi',
    titleMr: 'श्री देवी सूक्त',
    titleEn: 'Shree Devi Sukta',
    subtitleMr: 'या देवी सर्वभूतेषु — तंत्रोक्त २८ श्लोक',
    subtitleEn: 'Tantroktam Devi Suktam (Ya Devi Sarvabhuteshu) — 28 Shlokas',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 28,
    verseUnitMr: 'श्लोक',
    verseUnitEn: 'shlokas',
    openingPreview: 'नमो देव्यै महादेव्यै शिवायै सततं नमः । या देवी सर्वभूतेषु विष्णुमायेति शब्दिता...',
    recommendedDayMr: 'शुक्रवार व नवरात्री',
    recommendedDayEn: 'Friday & Navratri',
    searchKeywords: ['devi', 'sukta', 'durga', 'shakti', 'देवी', 'सूक्त', 'दुर्गा', 'या देवी'],
  },
  {
    id: 'shree-sukta-path',
    category: 'ganesh_devi',
    titleMr: 'श्री सूक्त पाठ',
    titleEn: 'Shree Sukta Path',
    subtitleMr: 'ऋग्वेदोक्त महालक्ष्मी श्रीसूक्त — १६ ऋचा',
    subtitleEn: 'Vedic Shree Suktam hymn to Goddess Mahalakshmi — 16 Richas',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'वैदिक संस्कृत',
    scriptLabelEn: 'Vedic Sanskrit',
    verseCount: 16,
    verseUnitMr: 'ऋचा',
    verseUnitEn: 'richas',
    openingPreview: 'ॐ हिरण्यवर्णां हरिणीं सुवर्णरजतस्रजाम् । चन्द्रां हिरण्मयीं लक्ष्मीं जातवेदो म आवह ॥',
    recommendedDayMr: 'शुक्रवार व पौर्णिमा',
    recommendedDayEn: 'Friday & Pournima',
    searchKeywords: ['shree', 'sri', 'sukta', 'lakshmi', 'mahalakshmi', 'श्री', 'सूक्त', 'लक्ष्मी', 'हिरण्यवर्णां'],
  },
  {
    id: 'ganpati-atharvashirsha',
    category: 'ganesh_devi',
    titleMr: 'श्री गणपती अथर्वशीर्ष',
    titleEn: 'Shree Ganapati Atharvashirsha',
    subtitleMr: 'संपूर्ण शांतीपाठ, १० अनुवाक व फलश्रुती',
    subtitleEn: 'Complete Vedic Upanishad with Shanti Path & Phalashruti',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'वैदिक संस्कृत',
    scriptLabelEn: 'Vedic Sanskrit',
    verseCount: 10,
    verseUnitMr: 'अनुवाक',
    verseUnitEn: 'verses',
    openingPreview: 'ॐ नमस्ते गणपतये । त्वमेव प्रत्यक्षं तत्त्वमसि । त्वमेव केवलं कर्ताऽसि...',
    recommendedDayMr: 'संकष्टी चतुर्थी व मंगळवार',
    recommendedDayEn: 'Sankashti & Tuesday',
    searchKeywords: ['ganpati', 'ganapati', 'ganesh', 'atharvashirsha', 'athravashirsha', 'गणपती', 'गणेश', 'अथर्वशीर्ष'],
  },
  {
    id: 'saraswati-mantra',
    category: 'ganesh_devi',
    titleMr: 'श्री सरस्वती मंत्र व स्तुती',
    titleEn: 'Shree Saraswati Mantra & Vandana',
    subtitleMr: 'विद्या व बुद्धी प्राप्तीसाठी सरस्वती मंत्र व वंदना',
    subtitleEn: 'Sacred Saraswati Beej, Gayatri & Vandana Mantras',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 7,
    verseUnitMr: 'मंत्र / श्लोक',
    verseUnitEn: 'mantras',
    openingPreview: 'या कुन्देन्दुतुषारहारधवला या शुभ्रवस्त्रावृता । ॐ ऐं ह्रीं श्रीं वाग्देव्यै सरस्वत्यै नमः ॥',
    recommendedDayMr: 'वसंत पंचमी व नित्य पठण',
    recommendedDayEn: 'Vasant Panchami & Daily',
    searchKeywords: ['saraswati', 'sarsatviti', 'vidya', 'mantra', 'vandana', 'sharda', 'सरस्वती', 'मंत्र', 'शारदा', 'विद्या'],
  },
  {
    id: 'mahalakshmi-mantra',
    category: 'ganesh_devi',
    titleMr: 'श्री महालक्ष्मी मंत्र व अष्टकम्',
    titleEn: 'Shree Mahalakshmi Mantra & Ashtakam',
    subtitleMr: 'महालक्ष्मी बीज मंत्र, गायत्री व संपूर्ण महालक्ष्मी अष्टकम्',
    subtitleEn: 'Mahalakshmi Mool & Gayatri Mantras with complete Ashtakam',
    scriptLanguage: 'sanskrit',
    scriptLabelMr: 'संस्कृत',
    scriptLabelEn: 'Sanskrit',
    verseCount: 11,
    verseUnitMr: 'मंत्र / श्लोक',
    verseUnitEn: 'verses',
    openingPreview: 'ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद । नमस्तेऽस्तु महामाये श्रीपीठे सुरपूजिते ॥',
    recommendedDayMr: 'शुक्रवार व पौर्णिमा',
    recommendedDayEn: 'Friday & Pournima',
    searchKeywords: ['mahalakshmi', 'maha', 'lakshmi', 'mantra', 'ashtakam', 'devi', 'महालक्ष्मी', 'लक्ष्मी', 'मंत्र', 'अष्टकम्'],
  },
];

export function filterStotras(
  items: StotraMeta[],
  category: StotraCategoryId,
  query: string
): StotraMeta[] {
  const normalizedQuery = query.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [
      item.titleMr,
      item.titleEn,
      item.subtitleMr,
      item.subtitleEn,
      item.openingPreview,
      item.scriptLabelMr,
      item.scriptLabelEn,
      item.recommendedDayMr || '',
      item.recommendedDayEn || '',
      ...item.searchKeywords,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function getCategoryLabel(categoryId: StotraCategoryId, language: 'mr' | 'en'): string {
  const found = STOTRA_CATEGORIES.find((c) => c.id === categoryId);
  if (!found) return '';
  return language === 'mr' ? found.labelMr : found.labelEn;
}
