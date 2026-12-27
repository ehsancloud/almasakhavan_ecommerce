/**
 * About page metadata. The story copy itself lives in
 * `src/data/about-text.ts` (three generations, two brands, closing).
 * The former placeholder sections — including «نقطه‌های مهم» milestones —
 * were removed with the 2026-12-26 About redesign.
 */
export const ABOUT_PAGE = {
  organization: {
    /**
     * TODO (parent): Gregorian equivalent of the ۱۳۰۵ founding year for
     * schema.org foundingDate (1305 SH spans 1926-03-21–1927-03-21; exact
     * date unknown, so the previous placeholder value is left untouched
     * rather than inventing one).
     */
    foundingDate: "2010",
    slogan: "سه نسل در مسیر اصالت و اعتماد",
  },
} as const;
