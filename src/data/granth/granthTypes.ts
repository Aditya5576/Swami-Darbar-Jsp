export type GranthId = 'saramrut' | 'durga' | 'malhari';
export type DigitalGranthId = 'durga' | 'malhari';

export interface GranthTextBlock {
  t: 'h' | 'sp' | 'p' | 'li' | 'c';
  p: number;
  k?: string;
  x: string;
  u?: string;
  n?: string;
}

export interface GranthVerseBlock {
  t: 'v';
  p: number;
  no?: string | null;
  l: string[];
  u?: string;
  n?: string;
}

export type GranthBlock = GranthTextBlock | GranthVerseBlock;

export interface GranthStatus {
  transcription: string;
  proofreading: string;
  ownerVerification: 'pending' | 'verified';
}

export interface GranthEditorialNote {
  id: string;
  pdfPage: number;
  printedPage: string;
  sectionId: string;
  ref: string;
  note: string;
}

export interface GranthUnresolvedItem {
  id: string;
  pdfPage: number;
  printedPage: string;
  sectionId: string;
  printedGlyphs: string;
  reason: string;
  status: 'pending_owner_verification' | 'preserved_verbatim' | string;
}

export interface GranthSection {
  id: string;
  indexOrder: number;
  printedIndexNo: string | null;
  titleMr: string;
  titleEn: string;
  pdfPages: [number, number];
  printedPages: [number, number];
  printedRangeLabel: string;
  status: GranthStatus;
  blocks: GranthBlock[];
}

export interface GranthDocument {
  id: DigitalGranthId;
  schemaVersion: number;
  titleMr: string;
  titleEn: string;
  subtitleMr: string;
  subtitleEn: string;
  sourceSummaryMr: string;
  sourceSummaryEn: string;
  omissionNoteMr: string | null;
  omissionNoteEn: string | null;
  status: GranthStatus;
  editorialNotes: GranthEditorialNote[];
  unresolvedItems: GranthUnresolvedItem[];
  sections: GranthSection[];
}

export interface GranthCatalogSectionMeta {
  id: string;
  indexOrder: number;
  printedIndexNo: string | null;
  titleMr: string;
  titleEn: string;
  printedRangeLabel: string;
  pdfPages: [number, number];
  blockCount: number;
  hasPendingVerification: boolean;
  ownerVerification: 'pending' | 'verified';
}

export interface GranthCatalogEntry {
  id: GranthId;
  titleMr: string;
  titleEn: string;
  subtitleMr: string;
  subtitleEn: string;
  badgeMr: string;
  badgeEn: string;
  sectionCount: number;
  isDigitalChunk: boolean;
  ownerVerification: 'pending' | 'verified' | 'existing';
  hasPendingUnresolved?: boolean;
  omissionNoteMr?: string | null;
  omissionNoteEn?: string | null;
  searchKeywords: string[];
}
