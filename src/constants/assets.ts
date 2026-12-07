export const ASSETS = {
  pattern: '/assets/images/pattern.svg',
  bookIcon: '/assets/images/book.svg',
  noise: '/assets/images/noise.gif',
  logo: '/src/assets/images/aim-z6-logo.png',
  covers: {
    fiqh: '/src/assets/images/syllabus_cover_fiqh_1796591579516.jpg',
    quran: '/src/assets/images/syllabus_cover_quran_1796591580331.jpg',
    history: '/src/assets/images/syllabus_cover_history_1796591580778.jpg',
  },
  languages: {
    english: '/assets/images/eng.svg',
    arabic: '/assets/images/arab.svg',
    urdu: '/assets/images/urdu.svg',
    persian: '/assets/images/fars.svg',
    gujarati: '/assets/images/guj.svg',
    hindi: '/assets/images/hindi.svg',
  },
} as const;

export function getLanguageAsset(lang: string): string {
  const l = lang.toLowerCase();
  if (l.includes('arabic')) return ASSETS.languages.arabic;
  if (l.includes('urdu')) return ASSETS.languages.urdu;
  if (l.includes('persian') || l.includes('farsi')) return ASSETS.languages.persian;
  if (l.includes('gujarati')) return ASSETS.languages.gujarati;
  if (l.includes('hindi')) return ASSETS.languages.hindi;
  return ASSETS.languages.english;
}

export const APP_BRAND = {
  name: 'AIM Z6',
  subtitle: 'AIM Management System',
  ownerEmail: 'zuhairabs@gmail.com',
  defaultAcademicYear: '2026-2027',
  requestPrefix: 'REQ',
} as const;

export const DESIGN_COLORS = {
  textPrimary: '#7E655D',
  deepBrown: '#584640',
  primary: '#FBF8F5',
  secondary: '#EEE5DA',
  darkPrimary: '#D1C3B5',
  supportBg: '#577A98',
  supportBtn: '#314F6A',
  bellBg: '#F6C582',
  favBg: '#FFDCAC',
  adBg: '#EE6166',
  ink: '#302A27',
  mutedText: '#6E655F',
} as const;

export const CHART_PALETTE = [
  '#314F6A',
  '#7E655D',
  '#577A98',
  '#D49A45',
  '#3B7A57',
  '#EE6166',
  '#9C8378',
  '#4A6B82',
] as const;

export const SYLLABUS_LANGUAGES = [
  'English',
  'Arabic',
  'Urdu',
  'Gujarati',
  'Persian (Farsi)',
  'Swahili',
  'Bilingual (Arabic/English)',
  'Bilingual (Urdu/English)',
] as const;

export const SYLLABUS_LEVELS = [
  'Foundation',
  'Beginner',
  'Intermediate',
  'Upper Intermediate',
  'Advanced',
  'Scholarly / Senior',
] as const;

export const SYLLABUS_TYPES = [
  'Core Curriculum',
  'Workbook',
  'Teacher Guide',
  'Reference Reader',
  'Revision Booklet',
  'Assessment Pack',
  'Supplementary Module',
] as const;

export const SYLLABUS_SUBJECTS = [
  'Fiqh (Jurisprudence)',
  'Aqaid (Beliefs & Theology)',
  'Quran & Tajweed',
  'Tafsir (Exegesis)',
  'Akhlaq (Ethics & Morality)',
  'Tareekh (Islamic History)',
  'Seerah of Ahlulbayt (AS)',
  'Nahjul Balagha',
  'Sahifa Sajjadiyya',
  'Arabic Language',
  'Dua & Amaal',
] as const;

export const ACADEMIC_YEARS = [
  '2024-2025',
  '2025-2026',
  '2026-2027',
  '2027-2028',
] as const;
