import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  HARDCODED_CATEGORIES,
  categoryLabel,
  dbSlugsForCategory,
  isHardcodedCategorySlug,
  normalizeCategorySlug,
} from '../src/common/categories';
import { presentProduct } from '../src/modules/catalog/catalog.service';

describe('hardcoded categories (برنج، زعفران، چای، هل)', () => {
  it('exposes exactly the four fixed categories in order', () => {
    expect(HARDCODED_CATEGORIES.map((c) => c.slug)).toEqual([
      'rice', 'saffron', 'tea', 'cardamom',
    ]);
    expect(HARDCODED_CATEGORIES.map((c) => c.name)).toEqual([
      'برنج', 'زعفران', 'چای', 'هل',
    ]);
  });

  it('maps legacy rice-variety slugs to برنج and rejects unknown slugs', () => {
    for (const legacy of ['tarom', 'hashemi', 'sadri', 'fajr', 'smoked']) {
      expect(normalizeCategorySlug(legacy)).toBe('rice');
    }
    expect(normalizeCategorySlug('saffron')).toBe('saffron');
    expect(normalizeCategorySlug('nonsense')).toBeNull();
    expect(normalizeCategorySlug(null)).toBeNull();
    expect(isHardcodedCategorySlug('tarom')).toBe(false);
    expect(categoryLabel('cardamom')).toBe('هل');
  });

  it('filtering by برنج matches the hardcoded row plus legacy variety rows', () => {
    expect(dbSlugsForCategory('rice')).toContain('rice');
    expect(dbSlugsForCategory('rice')).toContain('smoked');
    expect(dbSlugsForCategory('tea')).toEqual(['tea']);
  });

  it('presentProduct normalizes a legacy category for display', () => {
    const presented = presentProduct({
      id: 'p1', name: 'محصول تست', slug: 'test', description: '',
      status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [],
      ratingAvg: 0, reviewCount: 0, salesCount: 0,
      category: { id: 'c1', name: 'دودی', slug: 'smoked' },
      variants: [], images: [], specs: [], faqs: [], reviews: [],
    } as never);
    expect(presented.categorySlug).toBe('rice');
    expect(presented.category).toEqual({ id: 'c1', name: 'برنج', slug: 'rice' });
  });

  it('migration inserts the four rows without deleting legacy data', () => {
    const sql = readFileSync(
      'prisma/migrations/20261226000000_hardcoded_categories/migration.sql', 'utf8',
    );
    for (const slug of ['rice', 'saffron', 'tea', 'cardamom']) {
      expect(sql).toContain(`'${slug}'`);
    }
    expect(sql).not.toMatch(/DELETE|DROP|UPDATE "Product"/);
  });

  it('seed uses only the hardcoded categories', () => {
    const seed = readFileSync('prisma/seed.ts', 'utf8');
    expect(seed).toContain("slug: 'rice'");
    expect(seed).toContain("slug: 'cardamom'");
    expect(seed).not.toContain("slug: 'tarom'");
  });
});
