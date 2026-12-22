export const OFFICIAL_DARBAR_INSTAGRAM_URL =
  'https://www.instagram.com/shree_swami_samarth_darbar_jsp/';
export const OFFICIAL_DARBAR_INSTAGRAM_HANDLE = '@shree_swami_samarth_darbar_jsp';

export type KendraSocialServiceId =
  | 'goseva'
  | 'arogya_mandir'
  | 'annachhatra_bhaktniwas'
  | 'rugn_annadan';

export interface KendraSocialServiceInfo {
  id: KendraSocialServiceId;
  titleMr: string;
  titleEn: string;
  subtitleMr: string;
  subtitleEn: string;
  descriptionMr: string[];
  descriptionEn: string[];
  highlightsTitleMr?: string;
  highlightsTitleEn?: string;
  highlightsMr?: string[];
  highlightsEn?: string[];
  enquiryNoteMr: string;
  enquiryNoteEn: string;
}

/**
 * Confirmed, original devotional descriptions for the four Kendra social services.
 * Strictly avoids newspaper-style language, article headlines, publication dates,
 * news links, outdated statistics, or unverified charges/timings/facilities.
 * Internal research citations are kept strictly in docs/KT documentation.
 */
export const KENDRA_SOCIAL_SERVICES: Record<KendraSocialServiceId, KendraSocialServiceInfo> = {
  goseva: {
    id: 'goseva',
    titleMr: 'गोसेवा',
    titleEn: 'Goseva',
    subtitleMr: 'श्री स्वामी समर्थ गो सेवा संस्था, जयसिंगपूर',
    subtitleEn: 'Shri Swami Samarth Go Seva Sanstha, Jaysingpur',
    descriptionMr: [
      'भारतीय संस्कृतीत गोसेवेला अत्यंत पवित्र आणि पुण्यकारक सेवा मानले गेले आहे. जयसिंगपूर येथील श्री स्वामी समर्थ गो सेवा संस्था ही गोवंशाचे संवर्धन, काळजी आणि आदरभाव जपणारी सेवाभावी संस्था आहे.',
      'सेवा दरबारच्या मूल्यांशी सुसंगत अशी ही उपक्रम मालिका समाजामध्ये भूतदया, करुणा आणि निस्वार्थ सेवाभाव वाढवण्याचा प्रयत्न करते.',
    ],
    descriptionEn: [
      'In Indian spiritual tradition, serving and caring for cows is revered as a deeply sacred act. Shri Swami Samarth Go Seva Sanstha, Jaysingpur, embodies this spirit through compassionate stewardship and devotion.',
      'Rooted in the values of the Seva Darbar, the initiative nurtures kindness, respect for life, and selfless service within the community.',
    ],
    enquiryNoteMr:
      'गोसेवेसंदर्भातील सध्याच्या उपक्रमांची किंवा सहभागाची माहिती जाणून घेण्यासाठी कृपया खालील अधिकृत दरबार संपर्क क्रमांकावर संपर्क साधा.',
    enquiryNoteEn:
      'For current details on Goseva activities or ways to participate, please reach out via the official Darbar contact numbers below.',
  },
  arogya_mandir: {
    id: 'arogya_mandir',
    titleMr: 'आरोग्य मंदिर',
    titleEn: 'Arogya Mandir',
    subtitleMr: 'सेवाभावी व परवडणारा वैद्यकीय सल्ला',
    subtitleEn: 'Affordable Medical Consultations',
    descriptionMr: [
      'उत्तम आरोग्य हाच सुखी आणि सेवाभावी जीवनाचा पाया आहे. समाजातील प्रत्येक घटकाला सहजपणे आरोग्य मार्गदर्शन मिळावे, या उद्देशाने दरबारतर्फे आरोग्य मंदिर उपक्रम राबविला जातो.',
      'या उपक्रमाद्वारे परवडणाऱ्या दरात वैद्यकीय सल्ला दिला जातो, जेणेकरून रुग्ण आणि कुटुंबीयांना वेळेवर, आधार देणारे आणि सुलभ मार्गदर्शन उपलब्ध होऊ शकेल.',
    ],
    descriptionEn: [
      'Good health is the foundation of a peaceful and purposeful life. Arogya Mandir serves the community with a compassionate commitment to making basic medical guidance accessible.',
      'Through this Darbar initiative, affordable medical consultations are made available so patients and families can receive supportive care and guidance when they need it.',
    ],
    enquiryNoteMr:
      'आरोग्य मंदिरच्या सद्य वेळापत्रकाची आणि चौकशीसाठी कृपया खालील अधिकृत दरबार संपर्क क्रमांकावर संपर्क साधा.',
    enquiryNoteEn:
      'For current availability and general enquiries regarding Arogya Mandir, please contact the Seva Darbar using the official details below.',
  },
  annachhatra_bhaktniwas: {
    id: 'annachhatra_bhaktniwas',
    titleMr: 'अन्नछत्र व भक्तनिवास',
    titleEn: 'Annachhatra & Bhakt Niwas',
    subtitleMr: 'अन्नदान आणि भक्तांचे आतिथ्य',
    subtitleEn: 'Sacred Hospitality & Devotee Care',
    descriptionMr: [
      'अन्नदान हे श्रेष्ठ दान मानले गेले आहे आणि स्वामी भक्तांचे आदराने स्वागत करणे हे सेवा दरबारचे महत्त्वाचे वैशिष्ट्य आहे. अन्नछत्र व भक्तनिवास हे दोन्ही उपक्रम भक्तांच्या सेवेसाठी आणि आतिथ्यासाठी समर्पित आहेत.',
      'श्री स्वामी समर्थ जयंती उत्सवासारख्या पवित्र प्रसंगी भक्तांसाठी महाप्रसादाचे आयोजन केले जाते, ज्यामुळे सर्वांना एकत्रितपणे प्रसाद आणि भक्तीचा आनंद घेता येतो.',
    ],
    descriptionEn: [
      'Annadaan — offering nourishment with devotion — and gracious hospitality toward visiting devotees are central to the spirit of Shri Swami Samarth Seva Darbar. Annachhatra and Bhakt Niwas reflect this enduring commitment to care.',
      'During sacred occasions such as Shri Swami Samarth Jayanti celebrations, Mahaprasad is served to devotees, fostering fellowship, gratitude, and shared devotion.',
    ],
    enquiryNoteMr:
      'उत्सवातील महाप्रसादाची माहिती किंवा भक्तनिवासाशी संबंधित चौकशीसाठी कृपया अधिकृत दरबार संपर्क क्रमांकावर संपर्क साधा.',
    enquiryNoteEn:
      'For Mahaprasad details during Darbar celebrations or general enquiries about Annachhatra and Bhakt Niwas, please reach out through the official Darbar contacts below.',
  },
  rugn_annadan: {
    id: 'rugn_annadan',
    titleMr: 'रुग्ण अन्नदान सेवा',
    titleEn: 'Hospital Patient Food Seva',
    subtitleMr: 'रुग्ण आणि त्यांच्या नातेवाईकांसाठी मोफत अन्नदान',
    subtitleEn: 'Free Wholesome Meals for Patients & Relatives',
    descriptionMr: [
      'रुग्णालयातील उपचारांच्या काळात रुग्ण आणि त्यांच्या नातेवाईकांना मोठ्या मानसिक व शारीरिक ताणातून जावे लागते. त्यांच्यावरील दैनंदिन जेवणाची काळजी थोडी हलकी व्हावी, या करुणाभावाने श्री स्वामी समर्थ सेवा केंद्र, जयसिंगपूरतर्फे मोफत रुग्ण अन्नदान सेवा चालवली जाते.',
      'सेवेकरी अत्यंत भक्तीभावाने आणि स्वच्छतेने सकाळ व संध्याकाळचे ताजे, सात्विक भोजन तयार करून रुग्णालयांपर्यंत पोहोचवतात.',
    ],
    descriptionEn: [
      'During times of illness and hospitalization, patients and their accompanying families face immense strain. Shri Swami Samarth Seva Kendra, Jaysingpur, eases this daily burden by providing free, nourishing meals to hospital patients and their relatives.',
      'Prepared and delivered with devotion by dedicated volunteers every morning and evening, each meal brings warmth, comfort, and practical support to families in care.',
    ],
    highlightsTitleMr: 'सेवेची ठळक वैशिष्ट्ये',
    highlightsTitleEn: 'What This Seva Provides',
    highlightsMr: [
      'रुग्ण आणि त्यांच्या नातेवाईकांसाठी पूर्णपणे मोफत सात्विक भोजन',
      'सेवेकऱ्यांमार्फत सकाळी आणि संध्याकाळी वेळेवर भोजन सेवा',
      'चपाती, भाजी, भात, वरण (डाळ) आणि कोशिंबीर यांचा समावेश असलेला घरगुती आहार',
      'संबंधित रुग्णालय प्रशासनाच्या समन्वयाने गरजूंपर्यंत पोहोचवले जाणारे भोजन',
    ],
    highlightsEn: [
      'Free, freshly prepared vegetarian meals for hospital patients and their relatives',
      'Morning and evening meal preparation and delivery by dedicated volunteers',
      'Balanced home-style meals including chapati, vegetables, rice, dal, and salad',
      'Thoughtfully coordinated through hospital administration',
    ],
    enquiryNoteMr:
      'या सेवेसंदर्भात अधिक माहिती किंवा रुग्णालय समन्वयासाठी कृपया अधिकृत दरबार संपर्क क्रमांकावर संपर्क साधा.',
    enquiryNoteEn:
      'For enquiries or coordination regarding Hospital Patient Food Seva, please reach out through the official Darbar contacts below.',
  },
};
