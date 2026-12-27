import { Body, Controller, Get, HttpCode, Param, Post, Query, Inject } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { PrismaService } from '../../prisma/prisma.service';
import { CatalogService, presentProduct, productInclude } from '../catalog/catalog.service';
import { Public } from '../../common/auth';
import { zodBody } from '../../common/http';
import { parseListQuery, pageMeta, dateRangeWhere } from '../../common/pagination';
import { normalizeMobile, normalizeText } from '../../common/normalize';
import { err } from '../../common/errors';
import { CoreService } from '../core/core.service';
import { HARDCODED_CATEGORIES, dbSlugsForCategory } from '../../common/categories';

const newsletterSchema = z.object({
  email: z.string().email().optional(),
  mobile: z.string().optional(),
}).refine((v) => v.email || v.mobile, { message: 'ایمیل یا موبایل الزامی است' });

const contactSchema = z.object({
  name: z.string().min(2), phone: z.string().min(10),
  subject: z.string().min(2), message: z.string().min(5),
});

// Accepts spec field names AND companion-frontend camelCase aliases.
const wholesaleSchema = z.object({
  name: z.string().min(2).optional(), fullName: z.string().min(2).optional(),
  shopOrCompany: z.string().optional(), companyName: z.string().optional(),
  mobile: z.string().min(10), city: z.string().optional(),
  productsOfInterest: z.string().optional(), productInterest: z.string().optional(),
  estimatedQuantity: z.string().optional(), approxQuantity: z.string().optional(),
  message: z.string().optional(), description: z.string().optional(),
  website: z.string().optional(), // honeypot
}).refine((v) => v.name || v.fullName, { message: 'نام الزامی است' });

@ApiTags('public')
@Public()
@Controller()
export class PublicController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CatalogService) private readonly catalog: CatalogService,
    @Inject(CoreService) private readonly core: CoreService,
  ) {}

  private async hardcodedCategories() {
    const counts = await Promise.all(
      HARDCODED_CATEGORIES.map((c) =>
        this.prisma.product.count({
          where: { status: 'ACTIVE', deletedAt: null,
            category: { slug: { in: dbSlugsForCategory(c.slug) }, deletedAt: null } },
        }),
      ),
    );
    return HARDCODED_CATEGORIES.map((c, i) => ({
      id: c.slug, name: c.name, slug: c.slug, status: 'ACTIVE',
      sortOrder: i, imageUrl: null, productCount: counts[i],
    }));
  }

  @Get('home')
  @ApiOperation({ summary: 'صفحه اصلی: بنر، بخش‌ها، پرفروش‌ها، دسته‌ها' })
  async home() {
    const now = new Date();
    const [sections, banners, bestSellers, categories, blocks] = await Promise.all([
      this.prisma.homeSection.findMany({ where: { enabled: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.banner.findMany({
        where: { status: 'ACTIVE', deletedAt: null, OR: [{ startsAt: null }, { startsAt: { lte: now } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.product.findMany({
        where: { status: 'ACTIVE', deletedAt: null }, include: productInclude,
        orderBy: [{ salesCount: 'desc' }, { createdAt: 'asc' }], take: 12,
      }),
      this.hardcodedCategories(),
      this.prisma.pageContentBlock.findMany({ where: { page: 'home', active: true, deletedAt: null }, orderBy: { sortOrder: 'asc' } }),
    ]);
    return {
      heroBanner: banners.find((b) => b.placement === 'home-hero') ?? banners[0] ?? null,
      banners, sections, homeSections: sections,
      bestSellers: bestSellers.map(presentProduct),
      categories,
      contentBlocks: blocks,
    };
  }

  @Get('categories')
  async categories() {
    // Hardcoded categories (برنج، زعفران، چای، هل); legacy variety rows
    // count toward برنج and are not exposed as separate categories.
    const items = await this.hardcodedCategories();
    return { items, meta: pageMeta(1, items.length, items.length) };
  }

  @Get('products')
  @ApiOperation({ summary: 'لیست محصولات با فیلتر نوع/درجه/وزن/قیمت و مرتب‌سازی' })
  products(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const num = (v: unknown) => (v === undefined ? undefined : Number(String(v).replace(/[^\d.]/g, '')));
    return this.catalog.listProducts({
      page: q.page, limit: q.limit, q: q.q,
      category: (query.category as string) ?? (query.categorySlug as string) ?? (query.riceType as string),
      qualityGrade: (query.qualityGrade as string) ?? (query.quality as string),
      weightKg: num(query.weightKg ?? (query.weight ? Number(query.weight) / (Number(query.weight) >= 100 ? 1000 : 1) : undefined)),
      minPrice: num(query.minPrice ?? query.priceMin),
      maxPrice: num(query.maxPrice ?? query.priceMax),
      sort: (query.sort as string) ?? 'best-selling',
    });
  }

  @Get('products/quick-guide')
  quickGuide(@Query() query: Record<string, unknown>) {
    return this.catalog.quickGuide({
      category: query.category as string | undefined,
      qualityGrade: (query.qualityGrade as string) ?? (query.quality as string),
      weightKg: query.weightKg ? Number(query.weightKg) : undefined,
      budget: query.budget ? Number(query.budget) : undefined,
    });
  }

  @Get('products/:slug')
  product(@Param('slug') slug: string) {
    return this.catalog.productBySlug(slug);
  }

  @Get('blog/categories')
  async blogCategories() {
    const items = await this.prisma.blogCategory.findMany({
      where: { deletedAt: null }, orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { posts: true } } },
    });
    return items.map((c) => ({ ...c, postCount: c._count.posts }));
  }

  @Get('blog')
  async blog(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = {
      status: 'PUBLISHED' as const, deletedAt: null, ...dateRangeWhere(q, 'publishedAt'),
      ...(query.category ? { category: { OR: [{ slug: String(query.category) }, { id: String(query.category) }] } } : {}),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' as const } }, { excerpt: { contains: q.q, mode: 'insensitive' as const } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.blogPost.findMany({
        where, include: { category: true }, orderBy: { publishedAt: 'desc' },
        skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.blogPost.count({ where }),
    ]);
    return { items: items.map(presentPost), meta: pageMeta(q.page, q.limit, total) };
  }

  @Get('blog/:slug')
  async blogPost(@Param('slug') slug: string) {
    const post = await this.prisma.blogPost.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null }, include: { category: true },
    });
    if (!post) throw err.notFound('مقاله');
    await this.prisma.blogPost.update({ where: { id: post.id }, data: { viewCount: { increment: 1 } } });
    const related = await this.prisma.blogPost.findMany({
      where: { categoryId: post.categoryId, id: { not: post.id }, status: 'PUBLISHED', deletedAt: null },
      include: { category: true }, take: 4, orderBy: { publishedAt: 'desc' },
    });
    return { ...presentPost(post), viewCount: post.viewCount + 1, related: related.map(presentPost) };
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('newsletter') @HttpCode(201)
  async newsletter(@Body(zodBody(newsletterSchema)) body: z.infer<typeof newsletterSchema>) {
    const mobile = body.mobile ? normalizeMobile(body.mobile) : null;
    if (body.mobile && !mobile) throw err.validation('شماره موبایل معتبر نیست');
    const subscriber = await this.prisma.newsletterSubscriber.upsert({
      where: body.email ? { email: body.email.toLowerCase() } : { mobile: mobile as string },
      create: { email: body.email?.toLowerCase(), mobile },
      update: { status: 'ACTIVE', unsubscribedAt: null },
    });
    return { id: subscriber.id, status: subscriber.status };
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('contact') @HttpCode(201)
  async contact(@Body(zodBody(contactSchema)) body: z.infer<typeof contactSchema>) {
    const phone = normalizeMobile(body.phone) ?? normalizeText(body.phone);
    const msg = await this.prisma.contactMessage.create({
      data: { name: normalizeText(body.name), phone, subject: normalizeText(body.subject), message: normalizeText(body.message) },
    });
    await this.core.notifyAdmins('CONTACT', 'پیام تماس جدید', body.subject, '/admin/tickets');
    return { id: msg.id, status: msg.status };
  }

  @Get('contact-info')
  async contactInfo() {
    const [settings, social, faqs] = await Promise.all([
      this.prisma.siteSetting.findMany(),
      this.prisma.socialLink.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.faq.findMany({ where: { active: true, deletedAt: null }, orderBy: { sortOrder: 'asc' } }),
    ]);
    const map: Record<string, unknown> = {};
    for (const s of settings) map[s.key] = s.value;
    return {
      siteTitle: map.siteTitle ?? 'الماس اخوان', storeName: map.storeName ?? 'الماس اخوان',
      email: map.email ?? null, phone: map.phone ?? null, address: map.address ?? null,
      province: map.province ?? 'مرکزی', city: map.city ?? 'اراک', postalCode: map.postalCode ?? null,
      workingHours: map.workingHours ?? null,
      map: { lat: map.lat ?? null, lng: map.lng ?? null },
      socialLinks: social, faqs, settings: map,
    };
  }

  @Get('settings/site')
  async siteSettings() {
    const info = await this.contactInfo();
    return info.settings;
  }

  @Get('shipping-methods')
  async shippingMethods() {
    const methods = await this.prisma.shippingMethod.findMany({
      where: { active: true, deletedAt: null }, orderBy: { sortOrder: 'asc' },
    });
    return methods.map((m) => ({
      id: m.id, name: m.name, title: m.name, baseCost: Number(m.baseCost), price: Number(m.baseCost),
      freeShippingThreshold: m.freeShippingThreshold ? Number(m.freeShippingThreshold) : null,
      deliveryTimeText: m.deliveryTimeText, eta: m.deliveryTimeText, description: m.deliveryTimeText,
      sortOrder: m.sortOrder, active: m.active, isPickup: m.isPickup,
    }));
  }

  @Get('banners')
  async banners(@Query() query: Record<string, unknown>) {
    const now = new Date();
    return this.prisma.banner.findMany({
      where: {
        status: 'ACTIVE', deletedAt: null,
        ...(query.placement ? { placement: String(query.placement) } : {}),
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Get('pages/:slug')
  async page(@Param('slug') slug: string) {
    const blocks = await this.prisma.pageContentBlock.findMany({
      where: { page: slug, active: true, deletedAt: null }, orderBy: { sortOrder: 'asc' },
    });
    if (!blocks.length) throw err.notFound('صفحه');
    return { slug, blocks };
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('wholesale-inquiries') @HttpCode(201)
  @ApiOperation({ summary: 'ثبت درخواست خرید عمده (عمومی)' })
  wholesale(@Body(zodBody(wholesaleSchema)) body: z.infer<typeof wholesaleSchema>) {
    return this.createWholesaleLead(body);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('wholesale-requests') @HttpCode(201)
  wholesaleAlias(@Body(zodBody(wholesaleSchema)) body: z.infer<typeof wholesaleSchema>) {
    return this.createWholesaleLead(body);
  }

  private async createWholesaleLead(body: z.infer<typeof wholesaleSchema>) {
    if (body.website) return { id: 'ok', status: 'NEW' }; // honeypot: silently accept bots
    const mobile = normalizeMobile(body.mobile);
    if (!mobile) throw err.validation('شماره موبایل معتبر نیست');
    const lead = await this.prisma.wholesaleLead.create({
      data: {
        name: normalizeText(body.name ?? body.fullName ?? ''),
        shopOrCompany: body.shopOrCompany ?? body.companyName,
        mobile, city: body.city,
        productsOfInterest: body.productsOfInterest ?? body.productInterest,
        estimatedQuantity: body.estimatedQuantity ?? body.approxQuantity,
        message: body.message ?? body.description,
      },
    });
    await this.core.notifyAdmins('WHOLESALE_LEAD', 'درخواست خرید عمده جدید', `${lead.name} — ${lead.city ?? ''}`, '/pos/wholesale-leads');
    return lead;
  }
}

export function presentPost(p: {
  id: string; title: string; slug: string; bodyHtml: string; excerpt: string | null;
  featuredImage: string | null; authorName: string | null; readingMinutes: number;
  status: string; publishedAt: Date | null; viewCount: number; createdAt: Date; updatedAt: Date;
  category?: { id: string; name: string; slug: string } | null;
}) {
  return {
    id: p.id, title: p.title, slug: p.slug, bodyHtml: p.bodyHtml, content: p.bodyHtml,
    excerpt: p.excerpt, featuredImage: p.featuredImage, image: p.featuredImage,
    author: p.authorName, authorName: p.authorName, readingMinutes: p.readingMinutes,
    status: p.status, publishedAt: p.publishedAt, publishedAtISO: p.publishedAt?.toISOString() ?? null,
    viewCount: p.viewCount, views: p.viewCount,
    category: p.category ?? null, categorySlug: p.category?.slug ?? null,
    createdAt: p.createdAt, updatedAt: p.updatedAt,
  };
}
