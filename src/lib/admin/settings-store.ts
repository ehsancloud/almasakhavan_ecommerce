"use client";

import { useSyncExternalStore } from "react";
import { SITE_CONTACT } from "@/data/site";
import type { AdminStatusKey } from "@/lib/admin/status";
import type { AdminRole } from "@/lib/admin/types";

/**
 * SITE SETTINGS MOCK ADAPTER — single seam to replace with `/api/admin/settings/*`.
 * All 9 settings sections persist independently in `localStorage` for realistic testing.
 */

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface GeneralSettings {
  storeName: string;
  siteTitle: string;
  phone: string;
  email: string;
  address: string;
  homeTitle: string;
  shortDescription: string;
}

export interface HomeSectionToggle {
  id: "best-sellers" | "categories" | "wholesale-banner";
  label: string;
  description: string;
  visible: boolean;
}

export interface HomeSettings {
  heroTitle: string;
  heroCtaText: string;
  heroSubtitle: string;
  heroCtaHref: string;
  heroImage: string;
  sections: HomeSectionToggle[];
}

export interface PaymentShippingSettings {
  gateway: "zarinpal" | "idpay" | "mellat" | "saman";
  merchantId: string;
  onlinePaymentEnabled: boolean;
  defaultShippingMethod: string;
  baseShippingCost: number;
  freeShippingThreshold: number;
}

export interface SocialLinkItem {
  id: "instagram" | "telegram" | "whatsapp";
  code: "IG" | "TG" | "WA";
  label: string;
  url: string;
  status: Extract<AdminStatusKey, "active" | "inactive">;
}

export interface PanelAdminRecord {
  id: string;
  fullName: string;
  role: AdminRole;
  mobile: string;
  lastLogin: string;
  status: Extract<AdminStatusKey, "active" | "inactive">;
}

export interface SeoSettings {
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  ogImage: string;
  sitemapEnabled: boolean;
}

export interface AdminBannerItem {
  id: string;
  title: string;
  shortText: string;
  ctaText: string;
  ctaHref: string;
  placement: string;
  displayOrder: number;
  altText: string;
  status: Extract<AdminStatusKey, "active" | "draft">;
  image: string;
  publishStartAt: string;
  updatedAt: string;
}

export interface LocationSettings {
  lat: string;
  lng: string;
  province: string;
  city: string;
  fullAddress: string;
  email: string;
  phone: string;
  postalCode: string;
  supportHours: string;
}

export interface EditablePageSection {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  body: string;
  ctaText: string;
  ctaHref: string;
}

export interface EditablePageGroup {
  id: "home" | "about" | "contact";
  label: string;
  sections: EditablePageSection[];
}

/* ------------------------------------------------------------------ */
/* Defaults                                                            */
/* ------------------------------------------------------------------ */

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  storeName: "الماس اخوان",
  siteTitle: "الماس اخوان | طعم اصیل برنج ایرانی",
  phone: SITE_CONTACT.phoneDisplay,
  email: SITE_CONTACT.email,
  address: SITE_CONTACT.address,
  homeTitle: "فروشگاه تخصصی برنج ایرانی الماس اخوان",
  shortDescription:
    "عرضه‌ی مستقیم برنج اصیل و باکیفیت شمال ایران، زعفران قائنات و چای لاهیجان با ضمانت اصالت و ارسال به سراسر کشور.",
};

export const DEFAULT_HOME_SETTINGS: HomeSettings = {
  heroTitle: "طعم اصیل برنج ایرانی از شالیزار تا سفره شما",
  heroCtaText: "مشاهده محصولات",
  heroSubtitle:
    "برنج کشت اول طارم، هاشمی و صدری با تضمین عطر و کیفیت واقعی.",
  heroCtaHref: "/products",
  heroImage: "/77.jpeg",
  sections: [
    {
      id: "best-sellers",
      label: "محصولات پرفروش",
      description: "نمایش ۴ محصول پرفروش فروشگاه در ردیف نخست",
      visible: true,
    },
    {
      id: "categories",
      label: "دسته‌بندی محصولات",
      description: "کارت‌های دسترسی سریع به انواع برنج، زعفران و چای",
      visible: true,
    },
    {
      id: "wholesale-banner",
      label: "بنر فروش عمده",
      description: "بخش دعوت به همکاری ویژه رستوران‌ها و فروشگاه‌ها",
      visible: true,
    },
  ],
};

export const DEFAULT_PAYMENT_SHIPPING: PaymentShippingSettings = {
  gateway: "zarinpal",
  merchantId: "00000000-0000-0000-0000-000000000000",
  onlinePaymentEnabled: true,
  defaultShippingMethod: "پست پیشتاز",
  baseShippingCost: 65000,
  freeShippingThreshold: 1200000,
};

export const DEFAULT_SOCIAL_LINKS: SocialLinkItem[] = [
  {
    id: "instagram",
    code: "IG",
    label: "اینستاگرام",
    url: "https://instagram.com/almasakhavan",
    status: "active",
  },
  {
    id: "telegram",
    code: "TG",
    label: "تلگرام",
    url: "https://t.me/almasakhavan",
    status: "active",
  },
  {
    id: "whatsapp",
    code: "WA",
    label: "واتساپ",
    url: "https://wa.me/989123456789",
    status: "inactive",
  },
];

export const DEFAULT_PANEL_ADMINS: PanelAdminRecord[] = [
  {
    id: "adm-1",
    fullName: "مدیر ارشد",
    role: "super_admin",
    mobile: "09120001122",
    lastLogin: "۱۴۰۴/۰۹/۲۵ · ۱۱:۲۰",
    status: "active",
  },
  {
    id: "adm-2",
    fullName: "مدیر محتوا",
    role: "writer",
    mobile: "09123334455",
    lastLogin: "۱۴۰۴/۰۹/۲۵ · ۰۹:۴۵",
    status: "active",
  },
  {
    id: "adm-3",
    fullName: "پشتیبان فروشگاه",
    role: "support",
    mobile: "09126667788",
    lastLogin: "۱۴۰۴/۰۹/۲۴ · ۱۸:۱۰",
    status: "active",
  },
];

export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  metaTitle: "فروشگاه برنج الماس اخوان | خرید برنج اصیل ایرانی",
  metaDescription:
    "خرید آنلاین برنج طارم هاشمی، صدری، فجر و دودی مستقیم از شمال کشور با ضمانت اصالت، ارسال سریع و قیمت مناسب.",
  keywords: "برنج ایرانی, برنج طارم هاشمی, برنج صدری, خرید برنج شمال, الماس اخوان",
  ogImage: "/77.jpeg",
  sitemapEnabled: true,
};

export const BANNER_PLACEMENT_OPTIONS = [
  "صفحه اصلی · جایگاه اول",
  "صفحه محصولات · جایگاه اول",
  "صفحه اصلی · میانه صفحه",
  "صفحه تماس با ما · بالای صفحه",
] as const;

export const DEFAULT_BANNERS: AdminBannerItem[] = [
  {
    id: "bnr-1",
    title: "بنر اصلی صفحه محصولات",
    shortText: "تخفیف ویژه فصل برداشت برای خرید آنلاین برنج کشت اول شمال.",
    ctaText: "مشاهده تخفیف‌ها",
    ctaHref: "/products?discount=true",
    placement: "صفحه محصولات · جایگاه اول",
    displayOrder: 1,
    altText: "بنر اصلی صفحه محصولات فروشگاه الماس اخوان",
    status: "active",
    image: "/11.jpeg",
    publishStartAt: "۱۴۰۴/۰۹/۰۱ · ۰۸:۰۰",
    updatedAt: "2025-12-16T10:30:00+03:30",
  },
  {
    id: "bnr-2",
    title: "فروش عمده برنج",
    shortText: "تأمین مستقیم ویژه رستوران‌ها، فروشگاه‌ها و سازمان‌ها با شرایط همکاری.",
    ctaText: "درخواست همکاری",
    ctaHref: "/contact?subject=wholesale",
    placement: "صفحه اصلی · میانه صفحه",
    displayOrder: 2,
    altText: "بنر فروش عمده برنج ایرانی",
    status: "active",
    image: "/12.png",
    publishStartAt: "۱۴۰۴/۰۸/۲۰ · ۰۹:۰۰",
    updatedAt: "2025-12-14T14:20:00+03:30",
  },
  {
    id: "bnr-3",
    title: "پشتیبانی و تماس با ما",
    shortText: "همه روزه از ساعت ۹ صبح تا ۹ شب آماده پاسخگویی به مشتریان عزیز هستیم.",
    ctaText: "تماس با پشتیبانی",
    ctaHref: "/contact",
    placement: "صفحه تماس با ما · بالای صفحه",
    displayOrder: 3,
    altText: "بنر پشتیبانی و تماس با الماس اخوان",
    status: "active",
    image: "/تماس باما.jpeg",
    publishStartAt: "۱۴۰۴/۰۷/۱۵ · ۰۹:۰۰",
    updatedAt: "2025-12-10T11:00:00+03:30",
  },
  {
    id: "bnr-4",
    title: "جشنواره شب یلدا",
    shortText: "ارسال رایگان و هدیه‌ی ویژه برای سفارش‌های بالای یک میلیون تومان.",
    ctaText: "خرید از جشنواره",
    ctaHref: "/products",
    placement: "صفحه اصلی · جایگاه اول",
    displayOrder: 4,
    altText: "بنر جشنواره شب یلدا",
    status: "draft",
    image: "/77.jpeg",
    publishStartAt: "۱۴۰۴/۰۹/۲۸ · ۰۰:۰۰",
    updatedAt: "2025-12-15T16:40:00+03:30",
  },
];

export const DEFAULT_LOCATION_SETTINGS: LocationSettings = {
  lat: String(SITE_CONTACT.mapLat),
  lng: String(SITE_CONTACT.mapLng),
  province: "مرکزی",
  city: SITE_CONTACT.cityLabel,
  fullAddress: SITE_CONTACT.address,
  email: SITE_CONTACT.email,
  phone: SITE_CONTACT.phoneDisplay,
  postalCode: "3813654321",
  supportHours: SITE_CONTACT.phoneHours,
};

export const DEFAULT_EDITABLE_PAGES: EditablePageGroup[] = [
  {
    id: "home",
    label: "صفحه اصلی",
    sections: [
      {
        id: "hero",
        label: "بنر اصلی",
        title: "طعم اصیل برنج ایرانی",
        subtitle: "مستقیم از شالیزارهای شمال کشور به سفره‌ی شما",
        body: "کیفیت تضمینی، عطر ماندگار و بسته‌بندی بهداشتی در اوزان مختلف.",
        ctaText: "مشاهده محصولات",
        ctaHref: "/products",
      },
      {
        id: "intro",
        label: "معرفی فروشگاه",
        title: "درباره فروشگاه الماس اخوان",
        subtitle: "تضمین اصالت در هر دانه برنج",
        body: "مجموعه‌ی الماس اخوان با سال‌ها تجربه در تأمین و عرضه‌ی مستقیم برنج مرغوب ایرانی، همواره تلاش کرده است محصولاتی یکدست، خوش‌عطر و تازه‌برداشت را بدون واسطه در اختیار خانواده‌های ایرانی و همکاران صنفی قرار دهد.",
        ctaText: "بیشتر درباره ما",
        ctaHref: "/about",
      },
      {
        id: "benefits",
        label: "مزیت‌های خرید",
        title: "چرا الماس اخوان؟",
        subtitle: "ضمانت کیفیت، ارسال سریع و پشتیبانی واقعی",
        body: "تمامی محصولات پیش از بسته‌بندی کنترل کیفی شده و در کوتاه‌ترین زمان ممکن به سراسر کشور ارسال می‌شوند.",
        ctaText: "شرایط ارسال",
        ctaHref: "/track",
      },
      {
        id: "faq",
        label: "سوالات متداول",
        title: "پاسخ به پرسش‌های پرتکرار",
        subtitle: "نکات مهم خرید، ارسال و نگهداری برنج",
        body: "اگر پرسشی در مورد سفارش یا انتخاب برنج مناسب دارید، پاسخ‌های آماده را مرور کنید یا با پشتیبانی تماس بگیرید.",
        ctaText: "تماس با ما",
        ctaHref: "/contact",
      },
      {
        id: "footer-note",
        label: "متن پایین صفحه",
        title: "همراه همیشگی سفره‌ی ایرانی",
        subtitle: "الماس اخوان، انتخاب مطمئن خانواده‌ها",
        body: "کلیه‌ی حقوق این وب‌سایت متعلق به فروشگاه برنج الماس اخوان است.",
        ctaText: "بازدید از وبلاگ",
        ctaHref: "/blog",
      },
    ],
  },
  {
    id: "about",
    label: "درباره ما",
    sections: [
      {
        id: "story",
        label: "معرفی فروشگاه",
        title: "داستان الماس اخوان",
        subtitle: "از مزرعه تا بسته‌بندی نهایی",
        body: "همکاری مستقیم با کشاورزان منتخب مازندران و گیلان، اساس کیفیت محصولات ما را تشکیل می‌دهد.",
        ctaText: "مشاهده محصولات",
        ctaHref: "/products",
      },
    ],
  },
  {
    id: "contact",
    label: "تماس با ما",
    sections: [
      {
        id: "support",
        label: "اطلاعات تماس و پشتیبانی",
        title: "در تماس باشید",
        subtitle: "پاسخگویی همه‌روزه از ۹ صبح تا ۹ شب",
        body: "برای پیگیری سفارش‌ها، خرید عمده و مشاوره‌ی انتخاب برنج از طریق تلفن یا فرم تماس با ما در ارتباط باشید.",
        ctaText: "پیگیری سفارش",
        ctaHref: "/track",
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Generic reactive localStorage hook                                  */
/* ------------------------------------------------------------------ */

const SETTINGS_EVENT = "almasakhavan:admin-settings";

function readSetting<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeSetting<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors.
  }
  window.dispatchEvent(new Event(`${SETTINGS_EVENT}:${key}`));
}

export function usePersistedSetting<T>(storageKey: string, fallback: T) {
  const serializedFallback = JSON.stringify(fallback);

  const subscribe = (listener: () => void) => {
    if (typeof window === "undefined") return () => {};
    const evt = `${SETTINGS_EVENT}:${storageKey}`;
    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) listener();
    };
    window.addEventListener(evt, listener);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(evt, listener);
      window.removeEventListener("storage", handleStorage);
    };
  };

  const getSnapshot = () => {
    if (typeof window === "undefined") return serializedFallback;
    try {
      return window.localStorage.getItem(storageKey) ?? serializedFallback;
    } catch {
      return serializedFallback;
    }
  };

  const raw = useSyncExternalStore(subscribe, getSnapshot, () => serializedFallback);
  let value: T = fallback;
  try {
    value = JSON.parse(raw) as T;
  } catch {
    value = fallback;
  }

  return {
    value,
    save: (next: T) => writeSetting(storageKey, next),
    readFresh: () => readSetting(storageKey, fallback),
  };
}

export const SETTINGS_STORAGE_KEYS = {
  general: "almasakhavan_settings_general_v1",
  home: "almasakhavan_settings_home_v1",
  paymentShipping: "almasakhavan_settings_payment_shipping_v1",
  social: "almasakhavan_settings_social_v1",
  admins: "almasakhavan_settings_admins_v1",
  seo: "almasakhavan_settings_seo_v1",
  banners: "almasakhavan_settings_banners_v1",
  location: "almasakhavan_settings_location_v1",
  pages: "almasakhavan_settings_pages_v1",
} as const;
