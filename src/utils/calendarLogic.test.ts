import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMonthDays,
  getMonthMeta,
  getMonthGrid,
  getDayByDate,
  getYearlySpecialDays,
  searchYear2026,
  formatMarathiDate,
  getTodayDateInfo,
} from './calendarLogic';
import { buildTodayNotificationMessage } from './notificationService';

test('getMonthDays returns correct number of days for all 12 months', () => {
  const expectedDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  for (let m = 1; m <= 12; m++) {
    const days = getMonthDays(m);
    assert.equal(days.length, expectedDays[m - 1], `Month ${m} should have ${expectedDays[m - 1]} days`);
  }
});

test('Swami Samarth Prakat Din is on March 20, 2026', () => {
  const prakatDay = getDayByDate('2026-03-20');
  assert.ok(prakatDay, 'Day should exist');
  assert.equal(prakatDay.isSwamiSpecial, true);
  const festival = prakatDay.festivals.find(f => f.id === 'swami-prakat-din');
  assert.ok(festival, 'Festival swami-prakat-din should be present');
  assert.equal(festival.title, 'श्री स्वामी समर्थ महाराज प्रगट दिन महामहोत्सव');
});

test('Swami Samarth Mahasamadhi Day is on April 15, 2026', () => {
  const samadhiDay = getDayByDate('2026-04-15');
  assert.ok(samadhiDay, 'Day should exist');
  assert.equal(samadhiDay.isSwamiSpecial, true);
  const festival = samadhiDay.festivals.find(f => f.id === 'swami-punyatithi');
  assert.ok(festival, 'Festival swami-punyatithi should be present');
});

test('getMonthGrid aligns start day of week properly', () => {
  // January 2026 starts on Thursday (index 4)
  const janGrid = getMonthGrid(1);
  assert.equal(janGrid[0], null);
  assert.equal(janGrid[1], null);
  assert.equal(janGrid[2], null);
  assert.equal(janGrid[3], null);
  assert.ok(janGrid[4] !== null);
  assert.equal(janGrid[4]?.dayOfMonth, 1);
  assert.equal(janGrid.length % 7, 0, 'Grid length must be multiple of 7');
});

test('getYearlySpecialDays returns all Sankashti and Ekadashi dates', () => {
  const sankashtiDays = getYearlySpecialDays('sankashti');
  assert.ok(sankashtiDays.length >= 12, 'Must have at least 12 Sankashti Chaturthis in 2026');
  
  const ekadashiDays = getYearlySpecialDays('ekadashi');
  assert.ok(ekadashiDays.length >= 18, 'Must have Ekadashi dates across the year');

  const swamiDays = getYearlySpecialDays('swami');
  assert.ok(swamiDays.length >= 3, 'Must include Prakat Din, Punyatithi, Datta Jayanti, Guru Pournima');
});

test('searchYear2026 correctly finds events', () => {
  const searchResults = searchYear2026('गुढीपाडवा');
  assert.ok(searchResults.length > 0, 'Should find Gudi Padwa');
  assert.equal(searchResults[0].date, '2026-03-19');

  const diwaliResults = searchYear2026('लक्ष्मीपूजन');
  assert.ok(diwaliResults.length > 0, 'Should find Lakshmi Pujan');
});

test('formatMarathiDate formats numbers into Devanagari', () => {
  const formatted = formatMarathiDate('2026-03-20');
  assert.equal(formatted, '२० मार्च २०२६');
});

test('translations dictionary contains all required keys for both mr and en', async () => {
  const { TRANSLATIONS } = await import('./translations');
  const mrKeys = Object.keys(TRANSLATIONS.mr);
  const enKeys = Object.keys(TRANSLATIONS.en);
  assert.equal(mrKeys.length, enKeys.length, 'English must have same number of keys as Marathi');
  assert.ok(TRANSLATIONS.en.appTitle.includes('Swami Samarth'));
  assert.ok(TRANSLATIONS.mr.appTitle.includes('स्वामी समर्थ'));
  assert.ok(TRANSLATIONS.mr.appSubtitle.includes('जयसिंगपूर'));
});

test('getTodayDateInfo correctly identifies date and returns valid 2026 DayData', () => {
  // Test with specific known date in 2026: October 29, 2026 (IST)
  const testDate = new Date('2026-10-29T00:00:00+05:30');
  const todayInfo = getTodayDateInfo(testDate);
  assert.equal(todayInfo.dateStr, '2026-10-29');
  assert.equal(todayInfo.monthNumber, 10);
  assert.equal(todayInfo.dayOfMonth, 29);
  assert.ok(todayInfo.dayData);
  assert.equal(todayInfo.dayData.month, 10);
  assert.equal(todayInfo.dayData.dayOfMonth, 29);
  assert.ok(todayInfo.dayData.isSankashti, 'October 29, 2026 should be Sankashti Chaturthi');
});

test('buildTodayNotificationMessage correctly builds Sankashti notification with moonrise', () => {
  const oct29Day = getDayByDate('2026-10-29');
  assert.ok(oct29Day);
  const mrNotif = buildTodayNotificationMessage(oct29Day, 'mr');
  assert.ok(mrNotif.title.includes('संकष्टी चतुर्थी'), 'Should announce Sankashti Chaturthi in title');
  assert.ok(mrNotif.body.includes('०८:५०') || mrNotif.body.includes('चंद्रोदय'), 'Should include moonrise time');

  const enNotif = buildTodayNotificationMessage(oct29Day, 'en');
  assert.ok(enNotif.title.includes('Sankashti Chaturthi'), 'Should announce Sankashti Chaturthi in English');
  assert.equal(oct29Day.isEstimated, false, '2026 curated day should not be marked estimated');
  assert.ok(!enNotif.title.includes('Estimated'), '2026 curated notification should not carry Estimated suffix');
});

test('SUPPORTED_YEARS is strictly 2026–2028; 2026 & 2027 are curated, 2028 is estimated, and 2025/2029/2030 are excluded', async () => {
  const { YEAR_METADATA, SUPPORTED_YEARS } = await import('./calendarMultiYear');
  const { searchYear, getYearlySpecialDays } = await import('./calendarLogic');
  assert.deepEqual([...SUPPORTED_YEARS], [2026, 2027, 2028]);
  assert.equal(YEAR_METADATA[2027].samvatsarMr, 'पराभव - प्लवंग नाम संवत्सर');

  // Out-of-range years excluded from date lookup, search, and special days
  for (const yr of [2025, 2029, 2030]) {
    assert.equal(getDayByDate(`${yr}-01-15`), null, `${yr} must return null from getDayByDate`);
    assert.deepEqual(searchYear('Ekadashi', yr), [], `${yr} must return empty searchYear results`);
    assert.deepEqual(getYearlySpecialDays('ekadashi', yr), [], `${yr} must return empty special days`);
  }

  const meta2026 = getMonthMeta(3, 2026);
  assert.equal(meta2026.isEstimated, false, '2026 month metadata should be curated');

  const meta2027 = getMonthMeta(3, 2027);
  assert.equal(meta2027.isEstimated, false, '2027 month metadata should be curated');

  const jan2027 = getDayByDate('2027-01-15');
  assert.ok(jan2027, '2027 date should exist');
  assert.equal(jan2027.isEstimated, false, '2027 day should be curated');

  const meta2028 = getMonthMeta(3, 2028);
  assert.equal(meta2028.isEstimated, true, '2028 month metadata should be flagged as estimated');

  const jan2028 = getDayByDate('2028-01-15');
  assert.ok(jan2028, '2028 date should exist');
  assert.equal(jan2028.isEstimated, true, '2028 day should be flagged as estimated');

  const mrEstNotif = buildTodayNotificationMessage(jan2028, 'mr');
  assert.ok(mrEstNotif.title.includes('अंदाजित'), 'Marathi notification for estimated year must label estimate');
  const enEstNotif = buildTodayNotificationMessage(jan2028, 'en');
  assert.ok(enEstNotif.title.includes('Estimated'), 'English notification for estimated year must label estimate');
});

test('MP069 Official Darbar Calendar 2027: 365 dates, pixel-verified fixes, 6 Muhurat categories, provenance, and bilingual search', async () => {
  const { get2027MuhuratsForMonth } = await import('../data/calendar2027Data');
  const { searchYear } = await import('./calendarLogic');

  const allDates = new Set<string>();
  let total2027 = 0;
  let ekadashiDays = 0;
  let sankashtiDays = 0;

  for (let m = 1; m <= 12; m++) {
    const days = getMonthDays(m, 2027);
    const meta = getMonthMeta(m, 2027);
    assert.equal(meta.isEstimated, false, `2027-${m} meta must not be estimated`);
    assert.equal(days.length, meta.totalDays);

    for (const d of days) {
      assert.equal(allDates.has(d.date), false, `Duplicate date ${d.date}`);
      allDates.add(d.date);
      assert.equal(d.isEstimated, false, `${d.date} must not be estimated`);
      assert.equal(d.panchangProvenance?.tithiNakshatra, 'printed');
      assert.equal(d.panchangProvenance?.solarTimings, 'calculated');
      assert.ok(d.panchangProvenance?.unavailableFields?.includes('yog'));
      assert.ok(d.panchangProvenance?.unavailableFields?.includes('karan'));
      assert.ok(d.panchangProvenance?.unavailableFields?.includes('amritKaal'));
      assert.ok(d.panchangProvenance?.unavailableFields?.includes('varjyam'));
      assert.ok(!/[0-9]/.test(d.sunrise), `Devanagari sunrise required on ${d.date}`);
      assert.ok(!/[0-9]/.test(d.sunset), `Devanagari sunset required on ${d.date}`);
      if (d.dayOfWeek === 3) {
        assert.ok(d.abhijitMuhuratEn?.includes('Avoid on Wed'), `Wed Abhijit caution missing on ${d.date}`);
      }
      if (d.isEkadashi) ekadashiDays++;
      if (d.isSankashti) sankashtiDays++;
      total2027++;
    }

    const muhurats = get2027MuhuratsForMonth(m);
    assert.equal(muhurats.length, 6, `Month ${m} must expose all 6 Muhurat categories`);
  }

  assert.equal(total2027, 365);
  assert.equal(allDates.size, 365);
  assert.equal(ekadashiDays, 28, 'Reconciled 25 Ekadashi observances + 3 Bhagwat Ekadashi days = 28 marked days');
  assert.equal(sankashtiDays, 12, '12 Sankashti Chaturthi days with printed moonrise');

  // Pixel-verified & owner-confirmed checks
  assert.ok(getDayByDate('2027-01-24')?.timingsPrintedMr?.some(t => t.includes('श्रवणेर्क:')));
  assert.ok(getDayByDate('2027-02-20')?.festivals.some(f => f.title.includes('रेणुका यात्रा सौंदत्ती')));
  assert.ok(getDayByDate('2027-02-27')?.festivals.some(f => f.title.includes('पुर्वेद्युः श्राद्ध')));
  assert.ok(getDayByDate('2027-04-08')?.festivals.some(f => f.title.includes('स्वामी समर्थ महाराज प्रकट दिन')));
  assert.ok(getDayByDate('2027-04-15')?.festivals.some(f => f.title.includes('सिद्धारूढस्वामी')));
  assert.ok(getDayByDate('2027-05-05')?.festivals.some(f => f.title.includes('संत चिले')));
  const may17 = getDayByDate('2027-05-17')!;
  assert.ok(may17.festivals.some(f => f.title.includes('मोरेदादा पुण्यतिथी')));
  assert.equal(may17.isSwamiSpecial, true);
  assert.equal(getDayByDate('2027-05-28')?.tithiRaw, '७');
  assert.equal(getDayByDate('2027-05-28')?.nakshatraRaw, 'धनिष्ठा');
  assert.equal(getDayByDate('2027-05-29')?.tithiRaw, '८');
  assert.equal(getDayByDate('2027-05-29')?.nakshatraRaw, 'शततारका');
  assert.ok(getDayByDate('2027-06-15')?.festivals.some(f => f.title.includes('मल्लखांब')));
  assert.ok(getDayByDate('2027-06-18')?.festivals.some(f => f.title.includes('कारहुण्णिमे')));
  assert.ok(getDayByDate('2027-07-09')?.festivals.some(f => f.title.includes('मौजे रेडा')));
  assert.ok(getDayByDate('2027-07-15')?.festivals.some(f => f.title.includes('शाकगोपद्मव्रतारंभ')));
  assert.ok(getDayByDate('2027-07-17')?.timingsPrintedMr?.some(t => t.includes('७.१७')));
  const jul18 = getDayByDate('2027-07-18')!;
  assert.ok(jul18.festivals.some(f => f.title.includes('पालखी सोहळा')), 'Owner confirmed Jul 18 Guru Purnima Palkhi Sohala');
  const aug02 = getDayByDate('2027-08-02')!;
  assert.equal(aug02.isEclipse, true);
  assert.ok(aug02.panchangProvenance?.unavailableFields?.includes('eclipseContactTimings'));
  assert.ok(getDayByDate('2027-08-31')?.festivals.some(f => f.title.includes('दर्भाहरण')));
  assert.ok(getDayByDate('2027-09-25')?.festivals.some(f => f.title.includes('शुभराय महाराज')));
  assert.ok(getDayByDate('2027-09-30')?.festivals.some(f => f.title.includes('मुक्ताबाई जयंती')));
  assert.ok(getDayByDate('2027-10-16')?.festivals.some(f => f.title.includes('आप्पाचीवाडी')));
  assert.ok(getDayByDate('2027-11-03')?.festivals.some(f => f.title.includes('कड पंचमी')));
  assert.ok(getDayByDate('2027-11-16')?.festivals.some(f => f.title.includes('महालय समाप्ती')));
  assert.ok(getDayByDate('2027-12-01')?.festivals.some(f => f.title.includes('केतय्या स्वामी')));

  // Cross-month splits preserved verbatim
  assert.equal(getDayByDate('2027-07-04')?.tithiRaw, '३०/आषाढ शु.१');
  assert.equal(getDayByDate('2027-09-30')?.tithiRaw, '३०/आश्विन शु.१');

  // 6 Muhurat categories key verifications
  const sepBhumi = get2027MuhuratsForMonth(9).find(x => x.key === 'bhumipujan')!;
  assert.equal(sepBhumi.status, 'missing_or_unreadable');
  assert.equal(sepBhumi.provenance, 'unavailable');

  const octJaval = get2027MuhuratsForMonth(10).find(x => x.key === 'javal')!;
  assert.ok(octJaval.days.includes(21), 'Oct 2027 Javal must include pixel-verified 21');

  const novVastu = get2027MuhuratsForMonth(11).find(x => x.key === 'vastushanti')!;
  assert.deepEqual(novVastu.days, [1, 4, 5, 6, 11, 12, 18, 25]);
  assert.equal(novVastu.days.includes(24), false);

  // Paired Bhagwat Ekadashi distinction (Jan 19, Jul 30, Oct 26)
  for (const dt of ['2027-01-19', '2027-07-30', '2027-10-26']) {
    const day = getDayByDate(dt)!;
    assert.ok(day.festivals.some(f => f.title.includes('भागवत एकादशी')), `${dt} must keep भागवत एकादशी title`);
    assert.ok(buildTodayNotificationMessage(day, 'mr').body.includes('वैष्णव भागवत एकादशी'));
    assert.ok(buildTodayNotificationMessage(day, 'en').body.includes('Paired Vaishnava (Bhagwat) Ekadashi'));
  }

  // Bilingual search across 2027
  assert.ok(searchYear('मोरेदादा', 2027).some(d => d.date === '2027-05-17'));
  assert.ok(searchYear('Moredada', 2027).some(d => d.date === '2027-05-17'));
  assert.ok(searchYear('eclipse', 2027).some(d => d.date === '2027-08-02'));
  assert.ok(searchYear('वास्तुशांती', 2027).some(d => d.date === '2027-11-04'));
  assert.ok(searchYear('vastushanti', 2027).some(d => d.date === '2027-11-04'));
  assert.ok(searchYear('bhagwat', 2027).some(d => d.date === '2027-01-19'));
  assert.ok(searchYear('भागवत एकादशी', 2027).some(d => d.date === '2027-10-26'));
});

test('Asia/Kolkata timezone anchoring handles IST midnight, UTC boundaries, month/year transitions, and DST transitions without date drift', async () => {
  const { getIndiaCivilDateParts } = await import('./calendarLogic');
  const { getMultiYearMonthDays, getMultiYearMonthMeta } = await import('./calendarMultiYear');

  // 1. Just before IST midnight vs exact IST midnight (while UTC and US/PST are still previous day)
  const beforeIstMidnight = new Date('2026-12-16T18:29:59.999Z'); // 23:59:59.999 IST Dec 16
  assert.deepEqual(getIndiaCivilDateParts(beforeIstMidnight), { year: 2026, month: 12, day: 16 });
  assert.equal(getTodayDateInfo(beforeIstMidnight).dateStr, '2026-12-16');

  const atIstMidnight = new Date('2026-12-16T18:30:00.000Z'); // 00:00:00.000 IST Dec 17
  assert.deepEqual(getIndiaCivilDateParts(atIstMidnight), { year: 2026, month: 12, day: 17 });
  const infoDec17 = getTodayDateInfo(atIstMidnight);
  assert.equal(infoDec17.dateStr, '2026-12-17');
  assert.equal(infoDec17.dayData.date, '2026-12-17');
  assert.equal(infoDec17.dayData.isDattaJayantiSaptah, true);

  // 2. UTC midnight (05:30 IST same day) and late-night IST (18:00 UTC)
  assert.equal(getTodayDateInfo(new Date('2026-02-26T00:00:00.000Z')).dateStr, '2026-02-26');
  assert.equal(getTodayDateInfo(new Date('2026-03-19T18:30:00.000Z')).dateStr, '2026-03-20');
  assert.equal(getTodayDateInfo(new Date('2026-03-19T18:30:00.000Z')).dayData.festivals[0]?.id, 'swami-prakat-din');

  // 3. Month-end and Year-end IST transitions (18:30Z on Dec 31 = Jan 1 IST next year)
  assert.equal(getTodayDateInfo(new Date('2026-11-30T18:29:59.000Z')).dateStr, '2026-11-30');
  assert.equal(getTodayDateInfo(new Date('2026-11-30T18:30:00.000Z')).dateStr, '2026-12-01');
  const nyInfo = getTodayDateInfo(new Date('2026-12-31T18:30:00.000Z'));
  assert.equal(nyInfo.year, 2027);
  assert.equal(nyInfo.monthNumber, 1);
  assert.equal(nyInfo.dayOfMonth, 1);
  assert.equal(nyInfo.dateStr, '2027-01-01');

  // 4. Multi-year civil calendar calculations match exact UTC/IST ordinal days across DST months (Mar & Nov) for supported years
  for (const [year, month] of [[2026, 3], [2026, 11], [2027, 3], [2027, 11], [2028, 3], [2028, 11]] as const) {
    const meta = getMultiYearMonthMeta(year, month);
    const days = getMultiYearMonthDays(year, month);
    assert.equal(meta.startDayOfWeek, new Date(Date.UTC(year, month - 1, 1)).getUTCDay());
    assert.equal(days.length, meta.totalDays);
    for (let i = 0; i < days.length; i++) {
      assert.equal(
        days[i].dayOfWeek,
        new Date(Date.UTC(year, month - 1, i + 1)).getUTCDay(),
        `Weekday drift detected at ${year}-${month}-${i + 1}`
      );
    }
  }

  // 5. Out-of-range IST dates keep navigation clamped to 2026–2028 while exposing true civil date & isSupported=false
  const out2025 = getTodayDateInfo(new Date('2025-12-31T18:29:59.000Z'));
  assert.equal(out2025.year, 2026);
  assert.equal(out2025.isSupported, false);
  assert.equal(out2025.civilDateStr, '2025-12-31');
  const out2029 = getTodayDateInfo(new Date('2028-12-31T18:30:00.000Z'));
  assert.equal(out2029.year, 2028);
  assert.equal(out2029.isSupported, false);
  assert.equal(out2029.civilDateStr, '2029-01-01');
});

test('MP072: buildTodayOccasionText handles paired Bhagwat Ekadashi and co-occurring Swami Special accurately', async () => {
  const { buildTodayOccasionText } = await import('./calendarLogic');
  for (const date of ['2027-01-19', '2027-07-30'] as const) {
    const day = getDayByDate(date);
    assert.ok(day, `Missing ${date}`);
    const mr = buildTodayOccasionText(day, 'mr');
    const en = buildTodayOccasionText(day, 'en');
    assert.ok(mr.includes('भागवत (वैष्णव) एकादशी'), `${date} MR must distinguish Bhagwat Ekadashi`);
    assert.ok(!mr.includes('पवित्र एकादशी उपवास'), `${date} MR must not use universal fasting banner`);
    assert.ok(en.includes('Bhagwat (Vaishnava) Ekadashi'), `${date} EN must distinguish Bhagwat Ekadashi`);
  }
  const oct26 = getDayByDate('2027-10-26');
  assert.ok(oct26);
  const octMr = buildTodayOccasionText(oct26, 'mr');
  const octEn = buildTodayOccasionText(oct26, 'en');
  assert.ok(octMr.includes('श्रीपाद श्रीवल्लभ पुण्यतिथी'));
  assert.ok(octMr.includes('भागवत (वैष्णव) एकादशी'));
  assert.ok(octEn.includes('Shreepad Shreevallabh Punyatithi'));
  assert.ok(octEn.includes('Bhagwat (Vaishnava) Ekadashi'));
});

