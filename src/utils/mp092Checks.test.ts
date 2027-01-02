import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';
import {
  DARBAR_OFFICIAL_UPI_ID,
  DONATION_OFFICIAL_CONFIG,
} from '../data/kendraData';
import {
  classifyDonationBeneficiary,
  evaluateDonationBeneficiary,
  isWrongBeneficiaryDetected,
  parseDonationOcrText,
  reconcileDonationOcrPasses,
  validateDonorSubmission,
} from './donationOcrParser';

const SYNTH_UTR = '900011112222';
const SYNTH_DONOR = 'Sample Devotee';
const SYNTH_CITY = 'Jaysingpur';
const SYNTH_PAYER_VPA = 'samplepayer@okaxis';
const SYNTH_PAYER_MASKED = '******0000@ptyes';
const OFFICIAL_LOWER = DARBAR_OFFICIAL_UPI_ID.toLowerCase();
const OFFICIAL_UPPER = DARBAR_OFFICIAL_UPI_ID.toUpperCase();

function submitWithOcr(ocrResult: ReturnType<typeof parseDonationOcrText>) {
  return validateDonorSubmission({
    donorName: SYNTH_DONOR,
    city: SYNTH_CITY,
    ocrResult,
    isDevBuild: false,
    testQrSessionActive: false,
    officialConfig: DONATION_OFFICIAL_CONFIG,
  });
}

describe('MP092 — Universal UPI OCR Beneficiary Validation (Anonymized Text Fixtures)', () => {
  it('fixes the exact Paytm dark-mode UPI Lite wrapped lowercase UPI ID and 3-line Trust name pattern', () => {
    const rawText = [
      'Paid Successfully',
      '₹90',
      'Rupees Ninety Only',
      '= Donation Shri Swami Samarth',
      'Maharaj ki Jai',
      'To: Shri Swami Samarth',
      'Anna Chhatra Va',
      'Bhaktaseva Trust',
      'UPI ID:',
      'getepay.gvi.sb0354302@vvs',
      'bbank',
      'From: Sample P Donor',
      `UPI ID: ${SYNTH_PAYER_MASKED}`,
      'UPI Lite',
      'Sample Bank - 0000',
      `UPI Ref No: ${SYNTH_UTR}`,
      '08:05 PM, 01 Jan 2027',
      'Paytm | Powered by UPI | YES BANK',
    ].join('\n');

    const parsed = parseDonationOcrText(rawText);
    assert.equal(parsed.status, 'ready');
    if (parsed.status !== 'ready') return;

    assert.equal(parsed.data.amount, 90);
    assert.equal(parsed.data.upiRef, SYNTH_UTR);
    assert.equal(parsed.data.beneficiaryName, 'Shri Swami Samarth Anna Chhatra Va Bhaktaseva Trust');
    assert.equal(parsed.data.beneficiaryUpiId, OFFICIAL_LOWER);
    assert.deepEqual(parsed.data.beneficiaryEvidence?.recipientUpiIds, [OFFICIAL_LOWER]);
    assert.equal(parsed.data.beneficiaryEvidence?.payerUpiIds.length, 0);

    const evaluation = evaluateDonationBeneficiary(parsed.data, DONATION_OFFICIAL_CONFIG);
    assert.equal(evaluation.status, 'official_match');
    assert.equal(evaluation.matchSource, 'exact_upi_id');
    assert.equal(evaluation.provisionalOnly, true);

    const submission = submitWithOcr(parsed);
    assert.equal(submission.valid, true);
    if (submission.valid) {
      assert.equal(submission.beneficiaryStatus, 'official_match');
      assert.equal(submission.beneficiaryUnverified, false);
    }
  });

  it('keeps exactUpiPayeeName unverified (null) while registering owner-provided Trust alias', () => {
    assert.equal(DONATION_OFFICIAL_CONFIG.exactUpiPayeeName, null);
    assert.ok(
      DONATION_OFFICIAL_CONFIG.ownerProvidedBeneficiaryAliases?.includes(
        'Shri Swami Samarth Anna Chhatra Va Bhaktaseva Trust'
      )
    );

    const aliasEval = evaluateDonationBeneficiary(
      { beneficiaryName: 'Shri Swami Samarth Anna Chhatra Va Bhaktaseva Trust' },
      DONATION_OFFICIAL_CONFIG
    );
    assert.equal(aliasEval.status, 'official_match');
    assert.equal(aliasEval.matchSource, 'owner_provided_alias');
    assert.equal(aliasEval.provisionalOnly, true);
  });

  it('handles wrapped official recipient UPI IDs across split points and letter casing', () => {
    const wrappedVariants = [
      // Split mid-domain lowercase
      ['UPI ID:', 'getepay.gvi.sb0354302@vvs', 'bbank'],
      // Split mid-domain uppercase
      ['UPI ID:', 'GETEPAY.GVI.SB0354302@VVS', 'BBANK'],
      // Split right after '@'
      ['UPI ID:', 'getepay.gvi.sb0354302@', 'vvsbbank'],
      // Split right before '@'
      ['UPI ID:', 'getepay.gvi.sb0354302', '@vvsbbank'],
      // Split mid-username with trailing dot
      ['UPI ID:', 'getepay.gvi.', 'sb0354302@vvsbbank'],
      // Inline uppercase VPA
      [`UPI ID: ${OFFICIAL_UPPER}`],
      // Inline mixed-case VPA
      [`VPA: ${DARBAR_OFFICIAL_UPI_ID}`],
      // 3-line wrap right after '@'
      ['UPI ID:', 'getepay.gvi.sb0354302@', 'vvs', 'bbank'],
    ];

    for (const vpaLines of wrappedVariants) {
      const parsed = parseDonationOcrText([
        'Paid Successfully',
        '₹90',
        'To: Shri Swami Samarth',
        ...vpaLines,
        'From: Sample Donor',
        `UPI ID: ${SYNTH_PAYER_VPA}`,
        `UPI Ref No: ${SYNTH_UTR}`,
        '01 Jan 2027, 08:05 PM',
      ].join('\n'));
      assert.equal(parsed.status, 'ready', `Expected ready for ${vpaLines.join(' | ')}`);
      if (parsed.status !== 'ready') continue;
      assert.equal(parsed.data.beneficiaryUpiId, OFFICIAL_LOWER, `Failed unwrap: ${vpaLines.join(' | ')}`);
      assert.deepEqual(parsed.data.beneficiaryEvidence?.payerUpiIds, [SYNTH_PAYER_VPA]);

      // Exact normalized recipient UPI ID takes precedence over truncated "Shri Swami Samarth"
      const evalRes = evaluateDonationBeneficiary(parsed.data, DONATION_OFFICIAL_CONFIG);
      assert.equal(evalRes.status, 'official_match');
      assert.equal(evalRes.matchSource, 'exact_upi_id');
    }
  });

  it('treats truncated "Shri Swami Samarth" WITHOUT official UPI ID as incomplete (NOT mismatch)', () => {
    const parsed = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Shri Swami Samarth',
      'From: Sample Donor',
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    assert.equal(parsed.status, 'ready');
    if (parsed.status !== 'ready') return;

    const evaluation = evaluateDonationBeneficiary(parsed.data, DONATION_OFFICIAL_CONFIG);
    assert.equal(evaluation.status, 'unverified_missing');
    assert.equal(evaluation.reason, 'incomplete_recipient_name');
    assert.equal(isWrongBeneficiaryDetected(parsed.data.beneficiaryName, DONATION_OFFICIAL_CONFIG), false);

    // Allowed provisionally with explicit Beneficiary Unverified warning
    const sub = submitWithOcr(parsed);
    assert.equal(sub.valid, true);
    if (sub.valid) {
      assert.equal(sub.beneficiaryStatus, 'unverified_missing');
      assert.equal(sub.beneficiaryUnverified, true);
    }
  });

  it('handles partial/cut-off official UPI ID safely without auto-correcting', () => {
    const parsed = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Shri Swami Samarth',
      'UPI ID:',
      'getepay.gvi.sb0354302@vvs',
      'From: Sample Donor',
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    assert.equal(parsed.status, 'ready');
    if (parsed.status !== 'ready') return;

    // Must NOT fabricate "bbank"!
    assert.notEqual(parsed.data.beneficiaryUpiId, OFFICIAL_LOWER);
    assert.equal(parsed.data.beneficiaryUpiId, 'getepay.gvi.sb0354302@vvs');
    // Partial/different VPA paired with Darbar name -> conflict (blocked!)
    const ev = evaluateDonationBeneficiary(parsed.data, DONATION_OFFICIAL_CONFIG);
    assert.equal(ev.status, 'conflict');
    const sub = submitWithOcr(parsed);
    assert.equal(sub.valid, false);
  });

  it('supports synthetic layouts across major UPI apps, UPI Lite, EN/MR/HI labels', () => {
    const appFixtures: Array<{ name: string; text: string }> = [
      {
        name: 'Google Pay',
        text: [
          'To Shri Swami Samarth Anna Chhatra Va',
          'Bhaktaseva Trust',
          OFFICIAL_LOWER,
          '₹90',
          'Pay again',
          'Completed',
          '1 Jan 2027, 8:05 pm',
          'UPI transaction ID',
          SYNTH_UTR,
          'From: Sample Donor',
          SYNTH_PAYER_VPA,
        ].join('\n'),
      },
      {
        name: 'PhonePe',
        text: [
          'Transaction Successful',
          'Paid to',
          'Shri Swami Samarth Anna Chhatra Va Bhaktaseva Trust',
          DARBAR_OFFICIAL_UPI_ID,
          '₹90',
          'Debited from',
          'Sample Bank ••••0000',
          `UTR: ${SYNTH_UTR}`,
          '01 Jan 2027 at 08:05 PM',
        ].join('\n'),
      },
      {
        name: 'BHIM',
        text: [
          'Payment Successful',
          'Money Sent',
          '₹90.00',
          'To: Shri Swami Samarth',
          `VPA: ${OFFICIAL_LOWER}`,
          `RRN: ${SYNTH_UTR}`,
          '01 Jan 2027 | 08:05 PM',
          'From: Sample Donor',
        ].join('\n'),
      },
      {
        name: 'Amazon Pay',
        text: [
          'Payment Successful',
          '₹90',
          'Paid to',
          'Shri Swami Samarth',
          `UPI ID: ${OFFICIAL_LOWER}`,
          'Paid from: Sample Bank',
          `UPI Reference ID: ${SYNTH_UTR}`,
          '01 Jan 2027, 08:05 PM',
        ].join('\n'),
      },
      {
        name: 'WhatsApp Pay',
        text: [
          'Completed',
          '₹90.00',
          'Sent to',
          'Shri Swami Samarth',
          OFFICIAL_LOWER,
          `Transaction ID: ${SYNTH_UTR}`,
          '01 Jan 2027, 8:05 PM',
        ].join('\n'),
      },
      {
        name: 'Navi',
        text: [
          'Payment Successful',
          '₹90',
          'Paid to: Shri Swami Samarth Trust',
          `UPI ID: ${OFFICIAL_LOWER}`,
          'UPI Lite',
          `UTR: ${SYNTH_UTR}`,
          '01 Jan 2027, 08:05 PM',
        ].join('\n'),
      },
      {
        name: 'CRED',
        text: [
          'Payment completed',
          '₹90',
          'Recipient',
          'Shri Swami Samarth',
          `UPI ID: ${OFFICIAL_UPPER}`,
          `Ref No: ${SYNTH_UTR}`,
          '01 Jan 2027, 08:05 PM',
        ].join('\n'),
      },
      {
        name: 'super.money',
        text: [
          'Paid Successfully',
          '₹90',
          'Sent to Shri Swami Samarth',
          `VPA: ${OFFICIAL_LOWER}`,
          `UTR No: ${SYNTH_UTR}`,
          '01 Jan 2027, 08:05 PM',
        ].join('\n'),
      },
      {
        name: 'POP',
        text: [
          'Paid Successfully',
          '₹90',
          'Merchant: Shri Swami Samarth',
          `UPI ID: ${OFFICIAL_LOWER}`,
          `UPI Ref No: ${SYNTH_UTR}`,
          '01 Jan 2027, 08:05 PM',
        ].join('\n'),
      },
      {
        name: 'Bank UPI (Beneficiary/Remitter)',
        text: [
          'Transaction Successful',
          'Amount: ₹90.00',
          'Beneficiary Name: Shri Swami Samarth',
          `Beneficiary UPI ID: ${OFFICIAL_LOWER}`,
          'Remitter: Sample Donor',
          `Payer VPA: ${SYNTH_PAYER_VPA}`,
          `Bank RRN: ${SYNTH_UTR}`,
          '01/01/2027 08:05 PM',
        ].join('\n'),
      },
      {
        name: 'Marathi labels',
        text: [
          'व्यवहार यशस्वी',
          'रक्कम ₹90',
          'प्राप्तकर्ता: श्री स्वामी समर्थ',
          `युपीआय आयडी: ${OFFICIAL_LOWER}`,
          'कडून: नमुना देणगीदार',
          `व्यवहार क्रमांक: ${SYNTH_UTR}`,
          '1 जानेवारी 2027, सकाळी 08:05',
        ].join('\n'),
      },
      {
        name: 'Hindi labels',
        text: [
          'Payment Successful',
          '₹90',
          'भुगतान प्राप्तकर्ता: श्री स्वामी समर्थ',
          `यूपीआई आईडी: ${OFFICIAL_LOWER}`,
          'प्रेषक: नमूना दाता',
          `Ref No: ${SYNTH_UTR}`,
          '01 Jan 2027, 08:05 PM',
        ].join('\n'),
      },
    ];

    for (const fx of appFixtures) {
      const parsed = parseDonationOcrText(fx.text);
      assert.equal(parsed.status, 'ready', `${fx.name} should parse as ready`);
      if (parsed.status !== 'ready') continue;
      assert.equal(parsed.data.beneficiaryUpiId, OFFICIAL_LOWER, `${fx.name} recipient UPI ID mismatch`);
      assert.equal(
        evaluateDonationBeneficiary(parsed.data, DONATION_OFFICIAL_CONFIG).status,
        'official_match',
        `${fx.name} should validate as official_match`
      );
      assert.equal(submitWithOcr(parsed).valid, true, `${fx.name} should pass submission`);
    }
  });

  it('STRICTLY REJECTS wrong recipient UPI IDs, 1-char diffs, sender-only, note-only, and conflicting evidence', () => {
    // 1. Different recipient UPI ID (unrelated merchant)
    const wrongMerchant = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Random Traders',
      'UPI ID: randomtraders@ybl',
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    assert.equal(wrongMerchant.status, 'ready');
    if (wrongMerchant.status === 'ready') {
      assert.equal(evaluateDonationBeneficiary(wrongMerchant.data, DONATION_OFFICIAL_CONFIG).status, 'wrong_beneficiary');
      const sub = submitWithOcr(wrongMerchant);
      assert.equal(sub.valid, false);
      if (!sub.valid) assert.ok(sub.errors.includes('wrong_beneficiary'));
    }

    // 2. Similar-looking 1-character-diff UPI IDs (NEVER accepted via substring!)
    for (const spoofVpa of [
      'getepay.gvi.sb0354303@vvsbbank',
      'getepay.gvi.sb0354302@vvsbank',
      'getepay.gvi.sb0354302@vvsbbank.in',
      'getepay.other.sb9999999@vvsbbank',
      'fakegetepay@vvsbbank',
    ]) {
      assert.equal(
        classifyDonationBeneficiary(spoofVpa, DONATION_OFFICIAL_CONFIG),
        'wrong_beneficiary',
        `Spoof VPA ${spoofVpa} MUST be rejected`
      );
      const parsed = parseDonationOcrText([
        'Paid Successfully',
        '₹90',
        'To: Shri Swami Samarth Anna Chhatra Va Bhaktaseva Trust',
        `UPI ID: ${spoofVpa}`,
        `UPI Ref No: ${SYNTH_UTR}`,
        '01 Jan 2027, 08:05 PM',
      ].join('\n'));
      assert.equal(parsed.status, 'ready');
      if (parsed.status === 'ready') {
        const ev = evaluateDonationBeneficiary(parsed.data, DONATION_OFFICIAL_CONFIG);
        assert.equal(ev.status, 'conflict', `Spoof VPA ${spoofVpa} paired with Trust name MUST conflict`);
        const sub = submitWithOcr(parsed);
        assert.equal(sub.valid, false);
        if (!sub.valid) assert.ok(sub.errors.includes('beneficiary_conflict'));
      }
    }

    // 3. Official UPI ID ONLY in sender ("From:") section -> MUST REJECT!
    const senderOnly = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Random Person',
      'UPI ID: random@okaxis',
      'From: Sender Account',
      `UPI ID: ${OFFICIAL_LOWER}`,
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    assert.equal(senderOnly.status, 'ready');
    if (senderOnly.status === 'ready') {
      assert.equal(senderOnly.data.beneficiaryUpiId, 'random@okaxis');
      assert.deepEqual(senderOnly.data.beneficiaryEvidence?.payerUpiIds, [OFFICIAL_LOWER]);
      assert.equal(evaluateDonationBeneficiary(senderOnly.data, DONATION_OFFICIAL_CONFIG).status, 'wrong_beneficiary');
    }

    // 4. Official UPI ID ONLY in payment note/message -> MUST REJECT!
    const noteOnly = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      `= Donation ${OFFICIAL_LOWER}`,
      'To: Random Person',
      'UPI ID: random@okaxis',
      `Note: ${OFFICIAL_LOWER}`,
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    assert.equal(noteOnly.status, 'ready');
    if (noteOnly.status === 'ready') {
      assert.equal(noteOnly.data.beneficiaryUpiId, 'random@okaxis');
      assert.equal(evaluateDonationBeneficiary(noteOnly.data, DONATION_OFFICIAL_CONFIG).status, 'wrong_beneficiary');
    }

    // 5. Official UPI ID paired with commercial / unrelated recipient name -> CONFLICT!
    const commercialConflict = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Swami Medical Store',
      `UPI ID: ${OFFICIAL_LOWER}`,
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    assert.equal(commercialConflict.status, 'ready');
    if (commercialConflict.status === 'ready') {
      assert.equal(evaluateDonationBeneficiary(commercialConflict.data, DONATION_OFFICIAL_CONFIG).status, 'conflict');
    }

    // 6. Cross-pass conflicting recipient UPI IDs -> NEVER silently pick the first!
    const passA = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Shri Swami Samarth',
      `UPI ID: ${OFFICIAL_LOWER}`,
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    const passB = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Shri Swami Samarth',
      'UPI ID: otheracct@ybl',
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    const reconciled = reconcileDonationOcrPasses([passA, passB]);
    assert.equal(reconciled.status, 'ready');
    if (reconciled.status === 'ready') {
      assert.equal(reconciled.data.beneficiaryEvidence?.conflictingRecipientUpiIds, true);
      assert.equal(reconciled.data.beneficiaryUpiId, null);
      assert.equal(evaluateDonationBeneficiary(reconciled.data, DONATION_OFFICIAL_CONFIG).status, 'conflict');
      const sub = submitWithOcr(reconciled);
      assert.equal(sub.valid, false);
      if (!sub.valid) assert.ok(sub.errors.includes('beneficiary_conflict'));
    }

    // 7. Failed / Pending statuses remain strictly blocked even with official UPI ID
    for (const statusLine of ['Payment Failed', 'Transaction Pending', 'Payment Cancelled', 'Refunded']) {
      const failed = parseDonationOcrText([
        statusLine,
        '₹90',
        'To: Shri Swami Samarth',
        `UPI ID: ${OFFICIAL_LOWER}`,
        `UPI Ref No: ${SYNTH_UTR}`,
        '01 Jan 2027, 08:05 PM',
      ].join('\n'));
      assert.equal(failed.status, 'failed_or_pending', `${statusLine} must stay blocked`);
    }
  });

  it('reconciles a truncated pass with a full multiline trust-name pass cleanly', () => {
    const truncatedPass = parseDonationOcrText([
      'Paid Successfully',
      '₹90',
      'To: Shri Swami Samarth',
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));
    const fullPass = parseDonationOcrText([
      'Paid Successfully',
      'To: Shri Swami Samarth',
      'Anna Chhatra Va',
      'Bhaktaseva Trust',
      'UPI ID:',
      'getepay.gvi.sb0354302@vvs',
      'bbank',
      `UPI Ref No: ${SYNTH_UTR}`,
      '01 Jan 2027, 08:05 PM',
    ].join('\n'));

    const reconciled = reconcileDonationOcrPasses([truncatedPass, fullPass]);
    assert.equal(reconciled.status, 'ready');
    if (reconciled.status !== 'ready') return;
    assert.equal(reconciled.data.beneficiaryName, 'Shri Swami Samarth Anna Chhatra Va Bhaktaseva Trust');
    assert.equal(reconciled.data.beneficiaryUpiId, OFFICIAL_LOWER);
    assert.equal(evaluateDonationBeneficiary(reconciled.data, DONATION_OFFICIAL_CONFIG).status, 'official_match');
  });
});

describe('MP092 — Synthetic Image-to-OCR-to-Validation Verification (sharp + tesseract.js v7)', () => {
  async function renderSvgToPng(svg: string, invertDark = false): Promise<Buffer> {
    let img = sharp(Buffer.from(svg)).png();
    if (invertDark) {
      img = img.grayscale().negate({ alpha: false });
    }
    return img.toBuffer();
  }

  it('reads an anonymized dark-mode Paytm-style wrapped UPI ID image through real Tesseract v7 OCR', async () => {
    const paytmSvg = `
      <svg width="720" height="1280" xmlns="http://www.w3.org/2000/svg">
        <rect width="720" height="1280" fill="#121212"/>
        <rect x="40" y="60" width="640" height="290" rx="24" fill="#0d4f8b"/>
        <text x="360" y="135" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="38" font-weight="bold" text-anchor="middle">Paid Successfully</text>
        <text x="360" y="210" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="52" font-weight="bold" text-anchor="middle">Rs. 90</text>
        <text x="360" y="275" fill="#e2e8f0" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" text-anchor="middle">Donation Shri Swami Samarth</text>
        <text x="360" y="310" fill="#e2e8f0" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" text-anchor="middle">Maharaj ki Jai</text>

        <rect x="40" y="390" width="640" height="760" rx="24" fill="#18181b"/>
        <text x="80" y="465" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="bold">To: Shri Swami Samarth</text>
        <text x="80" y="512" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="bold">Anna Chhatra Va</text>
        <text x="80" y="559" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="bold">Bhaktaseva Trust</text>

        <text x="80" y="625" fill="#d4d4d8" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">UPI ID:</text>
        <text x="80" y="672" fill="#d4d4d8" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">getepay.gvi.sb0354302@vvs</text>
        <text x="80" y="715" fill="#d4d4d8" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">bbank</text>

        <line x1="80" y1="760" x2="640" y2="760" stroke="#52525b" stroke-width="2"/>

        <text x="80" y="830" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="32" font-weight="bold">From: Sample Devotee</text>
        <text x="80" y="880" fill="#d4d4d8" font-family="DejaVu Sans, Arial, sans-serif" font-size="26">UPI ID: ${SYNTH_PAYER_MASKED}</text>
        <text x="80" y="925" fill="#d4d4d8" font-family="DejaVu Sans, Arial, sans-serif" font-size="26">UPI Lite</text>
        <text x="80" y="970" fill="#d4d4d8" font-family="DejaVu Sans, Arial, sans-serif" font-size="26">Sample Bank - 0000</text>
        <text x="80" y="1045" fill="#e4e4e7" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">UPI Ref No: ${SYNTH_UTR}</text>
        <text x="80" y="1095" fill="#d4d4d8" font-family="DejaVu Sans, Arial, sans-serif" font-size="26">08:05 PM, 01 Jan 2027</text>
      </svg>
    `;

    const wrongVpaSvg = `
      <svg width="720" height="900" xmlns="http://www.w3.org/2000/svg">
        <rect width="720" height="900" fill="#ffffff"/>
        <text x="60" y="100" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="38" font-weight="bold">Payment Successful</text>
        <text x="60" y="165" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="44" font-weight="bold">Rs. 90</text>
        <text x="60" y="250" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="32">To: Random Merchant</text>
        <text x="60" y="305" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">UPI ID: random@ybl</text>
        <text x="60" y="385" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">From: Sample Devotee</text>
        <text x="60" y="435" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="26">UPI ID: ${OFFICIAL_LOWER}</text>
        <text x="60" y="520" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="28">UPI Ref No: ${SYNTH_UTR}</text>
        <text x="60" y="575" fill="#111111" font-family="DejaVu Sans, Arial, sans-serif" font-size="26">01 Jan 2027, 08:05 PM</text>
      </svg>
    `;

    const [paytmBuf, wrongBuf] = await Promise.all([
      renderSvgToPng(paytmSvg, true),
      renderSvgToPng(wrongVpaSvg, false),
    ]);

    const worker = await createWorker('eng', 1, {
      langPath: path.resolve('public/ocr/lang'),
      gzip: true,
      cacheMethod: 'none',
    });

    try {
      const paytmOcr = await worker.recognize(paytmBuf);
      const paytmParsed = parseDonationOcrText(paytmOcr.data.text);
      assert.equal(paytmParsed.status, 'ready');
      if (paytmParsed.status === 'ready') {
        assert.equal(paytmParsed.data.amount, 90);
        assert.equal(paytmParsed.data.upiRef, SYNTH_UTR);
        assert.equal(paytmParsed.data.beneficiaryUpiId, OFFICIAL_LOWER);
        assert.ok(paytmParsed.data.beneficiaryName?.includes('Anna Chhatra Va'));
        assert.ok(paytmParsed.data.beneficiaryName?.includes('Bhaktaseva Trust'));
        assert.equal(evaluateDonationBeneficiary(paytmParsed.data, DONATION_OFFICIAL_CONFIG).status, 'official_match');
      }

      const wrongOcr = await worker.recognize(wrongBuf);
      const wrongParsed = parseDonationOcrText(wrongOcr.data.text);
      assert.equal(wrongParsed.status, 'ready');
      if (wrongParsed.status === 'ready') {
        assert.equal(wrongParsed.data.beneficiaryUpiId, 'random@ybl');
        assert.equal(evaluateDonationBeneficiary(wrongParsed.data, DONATION_OFFICIAL_CONFIG).status, 'wrong_beneficiary');
        assert.equal(submitWithOcr(wrongParsed).valid, false);
      }
    } finally {
      await worker.terminate();
    }
  });
});
