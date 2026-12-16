export interface DattaJayantiDaySchedule {
  date: string; // YYYY-MM-DD (2026-12-16 .. 2026-12-24)
  dayOfMonth: number;
  dayNameMr: string;
  dayNameEn: string;
  phaseMr: string;
  phaseEn: string;
  gridBadgeMr: string;
  gridBadgeEn: string;
  shortChipMr: string;
  shortChipEn: string;
  /** Primary concise Yag / ritual headline shown first on card & modal */
  mainRitualMr: string;
  mainRitualEn: string;
  /** Optional short supporting ritual note (1 line) */
  subRitualMr?: string;
  subRitualEn?: string;
  /** Clear timing for this specific date */
  timingMr: string;
  timingEn: string;
  titleMr: string;
  titleEn: string;
  ritualsMr: string[];
  ritualsEn: string[];
  specialTimeMr?: string;
  specialTimeEn?: string;
  isMainJayanti?: boolean;
  sevaSuggestionMr: string;
  sevaSuggestionEn: string;
}

export const DATTA_JAYANTI_2026_INFO = {
  darbarTitleMr: 'श्री स्वामी समर्थ दरबार, जयसिंगपूर',
  darbarTitleEn: 'Shree Swami Samarth Darbar, Jaysingpur',
  utsavTitleMr: '॥ श्रीदत्त जयंती ॥ अखंड नाम, जप, यज्ञ सप्ताह',
  utsavTitleEn: 'Shree Datta Jayanti — Akhand Naam, Jap & Yadnya Saptah',
  dateSpanMr: 'दि. १६ ते २४ डिसेंबर २०२६',
  dateSpanEn: '16 – 24 Dec 2026',
  dailyYagTimeMr: 'सर्व याग सकाळी ९:०० वा. सुरू होतील',
  dailyYagTimeEn: 'All Yags start at 9:00 AM daily',
  prahareTitleMr: 'प्रहरे सेवा',
  prahareTitleEn: 'Prahare Seva',
  prahareCompactMr: 'प्रहरे सेवा: महिला सकाळी ८–रात्री ८ · पुरुष रात्री ८–सकाळी ८',
  prahareCompactEn: 'Prahare Seva: Women 8 AM–8 PM · Men 8 PM–8 AM',
  prahareWomenMr: 'महिला सेवेकरी : सकाळी ८:०० ते रात्री ८:००',
  prahareWomenEn: 'Women Sevakaris: 8:00 AM – 8:00 PM',
  prahareMenMr: 'पुरुष सेवेकरी : रात्री ८:०० ते सकाळी ८:००',
  prahareMenEn: 'Men Sevakaris: 8:00 PM – 8:00 AM',
  venueMr: 'गल्ली नं. ५, LP हायस्कूल शेजारी, ठाणेकर मळा, जयसिंगपूर',
  venueEn: 'Lane No. 5, Near LP High School, Thanekar Mala, Jaysingpur',
  venueShortMr: 'LP हायस्कूल शेजारी, जयसिंगपूर',
  venueShortEn: 'Near LP High School, Jaysingpur',
  contactNameMr: 'गोवर्धन दबडे (Anna)',
  contactNameEn: 'Govardhan Dabade (Anna)',
  contactMr: '+९१ ९९६०४ ०१५५०',
  contactEn: '+91 99604 01550',
  posterImageUrl: '/assets/aistudio/0ae4c015-d190-48c0-b908-9b58a632301e_ea41d40b.jpg',
} as const;

export const DATTA_JAYANTI_2026_DAYS: DattaJayantiDaySchedule[] = [
  {
    date: '2026-12-16',
    dayOfMonth: 16,
    dayNameMr: 'बुधवार',
    dayNameEn: 'Wednesday',
    phaseMr: 'पूर्वतयारी',
    phaseEn: 'Pre-Saptah',
    gridBadgeMr: 'दत्त सप्ताह',
    gridBadgeEn: 'Datta Saptah',
    shortChipMr: 'मंडल मांडणी',
    shortChipEn: 'Mandal Setup',
    mainRitualMr: 'ग्रामदेवता सन्मान, मंडल मांडणी',
    mainRitualEn: 'Gramdevata Sanman & Mandal Mandani',
    timingMr: 'सप्ताह पूर्वतयारी विधी',
    timingEn: 'Pre-Saptah Preparation',
    titleMr: 'श्रीदत्त जयंती सप्ताह : ग्रामदेवता सन्मान व मंडल मांडणी',
    titleEn: 'Datta Jayanti Saptah: Gramdevata Sanman & Mandal Mandani',
    ritualsMr: ['ग्रामदेवता सन्मान', 'मंडल मांडणी'],
    ritualsEn: ['Gramdevata Sanman', 'Mandal Mandani'],
    sevaSuggestionMr: 'ग्रामदेवता वंदन व सप्ताह पूर्वतयारी सेवा.',
    sevaSuggestionEn: 'Village deity worship & Saptah setup Seva.',
  },
  {
    date: '2026-12-17',
    dayOfMonth: 17,
    dayNameMr: 'गुरुवार',
    dayNameEn: 'Thursday',
    phaseMr: 'दिन १',
    phaseEn: 'Day 1',
    gridBadgeMr: 'दत्त सप्ताह',
    gridBadgeEn: 'Datta Saptah',
    shortChipMr: 'गुरुचरित्र प्रारंभ',
    shortChipEn: 'Gurucharitra',
    mainRitualMr: 'श्री गुरुचरित्र वाचन प्रारंभ, अग्निस्थापना हवन',
    mainRitualEn: 'Shree Gurucharitra Parayan & Agnisthapana Havan',
    subRitualMr: 'मंडल स्थापना · स्थापित देवता हवन',
    subRitualEn: 'Mandal Sthapana · Sthapit Devata Havan',
    timingMr: 'सकाळी ९:०० वा. सुरू',
    timingEn: 'Starts 9:00 AM',
    titleMr: 'श्री गुरुचरित्र वाचन प्रारंभ, मंडल व अग्निस्थापना हवन',
    titleEn: 'Shree Gurucharitra Parayan Begins, Mandal & Agnisthapana Havan',
    ritualsMr: [
      'श्री गुरुचरित्र वाचन प्रारंभ',
      'मंडल स्थापना व अग्निस्थापना',
      'स्थापित देवता हवन (सकाळी ९:०० वा.)',
    ],
    ritualsEn: [
      'Shree Gurucharitra Parayan Start',
      'Mandal & Agnisthapana',
      'Sthapit Devata Havan (9:00 AM)',
    ],
    sevaSuggestionMr: 'सकाळी ९:०० वा. अग्निस्थापना हवन व गुरुचरित्र पारायण प्रारंभ.',
    sevaSuggestionEn: 'Join 9:00 AM Agnisthapana Havan & Gurucharitra Parayan start.',
  },
  {
    date: '2026-12-18',
    dayOfMonth: 18,
    dayNameMr: 'शुक्रवार',
    dayNameEn: 'Friday',
    phaseMr: 'दिन २',
    phaseEn: 'Day 2',
    gridBadgeMr: 'दत्त सप्ताह',
    gridBadgeEn: 'Datta Saptah',
    shortChipMr: 'गणेश याग',
    shortChipEn: 'Ganesh Yag',
    mainRitualMr: 'गणेश याग / मनोबोध याग',
    mainRitualEn: 'Ganesh Yag / Manobodh Yag',
    subRitualMr: 'नित्य स्वाहाकार',
    subRitualEn: 'Nitya Swahakar',
    timingMr: 'सकाळी ९:०० वा. सुरू',
    timingEn: 'Starts 9:00 AM',
    titleMr: 'नित्य स्वाहाकार, गणेश याग / मनोबोध याग',
    titleEn: 'Nitya Swahakar, Ganesh Yag / Manobodh Yag',
    ritualsMr: ['नित्य स्वाहाकार', 'गणेश याग / मनोबोध याग (सकाळी ९:०० वा.)'],
    ritualsEn: ['Nitya Swahakar', 'Ganesh Yag / Manobodh Yag (9:00 AM)'],
    sevaSuggestionMr: 'सकाळी ९:०० वा. गणेश / मनोबोध याग व अथर्वशीर्ष पठण.',
    sevaSuggestionEn: 'Attend 9:00 AM Ganesh / Manobodh Yag & Atharvashirsha.',
  },
  {
    date: '2026-12-19',
    dayOfMonth: 19,
    dayNameMr: 'शनिवार',
    dayNameEn: 'Saturday',
    phaseMr: 'दिन ३',
    phaseEn: 'Day 3',
    gridBadgeMr: 'दत्त सप्ताह',
    gridBadgeEn: 'Datta Saptah',
    shortChipMr: 'स्वामी याग',
    shortChipEn: 'Swami Yag',
    mainRitualMr: 'स्वामी याग',
    mainRitualEn: 'Shree Swami Yag',
    subRitualMr: 'नित्य स्वाहाकार',
    subRitualEn: 'Nitya Swahakar',
    timingMr: 'सकाळी ९:०० वा. सुरू',
    timingEn: 'Starts 9:00 AM',
    titleMr: 'नित्य स्वाहाकार, स्वामी याग',
    titleEn: 'Nitya Swahakar & Shree Swami Yag',
    ritualsMr: ['नित्य स्वाहाकार', 'स्वामी याग (सकाळी ९:०० वा.)'],
    ritualsEn: ['Nitya Swahakar', 'Shree Swami Yag (9:00 AM)'],
    sevaSuggestionMr: 'सकाळी ९:०० वा. स्वामी याग व श्री स्वामी समर्थ नामजप.',
    sevaSuggestionEn: 'Attend 9:00 AM Swami Yag & Shree Swami Samarth Naam-Jap.',
  },
  {
    date: '2026-12-20',
    dayOfMonth: 20,
    dayNameMr: 'रविवार',
    dayNameEn: 'Sunday',
    phaseMr: 'दिन ४',
    phaseEn: 'Day 4',
    gridBadgeMr: 'दत्त सप्ताह',
    gridBadgeEn: 'Datta Saptah',
    shortChipMr: 'गीताई याग',
    shortChipEn: 'Geetai Yag',
    mainRitualMr: 'गीताई याग',
    mainRitualEn: 'Geetai Yag',
    subRitualMr: 'नित्य स्वाहाकार · मोक्षदा एकादशी / गीता जयंती',
    subRitualEn: 'Nitya Swahakar · Mokshada Ekadashi / Gita Jayanti',
    timingMr: 'सकाळी ९:०० वा. सुरू',
    timingEn: 'Starts 9:00 AM',
    titleMr: 'नित्य स्वाहाकार, गीताई याग',
    titleEn: 'Nitya Swahakar & Geetai Yag',
    ritualsMr: ['नित्य स्वाहाकार', 'गीताई याग (सकाळी ९:०० वा.)'],
    ritualsEn: ['Nitya Swahakar', 'Geetai Yag (9:00 AM)'],
    sevaSuggestionMr: 'गीता जयंती व मोक्षदा एकादशी निमित्त सकाळी ९:०० वा. गीताई याग.',
    sevaSuggestionEn: 'Attend 9:00 AM Geetai Yag on Mokshada Ekadashi & Gita Jayanti.',
  },
  {
    date: '2026-12-21',
    dayOfMonth: 21,
    dayNameMr: 'सोमवार',
    dayNameEn: 'Monday',
    phaseMr: 'दिन ५',
    phaseEn: 'Day 5',
    gridBadgeMr: 'दत्त सप्ताह',
    gridBadgeEn: 'Datta Saptah',
    shortChipMr: 'चंडी याग',
    shortChipEn: 'Chandi Yag',
    mainRitualMr: 'चंडी याग',
    mainRitualEn: 'Chandi Yag',
    subRitualMr: 'नित्य स्वाहाकार',
    subRitualEn: 'Nitya Swahakar',
    timingMr: 'सकाळी ९:०० वा. सुरू',
    timingEn: 'Starts 9:00 AM',
    titleMr: 'नित्य स्वाहाकार, चंडी याग',
    titleEn: 'Nitya Swahakar & Chandi Yag',
    ritualsMr: ['नित्य स्वाहाकार', 'चंडी याग (सकाळी ९:०० वा.)'],
    ritualsEn: ['Nitya Swahakar', 'Chandi Yag (9:00 AM)'],
    sevaSuggestionMr: 'सकाळी ९:०० वा. चंडी याग व श्री देवी सूक्त पठण.',
    sevaSuggestionEn: 'Attend 9:00 AM Chandi Yag & Shree Devi Sukta recitation.',
  },
  {
    date: '2026-12-22',
    dayOfMonth: 22,
    dayNameMr: 'मंगळवार',
    dayNameEn: 'Tuesday',
    phaseMr: 'दिन ६',
    phaseEn: 'Day 6',
    gridBadgeMr: 'दत्त सप्ताह',
    gridBadgeEn: 'Datta Saptah',
    shortChipMr: 'रुद्र याग',
    shortChipEn: 'Rudra Yag',
    mainRitualMr: 'रुद्र याग / मल्हारी याग',
    mainRitualEn: 'Rudra Yag / Malhari Yag',
    subRitualMr: 'नित्य स्वाहाकार',
    subRitualEn: 'Nitya Swahakar',
    timingMr: 'सकाळी ९:०० वा. सुरू',
    timingEn: 'Starts 9:00 AM',
    titleMr: 'नित्य स्वाहाकार, रुद्र याग / मल्हारी याग',
    titleEn: 'Nitya Swahakar, Rudra Yag / Malhari Yag',
    ritualsMr: ['नित्य स्वाहाकार', 'रुद्र याग / मल्हारी याग (सकाळी ९:०० वा.)'],
    ritualsEn: ['Nitya Swahakar', 'Rudra Yag / Malhari Yag (9:00 AM)'],
    sevaSuggestionMr: 'सकाळी ९:०० वा. रुद्र / मल्हारी याग व श्री शिवस्तुती.',
    sevaSuggestionEn: 'Attend 9:00 AM Rudra / Malhari Yag & Shree Shivastuti.',
  },
  {
    date: '2026-12-23',
    dayOfMonth: 23,
    dayNameMr: 'बुधवार',
    dayNameEn: 'Wednesday',
    phaseMr: 'श्रीदत्त जयंती',
    phaseEn: 'Datta Jayanti',
    gridBadgeMr: 'दत्त जयंती',
    gridBadgeEn: 'Datta Jayanti',
    shortChipMr: 'जन्मोत्सव',
    shortChipEn: 'Janmotsav',
    mainRitualMr: 'श्रीदत्त जन्मोत्सव · बलि पूर्णाहुती',
    mainRitualEn: 'Shree Datta Janmotsav · Bali Purnahuti',
    subRitualMr: 'नित्य स्वाहाकार',
    subRitualEn: 'Nitya Swahakar',
    timingMr: 'सकाळी ९:०० वा. याग · दुपारी १२:३९ वा. जन्मोत्सव',
    timingEn: '9:00 AM Yag · 12:39 PM Janmotsav',
    titleMr: 'श्रीदत्त जन्मोत्सव (दुपारी १२:३९ वा.), नित्य स्वाहाकार व बलि पूर्णाहुती',
    titleEn: 'Shree Datta Janmotsav (12:39 PM), Nitya Swahakar & Bali Purnahuti',
    ritualsMr: [
      'नित्य स्वाहाकार व बलि पूर्णाहुती (सकाळी ९:०० वा.)',
      'दुपारी १२:३९ वा. — श्रीदत्त जन्मोत्सव',
    ],
    ritualsEn: [
      'Nitya Swahakar & Bali Purnahuti (9:00 AM)',
      '12:39 PM — Shree Datta Janmotsav',
    ],
    specialTimeMr: 'दुपारी १२:३९ वा. — श्रीदत्त जन्मोत्सव',
    specialTimeEn: '12:39 PM — Shree Datta Janmotsav',
    isMainJayanti: true,
    sevaSuggestionMr: 'सकाळी ९:०० वा. बलि पूर्णाहुती व दुपारी १२:३९ वा. श्रीदत्त जन्मोत्सव आरती.',
    sevaSuggestionEn: 'Join 9:00 AM Bali Purnahuti & 12:39 PM Shree Datta Janmotsav Aarti.',
  },
  {
    date: '2026-12-24',
    dayOfMonth: 24,
    dayNameMr: 'गुरुवार',
    dayNameEn: 'Thursday',
    phaseMr: 'सांगता',
    phaseEn: 'Sangata',
    gridBadgeMr: 'सप्ताह सांगता',
    gridBadgeEn: 'Sangata',
    shortChipMr: 'सत्यदत्त पूजन',
    shortChipEn: 'Satyadatta',
    mainRitualMr: 'श्री सत्यदत्त पूजन, देवता विसर्जन',
    mainRitualEn: 'Shree Satyadatta Pujan & Devata Visarjan',
    subRitualMr: 'अखंड नाम-जप-यज्ञ सप्ताह सांगता',
    subRitualEn: 'Akhand Naam-Jap-Yadnya Saptah Sangata',
    timingMr: 'सकाळी ९:०० वा. सुरू (सप्ताह सांगता)',
    timingEn: 'Starts 9:00 AM (Saptah Finale)',
    titleMr: 'श्री सत्यदत्त पूजन, देवता विसर्जन — अखंड नाम-जप-यज्ञ सप्ताह सांगता',
    titleEn: 'Shree Satyadatta Pujan, Devata Visarjan — Saptah Sangata',
    ritualsMr: [
      'श्री सत्यदत्त पूजन व देवता विसर्जन',
      'अखंड नाम-जप-यज्ञ सप्ताह सांगता',
    ],
    ritualsEn: [
      'Shree Satyadatta Pujan & Devata Visarjan',
      'Akhand Naam-Jap-Yadnya Saptah Sangata',
    ],
    sevaSuggestionMr: 'श्री सत्यदत्त पूजन, देवता विसर्जन व सप्ताह सांगता महाप्रसाद.',
    sevaSuggestionEn: 'Join Shree Satyadatta Pujan, Devata Visarjan & Saptah Sangata.',
  },
];

const SCHEDULE_BY_DATE = new Map<string, DattaJayantiDaySchedule>(
  DATTA_JAYANTI_2026_DAYS.map((entry) => [entry.date, entry])
);

export function getDattaJayantiScheduleByDate(dateStr: string): DattaJayantiDaySchedule | null {
  return SCHEDULE_BY_DATE.get(dateStr) || null;
}

export function isDattaJayanti2026Date(dateStr: string): boolean {
  return SCHEDULE_BY_DATE.has(dateStr);
}
