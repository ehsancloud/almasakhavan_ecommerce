const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (ch) => {
    const fa = FA_DIGITS.indexOf(ch);
    if (fa >= 0) return String(fa);
    const ar = AR_DIGITS.indexOf(ch);
    return ar >= 0 ? String(ar) : ch;
  });
}

export function normalizeText(input: string): string {
  return normalizeDigits(input)
    .replace(/ي/g, 'ی')
    .replace(/ى/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200c+/g, '\u200c')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Normalize Iranian mobile to 09XXXXXXXXX, or null if invalid. Accepts +98 / 0098 / 98 / 9xxxxxxxxx. */
export function normalizeMobile(input: string): string | null {
  let d = normalizeDigits(input).replace(/[\s\-()]/g, '');
  if (d.startsWith('+98')) d = '0' + d.slice(3);
  else if (d.startsWith('0098')) d = '0' + d.slice(4);
  else if (d.startsWith('98') && d.length === 12) d = '0' + d.slice(2);
  else if (/^9\d{9}$/.test(d)) d = '0' + d;
  return /^09\d{9}$/.test(d) ? d : null;
}

export function isValidNationalCode(input: string): boolean {
  const code = normalizeDigits(input).replace(/\D/g, '');
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits[9] ?? -1;
  const sum = digits.slice(0, 9).reduce((acc, d, i) => acc + d * (10 - i), 0);
  const remainder = sum % 11;
  return remainder < 2 ? check === remainder : check === 11 - remainder;
}

export function isValidPostalCode(input: string): boolean {
  return /^\d{10}$/.test(normalizeDigits(input).replace(/\D/g, ''));
}

const FA_TRANSLIT: Record<string, string> = {
  'ا': 'a', 'آ': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 's', 'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh',
  'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't',
  'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'gh', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'و': 'v', 'ه': 'h', 'ی': 'y', 'ئ': 'y', 'ؤ': 'o', 'ء': '', 'ً': '', 'ٌ': '', 'ٍ': '', 'َ': 'a', 'ُ': 'o', 'ِ': 'e', 'ّ': '', 'ْ': '',
};

export function slugify(input: string): string {
  const normalized = normalizeText(input).toLowerCase();
  let out = '';
  for (const ch of normalized) {
    if (/[a-z0-9]/.test(ch)) out += ch;
    else if (FA_TRANSLIT[ch] !== undefined) out += FA_TRANSLIT[ch];
    else if (ch === ' ' || ch === '-' || ch === '_' || ch === '\u200c') out += '-';
  }
  const slug = out.replace(/-+/g, '-').replace(/^-|-$/g, '');
  return slug || 'item';
}

export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>): Promise<string> {
  const root = slugify(base);
  if (!(await exists(root))) return root;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${root}-${i}`;
    if (!(await exists(candidate))) return candidate;
  }
  return `${root}-${Date.now()}`;
}
