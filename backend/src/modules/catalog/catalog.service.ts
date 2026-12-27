import { Injectable, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { discountPercent, stockState, variantLabel } from '../../common/domain';
import { err } from '../../common/errors';
import { normalizeText } from '../../common/normalize';
import { pageMeta } from '../../common/pagination';
import { categoryLabel, dbSlugsForCategory, normalizeCategorySlug } from '../../common/categories';

export const productInclude = {
  category: true,
  variants: { where: { deletedAt: null }, orderBy: [{ weightGrams: 'asc' as const }, { weightKg: 'asc' as const }, { createdAt: 'asc' as const }] },
  images: { orderBy: { sortOrder: 'asc' as const } },
  specs: { orderBy: { sortOrder: 'asc' as const } },
  faqs: { orderBy: { sortOrder: 'asc' as const } },
  // Approved reviews only: rating/reviewCount are derived from these in
  // presentProduct, never trusted from stored counters (deep-test #3).
  reviews: { where: { status: 'APPROVED' as const, deletedAt: null }, select: { rating: true } },
} satisfies Prisma.ProductInclude;

type ProductWithRelations = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

/** API presentation: spec fields + companion-frontend aliases (title, originalPrice, weights, rating). */
export function presentProduct(p: ProductWithRelations) {
  const variants = p.variants.map((v) => ({
    id: v.id, productId: v.productId, weightKg: v.weightKg,
    weightGrams: v.weightGrams ?? v.weightKg * 1000,
    title: v.title ?? null,
    // Title is the authoritative display label; grams are weight data.
    weightLabel: variantLabel(v),
    sku: v.sku, price: Number(v.price),
    compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
    originalPrice: v.compareAtPrice ? Number(v.compareAtPrice) : null,
    discountPercent: discountPercent(v.price, v.compareAtPrice),
    stock: v.stock, reservedStock: v.reservedStock, availableStock: Math.max(0, v.stock - v.reservedStock),
    lowStockThreshold: v.lowStockThreshold, active: v.active, isDefault: v.isDefault,
    stockState: stockState(v.stock, v.reservedStock, v.lowStockThreshold),
  }));
  // Card pricing (round 6): product-level price fields always come from
  // the cheapest active variant, preferring in-stock ones — never the
  // default variant, so cards/API consumers can't mix variants.
  const activeVariants = variants.filter((v) => v.active);
  const inStockVariants = activeVariants.filter((v) => v.availableStock > 0);
  const cheapestPool = inStockVariants.length > 0 ? inStockVariants : activeVariants;
  const def = cheapestPool.length > 0
    ? cheapestPool.reduce((min, v) =>
        v.price < min.price || (v.price === min.price && v.weightGrams < min.weightGrams) ? v : min)
    : variants[0];
  // Primary = lowest sortOrder (0). Sort defensively so `image`/`gallery`
  // stay correct even if a caller included images without orderBy;
  // createdAt/id break legacy sortOrder ties deterministically.
  const images = [...p.images].sort((a, b) =>
    a.sortOrder - b.sortOrder
    || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    || a.id.localeCompare(b.id));
  return {
    id: p.id, name: p.name, title: p.name, slug: p.slug, description: p.description,
    longDescription: p.longDescription ?? '', descriptionImage: p.descriptionImage ?? null,
    categoryId: p.categoryId,
    category: p.category ? { id: p.category.id, name: categoryLabel(normalizeCategorySlug(p.category.slug) ?? p.category.slug), slug: normalizeCategorySlug(p.category.slug) ?? p.category.slug } : null,
    categorySlug: normalizeCategorySlug(p.category?.slug) ?? p.category?.slug ?? null, categoryLabel: p.category ? categoryLabel(p.category.slug) : null,
    status: p.status, qualityGrade: p.qualityGrade, badges: p.badges,
    badge: p.badges[0] ? { label: p.badges[0], variant: p.badges[0] } : null,
    ...(() => {
      const approved = (p as { reviews?: Array<{ rating: number }> }).reviews;
      if (!approved) return { ratingAvg: p.ratingAvg, rating: p.ratingAvg, reviewCount: p.reviewCount };
      const avg = approved.length
        ? Math.round((approved.reduce((a, r) => a + r.rating, 0) / approved.length) * 10) / 10 : 0;
      return { ratingAvg: avg, rating: avg, reviewCount: approved.length };
    })(),
    saleUnit: p.saleUnit, unit: p.saleUnit, manageStock: p.manageStock, salesCount: p.salesCount,
    price: def?.price ?? 0, originalPrice: def?.originalPrice ?? null,
    cheapestVariantId: def?.id ?? null, cheapestVariantLabel: def?.weightLabel ?? null,
    discountPercent: def?.discountPercent ?? 0,
    stock: variants.reduce((a, v) => a + v.availableStock, 0),
    weights: variants.map((v) => v.weightGrams),
    weight: def ? def.weightGrams : null,
    image: images[0]?.url ?? null, gallery: images.map((i) => i.url),
    images,
    specs: [...p.specs].sort((a, b) => a.sortOrder - b.sortOrder),
    attributes: [...p.specs].sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => ({ key: s.key, value: s.value, sortOrder: s.sortOrder })),
    // Admin-manual سوالات متداول, in admin order; empty = no FAQ tab.
    faqs: [...p.faqs].sort((a, b) => a.sortOrder - b.sortOrder)
      .map((row) => ({ id: row.id, question: row.question, answer: row.answer, sortOrder: row.sortOrder })),
    variants,
    createdAt: p.createdAt, updatedAt: p.updatedAt,
  };
}

export interface ProductListParams {
  page: number; limit: number; q?: string; category?: string; qualityGrade?: string;
  weightKg?: number; minPrice?: number; maxPrice?: number; sort?: string; status?: string;
}

@Injectable()
export class CatalogService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listProducts(params: ProductListParams) {
    const where: Prisma.ProductWhereInput = { deletedAt: null, status: 'ACTIVE' };
    if (params.q) {
      const q = normalizeText(params.q);
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (params.category) {
      // Hardcoded category (or legacy variety slug) matches all its DB rows:
      // برنج includes tarom/hashemi/sadri/fajr/smoked products.
      const hardcoded = normalizeCategorySlug(params.category);
      where.category = hardcoded
        ? { slug: { in: dbSlugsForCategory(hardcoded) ?? [hardcoded] }, deletedAt: null }
        : { OR: [{ slug: params.category }, { id: params.category }, { name: params.category }] };
    }
    if (params.qualityGrade) where.qualityGrade = params.qualityGrade as Prisma.EnumQualityGradeFilter['equals'];
    const variantFilter: Prisma.ProductVariantWhereInput = { active: true, deletedAt: null };
    if (params.weightKg) variantFilter.weightKg = params.weightKg;
    if (params.minPrice !== undefined || params.maxPrice !== undefined) {
      variantFilter.price = {
        ...(params.minPrice !== undefined ? { gte: BigInt(params.minPrice) } : {}),
        ...(params.maxPrice !== undefined ? { lte: BigInt(params.maxPrice) } : {}),
      };
    }
    if (params.weightKg || params.minPrice !== undefined || params.maxPrice !== undefined) {
      where.variants = { some: variantFilter };
    }
    const sortMap: Record<string, Prisma.ProductOrderByWithRelationInput> = {
      'best-selling': { salesCount: 'desc' }, best_selling: { salesCount: 'desc' },
      newest: { createdAt: 'desc' }, cheapest: { createdAt: 'desc' }, expensive: { createdAt: 'desc' },
      'price-asc': { createdAt: 'desc' }, 'price-desc': { createdAt: 'desc' },
    };
    const priceSort = params.sort === 'cheapest' || params.sort === 'price-asc' || params.sort === 'expensive' || params.sort === 'price-desc';
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where, include: productInclude,
        orderBy: sortMap[params.sort ?? ''] ?? { salesCount: 'desc' },
        // price sort is done on the default-variant price below; fetch a bounded window
        skip: priceSort ? 0 : (params.page - 1) * params.limit,
        take: priceSort ? Math.min(500, params.page * params.limit) : params.limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    let items = rows.map(presentProduct);
    if (priceSort) {
      const dir = params.sort === 'cheapest' || params.sort === 'price-asc' ? 1 : -1;
      items = items.sort((a, b) => (a.price - b.price) * dir).slice((params.page - 1) * params.limit, params.page * params.limit);
    }
    return { items, meta: pageMeta(params.page, params.limit, total) };
  }

  async productBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, deletedAt: null, status: 'ACTIVE' }, include: productInclude,
    });
    if (!product) throw err.notFound('محصول');
    const [reviews, similar] = await Promise.all([
      this.prisma.review.findMany({
        where: { productId: product.id, status: 'APPROVED', deletedAt: null },
        orderBy: { createdAt: 'desc' }, take: 50,
        include: { user: { select: { fullName: true } } },
      }),
      this.prisma.product.findMany({
        where: { id: { not: product.id }, status: 'ACTIVE', deletedAt: null,
          category: { slug: { in: dbSlugsForCategory(product.category?.slug) ?? [] }, deletedAt: null } },
        include: productInclude, take: 8, orderBy: { salesCount: 'desc' },
      }),
    ]);
    return {
      ...presentProduct(product),
      reviews: reviews.map((r) => ({
        id: r.id, rating: r.rating, title: r.title, body: r.body, comment: r.body,
        authorName: r.user.fullName, status: r.status, createdAt: r.createdAt,
      })),
      similar: similar.map(presentProduct),
      similarProducts: similar.map(presentProduct),
    };
  }

  /** Quick buying guide: type + grade + amount + budget -> suggested product/variant. */
  async quickGuide(input: { category?: string; qualityGrade?: string; weightKg?: number; budget?: number }) {
    const where: Prisma.ProductWhereInput = { deletedAt: null, status: 'ACTIVE' };
    if (input.category) {
      const hardcoded = normalizeCategorySlug(input.category);
      where.category = hardcoded
        ? { slug: { in: dbSlugsForCategory(hardcoded) ?? [hardcoded] }, deletedAt: null }
        : { OR: [{ slug: input.category }, { name: input.category }] };
    }
    if (input.qualityGrade) where.qualityGrade = input.qualityGrade as Prisma.EnumQualityGradeFilter['equals'];
    const products = await this.prisma.product.findMany({
      where, include: productInclude, orderBy: [{ ratingAvg: 'desc' }, { salesCount: 'desc' }], take: 50,
    });
    const scored = products.map(presentProduct).map((p) => {
      const variant = input.weightKg
        ? p.variants.find((v) => v.weightKg === input.weightKg) ?? p.variants[0]
        : p.variants[0];
      const price = variant?.price ?? p.price;
      const withinBudget = input.budget === undefined || price <= input.budget;
      return { product: p, suggestedVariant: variant ?? null, price, withinBudget, score: (withinBudget ? 100 : 0) + p.ratingAvg * 10 + Math.min(20, p.salesCount / 10) /* p is presented: ratingAvg is review-derived */ };
    }).sort((a, b) => b.score - a.score);
    const best = scored[0];
    if (!best) throw err.notFound('محصول پیشنهادی');
    return { suggested: best.product, suggestedVariant: best.suggestedVariant, alternatives: scored.slice(1, 5).map((s) => s.product) };
  }
}
