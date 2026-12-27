/**
 * Central brand-asset paths — the single place to swap in the new logo and
 * the rice-sack artwork.
 *
 * Logo delivered 2026-12-26 (transparent PNG derived from the white-bg JPEG,
 * original kept at public/brand/logo-original.jpeg). Rice sack still pending.
 *
 * To go live once the files arrive:
 *   1. Drop the new logo at        `frontend/public/brand/logo.png`
 *   2. Drop the rice-sack artwork at `frontend/public/brand/rice-sack.png`
 *   3. Flip `USE_NEW_BRAND_ASSETS` to `true` (this one constant).
 * Every surface that imports from here then switches at once. Surfaces that
 * still hardcode `/logotype.png` or `/Logo.png` (admin, POS, auth, invoice,
 * design-system, blog structured data — owned by other agents) must be
 * pointed at `LOGO_SRC` / `LOGO_MARK_SRC` in the same pass; see the handoff
 * report for the full list.
 */
export const USE_NEW_BRAND_ASSETS = true;

/** New logo (pending delivery). */
export const NEW_LOGO_SRC = "/brand/logo.png";
/** Current wordmark, used until the new logo lands. */
export const LEGACY_LOGOTYPE_SRC = "/logotype.png";
/** Current square logo mark (header desktop, structured data). */
export const LEGACY_LOGO_MARK_SRC = "/Logo.png";

/**
 * The logo to render. With the new asset this is the single new logo file;
 * until then it is the current wordmark. Header/footer check
 * `USE_NEW_BRAND_ASSETS` to decide whether the legacy mark is shown next to
 * the wordmark (desktop header) and whether the dark-footer invert filter
 * applies (new logo: shown on a light container instead, no invert).
 */
export const LOGO_SRC = USE_NEW_BRAND_ASSETS ? NEW_LOGO_SRC : LEGACY_LOGOTYPE_SRC;

/** Square mark for icon-ish slots; falls back to the new logo once live. */
export const LOGO_MARK_SRC = USE_NEW_BRAND_ASSETS
  ? NEW_LOGO_SRC
  : LEGACY_LOGO_MARK_SRC;

/** Rice-sack artwork for the hero visual slot (pending delivery). */
export const RICE_SACK_SRC = "/brand/rice-sack.png";
/** Existing product pack shot shown in the hero sack slot until then. */
export const RICE_SACK_PLACEHOLDER_SRC = "/دسته بندی (1).png";
/** What the hero actually renders today. */
// Rice-sack artwork still not delivered (2026-12-26): keep placeholder even
// though the new logo is live. Flip to RICE_SACK_SRC when the file arrives.
export const RICE_SACK_DISPLAY_SRC = RICE_SACK_PLACEHOLDER_SRC;

/**
 * Neutral placeholder for a missing/broken PRODUCT image. Deliberately
 * NOT the logo: a logo in the gallery reads as "the wrong image landed".
 */
export const PRODUCT_PLACEHOLDER_SRC = "/product-placeholder.svg";
