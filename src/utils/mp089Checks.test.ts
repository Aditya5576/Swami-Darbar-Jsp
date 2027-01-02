import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../context/LanguageContext';
import { MonthlySevaReminderModal } from '../components/MonthlySevaReminderModal';
import {
  ANNAPURNA_SEVA_ITEMS,
  ANNAPURNA_YOJANA_TITLE_EN,
  ANNAPURNA_YOJANA_TITLE_MR,
  SEVA_CONTRIBUTION_AMOUNT_INR,
  SEVA_CONTRIBUTION_PER_ITEM_INR,
  SEVA_REQUESTED_DEADLINE_DAY,
  getMonthlySevaReminder,
} from './monthlySevaReminder';
import {
  DARBAR_QR_PLAIN_ASSET_PATH,
  DONATION_SWAMI_PORTRAIT_URL,
} from '../data/kendraData';

function read(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
}

describe('MP089 Shri Mata Annapurna Yojana Reminder', () => {
  it('defines strictly six monthly Sevas at ₹15 each summing to ₹90 and official 10th deadline', () => {
    assert.equal(ANNAPURNA_SEVA_ITEMS.length, 6);
    assert.equal(SEVA_CONTRIBUTION_PER_ITEM_INR, 15);
    assert.equal(SEVA_REQUESTED_DEADLINE_DAY, 10);

    const sum = ANNAPURNA_SEVA_ITEMS.reduce((acc, item) => acc + item.amountInr, 0);
    assert.equal(sum, 90);
    assert.equal(sum, SEVA_CONTRIBUTION_AMOUNT_INR);

    for (const item of ANNAPURNA_SEVA_ITEMS) {
      assert.equal(item.amountInr, 15);
      assert.ok(item.labelMr.trim().length > 0);
      assert.ok(item.labelEn.trim().length > 0);
    }
  });

  it('preserves production reminder schedule untouched (30 Dec 2026 IST is null)', () => {
    assert.equal(getMonthlySevaReminder(new Date('2026-12-30T12:00:00+05:30')), null);

    const dec29 = getMonthlySevaReminder(new Date('2026-12-29T09:00:00+05:30'));
    assert.equal(dec29?.kind, 'advance');
    assert.equal(dec29?.targetMonth, 1);
    assert.equal(dec29?.targetYear, 2027);

    const jan1 = getMonthlySevaReminder(new Date('2027-01-01T09:00:00+05:30'));
    assert.equal(jan1?.kind, 'due');
    assert.equal(jan1?.targetMonth, 1);
    assert.equal(jan1?.targetYear, 2027);

    const jan2 = getMonthlySevaReminder(new Date('2027-01-02T09:00:00+05:30'));
    assert.equal(jan2?.kind, 'final');
    assert.equal(jan2?.targetMonth, 1);
    assert.equal(jan2?.targetYear, 2027);
  });

  it('renders complete Marathi Shri Mata Annapurna Yojana modal with QR, portrait, 6 Sevas, ₹90, deadline, disclaimer, and strictly 2 buttons', () => {
    const info = getMonthlySevaReminder(new Date('2027-01-01T09:00:00+05:30'));
    assert.ok(info);

    const html = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(MonthlySevaReminderModal, {
          reminder: info,
          onDismiss: () => {},
          onContribute: () => {},
        })
      )
    );

    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes(ANNAPURNA_YOJANA_TITLE_MR));
    assert.ok(html.includes('₹90'));
    assert.ok(html.includes('₹15'));
    assert.ok(html.includes('जानेवारी 2027'));
    assert.ok(html.includes('10 तारीख'));
    assert.ok(html.includes(DONATION_SWAMI_PORTRAIT_URL));
    assert.ok(html.includes(DARBAR_QR_PLAIN_ASSET_PATH));
    assert.ok(html.includes('आपण यापूर्वीच योगदान दिले असल्यास कृपया या सूचनेकडे दुर्लक्ष करावे.'));
    assert.ok(html.includes('आत्ता योगदान द्या'));

    for (const item of ANNAPURNA_SEVA_ITEMS) {
      assert.ok(html.includes(item.labelMr), `Missing MR seva label: ${item.id}`);
    }

    const buttonCount = (html.match(/<button\b/g) || []).length;
    assert.equal(buttonCount, 2, 'Modal must contain strictly 2 buttons: Close (X) and Contribute Now');
  });

  it('removes temporary dev preview completely, ensures scannable QR + non-overlapping footer, and matches current v2.7.1 What\'s New scope', () => {
    const modalSrc = read('src/components/MonthlySevaReminderModal.tsx');
    const appSrc = read('src/App.tsx');
    const utilSrc = read('src/utils/monthlySevaReminder.ts');
    const releaseSrc = read('src/data/releaseNotes.ts');

    assert.ok(modalSrc.includes('ANNAPURNA_YOJANA_TITLE_EN'));
    assert.ok(ANNAPURNA_YOJANA_TITLE_EN === 'Shri Mata Annapurna Yojana');
    assert.ok(modalSrc.includes('participate voluntarily in individual Sevas'));
    assert.ok(modalSrc.includes('Requested deadline:'));
    assert.ok(modalSrc.includes('of every month'));
    assert.ok(modalSrc.includes('If you have already contributed, please kindly ignore this reminder.'));
    assert.ok(modalSrc.includes('w-24 h-24'), 'Modal must render a crisp scannable QR preview');
    assert.ok(modalSrc.includes('min-h-0 flex-1 overflow-y-auto'), 'Scrollable body must use min-h-0 so footer never overlaps');

    // Temporary preview must be completely gone from source
    assert.ok(!modalSrc.includes('import.meta.env'));
    assert.ok(!modalSrc.includes('previewNotice'));
    assert.ok(!appSrc.includes('sevaPreviewNotice'));
    assert.ok(!appSrc.includes('2027-01-01T09:00:00+05:30'));
    assert.ok(!appSrc.includes('DEV PREVIEW'));
    assert.ok(!appSrc.includes('janPreview'));

    assert.ok(!utilSrc.includes('localStorage'));
    assert.ok(!modalSrc.includes('localStorage'));

    // Current releaseNotes.ts checks (v2.7.1)
    assert.ok(releaseSrc.includes("version: '2.7.1'"));
    assert.ok(releaseSrc.includes("releaseId: '2027-01-02-v2-7-1-release'"));
    assert.ok(releaseSrc.includes('Improved UPI Screenshot Recognition'));
    assert.ok(releaseSrc.includes('Paytm Beneficiary & Wrapped UPI Fix'));
    assert.ok(releaseSrc.includes('Provisional Donation Safeguards'));
    assert.ok(!/direct UPI|MP090|Panchang engine|date panchang/i.test(releaseSrc));
  });
});
