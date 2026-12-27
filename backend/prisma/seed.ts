import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { PERMISSIONS, ROLE_PERMISSIONS } from '../src/common/permissions';
import { SEED_BLOG_POSTS } from './blog-content';

const prisma = new PrismaClient();

// SEED_MODE=minimal (first-run/production): admin + roles, categories,
// shipping, settings/templates, home-section skeleton. No demo products,
// blog, banners, coupons, parties or demo customer — admin fills real data.
// Default (demo) keeps the full sample catalogue for local development.
const MINIMAL = process.env.SEED_MODE === 'minimal';

async function main(): Promise<void> {
  console.log(MINIMAL ? 'Seeding Almas Akhavan (minimal, production)…' : 'Seeding Almas Akhavan (demo)…');

  // Roles + permissions
  const permissionRows = new Map<string, string>();
  for (const key of PERMISSIONS) {
    const row = await prisma.permission.upsert({
      where: { key }, create: { key, description: key }, update: {},
    });
    permissionRows.set(key, row.id);
  }
  const roles: Record<string, { nameFa: string; description: string }> = {
    SUPER_ADMIN: { nameFa: 'مدیر کل', description: 'دسترسی کامل به همه بخش‌ها' },
    AUTHOR: { nameFa: 'نویسنده', description: 'وبلاگ و محتوای سایت' },
    SUPPORT: { nameFa: 'پشتیبان', description: 'مشاهده سفارش‌ها و پاسخ به مشتریان و تیکت‌ها' },
    POS_MANAGER: { nameFa: 'مدیر حضوری', description: 'پنل مدیریت حضوری و عمده‌فروشی' },
    CUSTOMER: { nameFa: 'مشتری', description: 'مشتری فروشگاه' },
  };
  const roleRows = new Map<string, string>();
  for (const [key, meta] of Object.entries(roles)) {
    const role = await prisma.role.upsert({
      where: { key }, create: { key, ...meta }, update: meta,
    });
    roleRows.set(key, role.id);
    for (const perm of ROLE_PERMISSIONS[key] ?? []) {
      const permissionId = permissionRows.get(perm);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        create: { roleId: role.id, permissionId }, update: {},
      });
    }
  }

  // Admins (one per role) — DEV passwords, change immediately in production.
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';
  const passwordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });
  const normalizeAdminMobile = (raw?: string) => {
    let d = (raw ?? '').replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[^0-9]/g, '');
    if (d.startsWith('0098')) d = '0' + d.slice(4);
    else if (d.startsWith('98')) d = '0' + d.slice(2);
    return /^09[0-9]{9}$/.test(d) ? d : '09120000001';
  };
  const admins = MINIMAL
    ? [{
        mobile: normalizeAdminMobile(process.env.SEED_ADMIN_MOBILE),
        email: process.env.SEED_ADMIN_EMAIL || 'admin@almasakhavan.ir',
        fullName: 'مدیر کل', role: 'SUPER_ADMIN',
      }]
    : [
    { mobile: '09120000001', email: 'admin@almasakhavan.ir', fullName: 'مدیر کل', role: 'SUPER_ADMIN' },
    { mobile: '09120000002', email: 'author@almasakhavan.ir', fullName: 'نویسنده سایت', role: 'AUTHOR' },
    { mobile: '09120000003', email: 'support@almasakhavan.ir', fullName: 'پشتیبان', role: 'SUPPORT' },
    { mobile: '09120000004', email: 'pos@almasakhavan.ir', fullName: 'مدیر حضوری', role: 'POS_MANAGER' },
      ];
  for (const admin of admins) {
    await prisma.user.upsert({
      where: { mobile: admin.mobile },
      create: {
        mobile: admin.mobile, email: admin.email, fullName: admin.fullName,
        passwordHash, type: 'ADMIN', roleId: roleRows.get(admin.role),
      },
      // Minimal (production) seed is also the recovery path: if this mobile
      // was registered as a customer first, promote it back to admin and
      // reset the password from SEED_ADMIN_PASSWORD. Demo seed stays gentle.
      update: MINIMAL
        ? { fullName: admin.fullName, email: admin.email, roleId: roleRows.get(admin.role),
            type: 'ADMIN', status: 'ACTIVE', deletedAt: null, passwordHash,
            failedLogins: 0, lockedUntil: null }
        : { fullName: admin.fullName, email: admin.email, roleId: roleRows.get(admin.role) },
    });
  }

  // Categories are hardcoded: برنج، زعفران، چای، هل
  const categoryDefs = [
    { name: 'برنج', slug: 'rice' }, { name: 'زعفران', slug: 'saffron' },
    { name: 'چای', slug: 'tea' }, { name: 'هل', slug: 'cardamom' },
  ];
  const categories = new Map<string, string>();
  for (const [i, def] of categoryDefs.entries()) {
    const row = await prisma.category.upsert({
      where: { slug: def.slug }, create: { ...def, sortOrder: i }, update: { name: def.name, sortOrder: i },
    });
    categories.set(def.slug, row.id);
  }

  if (!MINIMAL) {
  // Products with 1/5/10 kg variants (realistic placeholder prices, Toman per 5kg base)
  const productDefs = [
    { name: 'برنج طارم هاشمی', slug: 'tarom-hashemi', category: 'rice', grade: 'GRADE_1' as const, base5kg: 1250000, compare5kg: 1450000, badges: ['BEST_SELLER', 'SPECIAL_DISCOUNT'], },
    { name: 'برنج هاشمی ممتاز', slug: 'hashemi-momtaz', category: 'rice', grade: 'GRADE_1' as const, base5kg: 1150000, compare5kg: null, badges: ['POPULAR'], },
    { name: 'برنج ایرانی درجه یک', slug: 'irani-grade1', category: 'rice', grade: 'GRADE_1' as const, base5kg: 950000, compare5kg: 1050000, badges: ['SPECIAL_OFFER'], },
    { name: 'برنج صدری', slug: 'sadri', category: 'rice', grade: 'GRADE_2' as const, base5kg: 850000, compare5kg: null, badges: ['NEW'], },
    { name: 'برنج فجر', slug: 'fajr', category: 'rice', grade: 'ECONOMY' as const, base5kg: 650000, compare5kg: 720000, badges: [], },
  ];
  for (const def of productDefs) {
    const product = await prisma.product.upsert({
      where: { slug: def.slug },
      create: {
        name: def.name, slug: def.slug, categoryId: categories.get(def.category) as string,
        description: `${def.name} — برنج ایرانی باکیفیت از الماس اخوان، مناسب مصرف روزانه و مهمانی.`,
        status: 'ACTIVE', qualityGrade: def.grade, badges: def.badges,
        ratingAvg: 0, reviewCount: 0, salesCount: 0, // derived from real reviews/orders; never seeded fake
      },
      update: { name: def.name, status: 'ACTIVE', badges: def.badges },
    });
    for (const weightKg of [1, 5, 10]) {
      const price = Math.round((def.base5kg / 5) * weightKg / 1000) * 1000;
      const compare = def.compare5kg ? Math.round((def.compare5kg / 5) * weightKg / 1000) * 1000 : null;
      const sku = `${def.slug}-${weightKg}kg`;
      const existing = await prisma.productVariant.findUnique({ where: { sku } });
      if (!existing) {
        const variant = await prisma.productVariant.create({
          data: {
            productId: product.id, weightKg, weightGrams: weightKg * 1000,
            title: `${weightKg.toLocaleString('fa-IR')} کیلوگرم`,
            sku, price: BigInt(price),
            compareAtPrice: compare ? BigInt(compare) : null,
            stock: 100, lowStockThreshold: 10, isDefault: weightKg === 5,
          },
        });
        await prisma.stockMovement.create({
          data: { variantId: variant.id, delta: 100, balanceAfter: 100, reason: 'ADJUSTMENT', refType: 'OPENING', note: 'موجودی اولیه سید' },
        });
      }
    }
    const specCount = await prisma.productSpec.count({ where: { productId: product.id } });
    if (specCount === 0) {
      await prisma.productSpec.createMany({
        data: [
          { productId: product.id, key: 'نوع برنج', value: def.name, sortOrder: 0 },
          { productId: product.id, key: 'درجه کیفیت', value: def.grade === 'GRADE_1' ? 'درجه یک' : def.grade === 'GRADE_2' ? 'درجه دو' : 'اقتصادی', sortOrder: 1 },
          { productId: product.id, key: 'وزن بسته‌بندی', value: '۱، ۵ و ۱۰ کیلوگرم', sortOrder: 2 },
          { productId: product.id, key: 'محل تولید', value: 'شمال ایران', sortOrder: 3 },
        ],
      });
      await prisma.productFaq.createMany({
        data: [
          { productId: product.id, question: 'این برنج برای چه مصرفی مناسب است؟', answer: 'برای مصرف روزانه و مهمانی مناسب است؛ دانه‌ها پس از پخت کشیده و جدا می‌شوند.', sortOrder: 0 },
          { productId: product.id, question: 'شرایط نگهداری چیست؟', answer: 'در جای خشک و خنک، دور از نور مستقیم نگهداری شود.', sortOrder: 1 },
        ],
      });
    }
  }

  // Recompute stored counters from source data so re-seeding an existing DB
  // also repairs any legacy fake rating/reviewCount/salesCount values.
  for (const product of await prisma.product.findMany({ select: { id: true } })) {
    const approved = await prisma.review.findMany({
      where: { productId: product.id, status: 'APPROVED', deletedAt: null }, select: { rating: true },
    });
    const sold = await prisma.orderItem.aggregate({
      where: { productId: product.id, order: { paymentStatus: 'PAID', deletedAt: null, status: { notIn: ['CANCELED', 'REFUNDED'] } } },
      _sum: { quantity: true },
    });
    await prisma.product.update({
      where: { id: product.id },
      data: {
        ratingAvg: approved.length ? Math.round((approved.reduce((a, r) => a + r.rating, 0) / approved.length) * 10) / 10 : 0,
        reviewCount: approved.length,
        salesCount: sold._sum.quantity ?? 0,
      },
    });
  }

  } // end demo products

  // Shipping methods (admin-managed)
  const shippingDefs = [
    { name: 'پست پیشتاز', baseCost: 80000n, freeShippingThreshold: 2000000n, deliveryTimeText: '۳ تا ۵ روز کاری', sortOrder: 0, isPickup: false },
    { name: 'تیپاکس', baseCost: 120000n, freeShippingThreshold: null, deliveryTimeText: '۲ تا ۴ روز کاری', sortOrder: 1, isPickup: false },
    { name: 'پیک داخل اراک', baseCost: 45000n, freeShippingThreshold: 1000000n, deliveryTimeText: 'همان روز', sortOrder: 2, isPickup: false },
    { name: 'تحویل حضوری از فروشگاه', baseCost: 0n, freeShippingThreshold: null, deliveryTimeText: 'با هماهنگی قبلی', sortOrder: 3, isPickup: true },
  ];
  for (const def of shippingDefs) {
    const existing = await prisma.shippingMethod.findFirst({ where: { name: def.name } });
    if (!existing) await prisma.shippingMethod.create({ data: def });
    else await prisma.shippingMethod.update({ where: { id: existing.id }, data: def });
  }

  // Payment setting (sandbox until merchant id is set in admin panel)
  await prisma.paymentSetting.upsert({
    where: { gateway: 'ZARINPAL' },
    create: { gateway: 'ZARINPAL', sandbox: true, onlinePaymentEnabled: true },
    update: {},
  });

  // SMS templates (editable in admin)
  const smsTemplates = [
    { key: 'otp', title: 'کد ورود مشتری', body: 'کد ورود شما به الماس اخوان: {code}' },
    { key: 'admin-otp', title: 'کد ورود مدیر', body: 'کد ورود مدیریت الماس اخوان: {code}' },
    { key: 'order-paid', title: 'پرداخت سفارش', body: '{name} عزیز، سفارش {orderNumber} با موفقیت پرداخت شد. الماس اخوان' },
    { key: 'order-shipped', title: 'ارسال سفارش', body: 'سفارش {orderNumber} ارسال شد. الماس اخوان' },
    { key: 'cheque-reminder', title: 'یادآوری سررسید چک', body: '{name} عزیز، سررسید چک شما {dueDate} به مبلغ {amount} تومان است. الماس اخوان' },
  ];
  for (const tpl of smsTemplates) {
    await prisma.smsTemplate.upsert({ where: { key: tpl.key }, create: tpl, update: { title: tpl.title } });
  }

  // Site settings + social
  const settings: Array<[string, unknown, string]> = [
    ['siteTitle', 'الماس اخوان | برنج ایرانی', 'general'],
    ['storeName', 'الماس اخوان', 'general'],
    ['homeTitle', 'برنج ایرانی اصل، مستقیم از شمال', 'general'],
    ['shortDescription', 'فروشگاه برنج ایرانی در اراک — خرده و عمده', 'general'],
    ['email', 'info@almasakhavan.ir', 'general'],
    ['phone', '086-00000000', 'general'],
    ['address', 'اراک، خیابان امام خمینی، فروشگاه الماس اخوان', 'address-map'],
    ['province', 'مرکزی', 'address-map'],
    ['city', 'اراک', 'address-map'],
    ['postalCode', '3810000000', 'address-map'],
    ['workingHours', 'شنبه تا پنجشنبه ۹ تا ۲۱', 'address-map'],
    ['lat', 34.0954, 'address-map'],
    ['lng', 49.7013, 'address-map'],
    ['pos.invoicePrefix', 'F-', 'pos'],
    ['pos.invoiceFooter', 'از خرید شما سپاسگزاریم — الماس اخوان', 'pos'],
    ['pos.showPhoneOnInvoice', true, 'pos'],
    ['pos.showAddressOnInvoice', true, 'pos'],
    ['pos.chequeReminderDays', 3, 'pos'],
    ['pos.currency', 'IRT', 'pos'],
    ['display.productsPerPage', 12, 'display'],
    ['display.showRatings', true, 'display'],
  ];
  const minimalSettingKeys = new Set([
    'siteTitle', 'storeName', 'homeTitle', 'shortDescription',
    'pos.invoicePrefix', 'pos.invoiceFooter', 'pos.showPhoneOnInvoice',
    'pos.showAddressOnInvoice', 'pos.chequeReminderDays', 'pos.currency',
    'display.productsPerPage', 'display.showRatings',
  ]);
  for (const [key, value, group] of settings) {
    if (MINIMAL && !minimalSettingKeys.has(key)) continue;
    await prisma.siteSetting.upsert({
      where: { key }, create: { key, value: value as never, group }, update: { group },
    });
  }
  await prisma.smsSetting.upsert({
    where: { singletonKey: 'default' },
    create: MINIMAL
      ? {
          singletonKey: 'default',
          provider: process.env.FARAZSMS_API_KEY ? 'faraz' : 'console',
          lineNumber: process.env.FARAZSMS_LINE_NUMBER || null,
          otpPatternCode: process.env.FARAZSMS_OTP_PATTERN_CODE || null,
          baseUrl: 'https://api.iranpayamak.com', numberFormat: 'english',
        }
      : {
          singletonKey: 'default', provider: 'faraz', lineNumber: '90008361',
          otpPatternCode: 'ybLWi0mcW8', baseUrl: 'https://api.iranpayamak.com', numberFormat: 'english',
        },
    update: {}, // never overwrite admin-entered key/settings on reseed
  });
  for (const [platform, url] of (MINIMAL ? [] : [
    ['instagram', 'https://instagram.com/almasakhavan'],
    ['telegram', 'https://t.me/almasakhavan'],
    ['whatsapp', 'https://wa.me/989120000001'],
  ]) as ReadonlyArray<readonly [string, string]>) {
    await prisma.socialLink.upsert({
      where: { platform }, create: { platform, url }, update: { url },
    });
  }

  // FAQ, banners, home sections, page blocks
  const faqs = [
    { question: 'ارسال به چه شهرهایی انجام می‌شود؟', answer: 'به سراسر کشور با پست پیشتاز و تیپاکس ارسال می‌کنیم.' },
    { question: 'خرید عمده چطور انجام می‌شود؟', answer: 'از صفحه خرید عمده درخواست ثبت کنید؛ همکاران ما تماس می‌گیرند.' },
    { question: 'امکان مرجوعی وجود دارد؟', answer: 'در صورت باز نشدن بسته‌بندی، تا ۷ روز امکان مرجوعی وجود دارد.' },
  ];
  for (const [i, faq] of (MINIMAL ? [] : faqs).entries()) {
    const existing = await prisma.faq.findFirst({ where: { question: faq.question } });
    if (!existing) await prisma.faq.create({ data: { ...faq, sortOrder: i } });
  }
  const banners = [
    { title: 'برنج طارم اصل شمال', imageUrl: '/images/banners/hero.jpg', placement: 'home-hero', buttonText: 'مشاهده محصولات', buttonLink: '/products' },
    { title: 'خرید عمده برنج', imageUrl: '/images/banners/wholesale.jpg', placement: 'products-page-first-slot', buttonText: 'ثبت درخواست عمده', buttonLink: '/wholesale' },
    { title: 'ارسال رایگان سفارش‌های بالای ۲ میلیون تومان', imageUrl: '/images/banners/shipping.jpg', placement: 'products-page-bottom', buttonText: 'شروع خرید', buttonLink: '/products' },
  ];
  for (const [i, banner] of (MINIMAL ? [] : banners).entries()) {
    const existing = await prisma.banner.findFirst({ where: { title: banner.title } });
    if (!existing) await prisma.banner.create({ data: { ...banner, status: 'ACTIVE', sortOrder: i } });
  }
  for (const [i, section] of [
    { key: 'best-sellers', title: 'پرفروش‌ترین‌ها' },
    { key: 'categories', title: 'دسته‌بندی برنج' },
    { key: 'wholesale-banner', title: 'خرید عمده' },
  ].entries()) {
    await prisma.homeSection.upsert({
      where: { key: section.key }, create: { ...section, sortOrder: i }, update: { title: section.title, sortOrder: i },
    });
  }
  for (const block of (MINIMAL ? [] : [
    { page: 'home', sectionKey: 'hero', title: 'الماس اخوان', subtitle: 'برنج ایرانی اصل', body: 'مستقیم از شالیزارهای شمال تا سفره شما.' },
    { page: 'home', sectionKey: 'store-intro', title: 'درباره فروشگاه', body: 'الماس اخوان در اراک، عرضه‌کننده برنج ایرانی به صورت خرده و عمده است.' },
    { page: 'home', sectionKey: 'advantages', title: 'چرا الماس اخوان؟', body: 'کیفیت تضمینی، قیمت منصفانه، ارسال سریع.' },
    { page: 'about', sectionKey: 'main', title: 'درباره ما', body: 'داستان الماس اخوان از اراک آغاز شد…' },
  ])) {
    await prisma.pageContentBlock.upsert({
      where: { page_sectionKey: { page: block.page, sectionKey: block.sectionKey } },
      create: block, update: { title: block.title },
    });
  }

  if (!MINIMAL) {
  // Blog
  const blogCats = [
    { name: 'آموزش نگهداری برنج', slug: 'storage' }, { name: 'نکات خرید برنج', slug: 'buying-guide' },
    { name: 'اخبار و تازه‌ها', slug: 'news' }, { name: 'راهنمای پخت برنج', slug: 'cooking' },
    { name: 'سلامت و تغذیه', slug: 'health' },
  ];
  const blogCatRows = new Map<string, string>();
  for (const [i, def] of blogCats.entries()) {
    const row = await prisma.blogCategory.upsert({
      where: { slug: def.slug }, create: { ...def, sortOrder: i }, update: { name: def.name },
    });
    blogCatRows.set(def.slug, row.id);
  }
  for (const post of SEED_BLOG_POSTS) {
    const existing = await prisma.blogPost.findUnique({ where: { slug: post.slug } });
    if (!existing) {
      await prisma.blogPost.create({
        data: {
          title: post.title, slug: post.slug, categoryId: blogCatRows.get(post.category),
          bodyHtml: post.bodyHtml, excerpt: post.excerpt,
          authorName: 'تیم الماس اخوان', status: 'PUBLISHED', publishedAt: new Date(),
          readingMinutes: post.readingMinutes,
        },
      });
    } else if (existing.bodyHtml.includes('متن نمونه')) {
      // Repair legacy sample bodies on re-seed; never overwrite real edits.
      await prisma.blogPost.update({
        where: { slug: post.slug },
        data: { title: post.title, bodyHtml: post.bodyHtml, excerpt: post.excerpt, readingMinutes: post.readingMinutes },
      });
    }
  }

  // Sample coupon
  await prisma.coupon.upsert({
    where: { code: 'WELCOME10' },
    create: {
      title: '۱۰٪ تخفیف اولین خرید', code: 'WELCOME10', type: 'PERCENT', value: 10n,
      minOrderAmount: 500000n, maxDiscount: 300000n, oncePerCustomer: true, status: 'ACTIVE',
    },
    update: {},
  });

  // Parties (suppliers + sample customers)
  const parties = [
    { name: 'شالیکوبی شمال', type: 'SUPPLIER' as const, mobile: '09110000001', groupName: 'تأمین‌کننده' },
    { name: 'برنج گیلان', type: 'SUPPLIER' as const, mobile: '09110000002', groupName: 'تأمین‌کننده' },
    { name: 'تأمین طارم', type: 'SUPPLIER' as const, mobile: '09110000003', groupName: 'تأمین‌کننده' },
    { name: 'رستوران نمونه اراک', type: 'CUSTOMER' as const, mobile: '09120000010', groupName: 'رستوران' },
    { name: 'فروشگاه مواد غذایی نمونه', type: 'BOTH' as const, mobile: '09120000011', groupName: 'خرده‌فروشی' },
  ];
  for (const party of parties) {
    const existing = await prisma.party.findFirst({ where: { mobile: party.mobile } });
    if (!existing) await prisma.party.create({ data: party });
  }

  // Demo customer + party link
  const demoCustomer = await prisma.user.upsert({
    where: { mobile: '09120000020' },
    create: { mobile: '09120000020', fullName: 'مشتری نمونه', type: 'CUSTOMER', roleId: roleRows.get('CUSTOMER') },
    update: {},
  });
  await prisma.party.upsert({
    where: { userId: demoCustomer.id },
    create: { type: 'CUSTOMER', name: 'مشتری نمونه', mobile: '09120000020', userId: demoCustomer.id },
    update: {},
  });

  } // end demo content

  // Sequence counters start after demo numbers
  for (const [key, value] of [['order', 10000], ['ticket', 200], ['sales-invoice', 1000], ['purchase', 200], ['payment-doc', 300]] as const) {
    await prisma.sequenceCounter.upsert({ where: { key }, create: { key, value }, update: {} });
  }

  console.log(MINIMAL
    ? `Seed complete (minimal). Admin: ${process.env.SEED_ADMIN_EMAIL || 'admin@almasakhavan.ir'} — password from setup, plus SMS OTP.`
    : 'Seed complete. Admin login (dev): admin@almasakhavan.ir / SEED_ADMIN_PASSWORD (default Admin@12345) + SMS code (console adapter logs it).');
}

main()
  .catch((e: Error) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
