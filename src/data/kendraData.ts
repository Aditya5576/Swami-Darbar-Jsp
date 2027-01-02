/**
 * Single source of truth for M04.01 Kendra Donation V1 & Krupasindhu Abhyasika data.
 *
 * SECURITY INVARIANT (M05-R8):
 * - No personal/test QR bytes, base64, or temporary test UPI destinations may ever be stored here.
 * - Owner-approved official plain Darbar QR asset is permanently active and decodes to the
 *   exact verified payload below.
 * - Owner explicitly confirmed Darbar QR ownership and approved production PDF acknowledgement
 *   activation (2026-12-22). Exact bank-returned UPI payee display string (`exactUpiPayeeName`)
 *   remains `null` until supplied; identifiable wrong-beneficiary filtering matches safely
 *   against Darbar/Getepay/VVSB tokens without falsely rejecting valid Darbar screenshots.
 */

export const DARBAR_OFFICIAL_UPI_ID = 'Getepay.gvi.SB0354302@vvsbbank';
export const DARBAR_OFFICIAL_UPI_PAYLOAD =
  'upi://pay?pa=Getepay.gvi.SB0354302@vvsbbank&pn=Getepay.gvi.SB0354302@vvsbbank';
export const DARBAR_QR_PLAIN_ASSET_PATH = '/assets/aistudio/Darbar_QR_136cc54d.png';

export interface OfficialDonationConfig {
  officialQrEnabled: boolean;
  officialQrAssetPath: string | null;
  officialBeneficiaryName: string | null;
  exactUpiPayeeName?: string | null;
  /**
   * Owner-provided beneficiary display aliases observed in UPI apps (for provisional name
   * matching only — NOT independently bank-verified).
   */
  ownerProvidedBeneficiaryAliases?: readonly string[];
  officialUpiDisplay: string | null;
  lastVerifiedNote: string | null;
}

export const DONATION_OFFICIAL_CONFIG: Readonly<OfficialDonationConfig> = Object.freeze({
  officialQrEnabled: true,
  officialQrAssetPath: DARBAR_QR_PLAIN_ASSET_PATH,
  officialBeneficiaryName: 'Shri Swami Samarth Seva Darbar, Jaysingpur',
  exactUpiPayeeName: null,
  ownerProvidedBeneficiaryAliases: Object.freeze([
    'Shri Swami Samarth Anna Chhatra Va Bhaktaseva Trust',
  ]),
  officialUpiDisplay: DARBAR_OFFICIAL_UPI_ID,
  lastVerifiedNote:
    'M05-R8 (2026-12-22): Owner confirmed Darbar QR ownership (Getepay.gvi.SB0354302@vvsbbank) and approved production PDF acknowledgement activation. MP092 (2027-01-02): Added owner-provided Paytm/trust recipient alias for provisional matching only; exactUpiPayeeName remains null (not independently bank-verified).',
});

export function isOfficialDonationEnabled(
  config: Readonly<OfficialDonationConfig> = DONATION_OFFICIAL_CONFIG
): boolean {
  return Boolean(
    config.officialQrEnabled &&
      config.officialQrAssetPath &&
      config.officialQrAssetPath.trim().length > 0 &&
      config.officialBeneficiaryName &&
      config.officialBeneficiaryName.trim().length > 0
  );
}

/**
 * Determines whether the donation submission & PDF acknowledgement workflow may run.
 * In production builds, the entire submission & PDF workflow stays blocked until
 * official Darbar QR and beneficiary details are confirmed.
 * In development builds ONLY, an explicitly active local test QR session unlocks
 * TEST / SAMPLE — NOT VALID acknowledgements.
 */
export function canRunDonationWorkflow(params: {
  isDevBuild: boolean;
  testQrSessionActive: boolean;
  config?: Readonly<OfficialDonationConfig>;
}): { allowed: boolean; mode: 'official' | 'dev_test' | 'blocked_production' | 'blocked_dev_no_qr' } {
  const cfg = params.config ?? DONATION_OFFICIAL_CONFIG;
  if (isOfficialDonationEnabled(cfg)) {
    return { allowed: true, mode: 'official' };
  }
  if (params.isDevBuild) {
    return params.testQrSessionActive
      ? { allowed: true, mode: 'dev_test' }
      : { allowed: false, mode: 'blocked_dev_no_qr' };
  }
  return { allowed: false, mode: 'blocked_production' };
}

/**
 * Original Swami Samarth photograph assets derived cleanly without facial alteration
 * from the separately attached original Darbar photograph (NOT from the template PNG).
 */
export const DONATION_SWAMI_PORTRAIT_URL = '/assets/donation/swami-original-portrait.jpg';
export const DONATION_SWAMI_WATERMARK_URL = '/assets/donation/swami-original-watermark.jpg';

export const DARBAR_ACK_CONSTANTS = Object.freeze({
  invocation: '॥ श्री स्वामी समर्थ ॥',
  titleMr: 'श्री स्वामी समर्थ सेवा दरबार',
  titleEn: 'Shree Swami Samarth Seva Darbar',
  cityMr: 'जयसिंगपूर',
  cityEn: 'Jaysingpur',
  badgeMr: 'देणगी पोच',
  badgeEn: 'Donation Acknowledgement — Payment Unverified',
  blessingMr: 'आपल्या या भक्तिभावपूर्ण देणगीबद्दल\nश्री स्वामी समर्थांची कृपा आपल्यावर सदैव राहो !',
  disclaimerMr:
    'ही देणगीची पोच आहे. देणगीची अंतिम पुष्टी दरबारच्या अधिकृत नोंदीनुसार करण्यात येईल.',
  disclaimerEn:
    'This is a Donation Acknowledgement (Payment Unverified). Final confirmation is subject to official Darbar records.',
  contacts: Object.freeze([
    Object.freeze({
      nameMr: 'श्री गोवर्धन दाभाडे (अण्णा)',
      nameEn: 'Shri Govardhan Dabhade (Anna)',
      phone: '9960401550',
      telHref: 'tel:+919960401550',
    }),
    Object.freeze({
      nameMr: 'दरबार संपर्क क्रमांक',
      nameEn: 'Darbar Contact Number',
      phone: '9172538720',
      telHref: 'tel:+919172538720',
    }),
  ]),
});

export interface AbhyasikaContact {
  nameMr: string;
  nameEn: string;
  phone: string;
  telHref: string;
}

export const ABHYASIKA_INFO = Object.freeze({
  nameMr: 'श्री स्वामी समर्थ कृपासिंधू अभ्यासिका',
  nameEn: 'Shree Swami Samarth Krupasindhu Abhyasika',
  taglineMr: 'अभ्यासासाठी एक शांत जागा. यशासाठी एक संधी!',
  taglineEn: 'A peaceful place to study. An opportunity to succeed!',
  locationMr: 'श्री स्वामी समर्थ सेवा दरबार, जयसिंगपूर',
  locationEn: 'Shree Swami Samarth Seva Darbar, Jaysingpur',
  posterUrl: '/assets/abhyasika/krupasindhu-poster.jpg',
  posterAvailable: false,
  instagramUrl: 'https://www.instagram.com/krupasindhu_library_jaysingpur/',
  instagramHandle: '@krupasindhu_library_jaysingpur',
  facilities: Object.freeze([
    Object.freeze({
      mr: '१००% मोफत प्रवेश.',
      en: '100% free admission.',
    }),
    Object.freeze({
      mr: 'शांत आणि शिस्तबद्ध वातावरण.',
      en: 'Quiet and disciplined environment.',
    }),
    Object.freeze({
      mr: 'वैयक्तिक अभ्यासासाठी स्वतंत्र जागा.',
      en: 'Dedicated individual seating for personal study.',
    }),
    Object.freeze({
      mr: '१०वी, १२वी, स्पर्धा परीक्षा व कॉलेज विद्यार्थ्यांसाठी.',
      en: 'For 10th, 12th, competitive exam, and college students.',
    }),
    Object.freeze({
      mr: 'श्री स्वामी समर्थ सेवा दरबार, जयसिंगपूर येथे स्थित.',
      en: 'Located at Shree Swami Samarth Seva Darbar, Jaysingpur.',
    }),
  ]),
  contacts: Object.freeze<readonly AbhyasikaContact[]>([
    Object.freeze({
      nameMr: 'अर्चना जगदाळे',
      nameEn: 'Archana Jagdale',
      phone: '9422045451',
      telHref: 'tel:+919422045451',
    }),
    Object.freeze({
      nameMr: 'श्री संजय बीडला',
      nameEn: 'Shri Sanjay Beedla',
      phone: '9822009806',
      telHref: 'tel:+919822009806',
    }),
    Object.freeze({
      nameMr: 'संजय कोळी',
      nameEn: 'Sanjay Koli',
      phone: '9921008720',
      telHref: 'tel:+919921008720',
    }),
  ]),
});
