/**
 * About page content — the single place to edit the brand story.
 *
 * PLACEHOLDER COPY: every block marked `// PLACEHOLDER` is sample text written to fit a
 * premium Iranian specialty-food brand (rice, saffron, tea). Replace the strings with the
 * real story — no component changes are needed. Images must live in /public; swap the
 * paths for real photography when it is available.
 */

export type AboutValueIcon = "sprout" | "shield" | "handshake" | "award";
export type AboutTrustIcon = "shield" | "truck" | "support" | "check";

export interface AboutCta {
  label: string;
  href: string;
}

export interface AboutHighlight {
  title: string;
  description: string;
}

export interface AboutMilestone {
  year: string;
  title: string;
  description: string;
}

export interface AboutValue {
  id: string;
  icon: AboutValueIcon;
  title: string;
  description: string;
}

export interface AboutProcessStep {
  step: string;
  title: string;
  description: string;
}

export interface AboutStat {
  value: string;
  label: string;
}

export interface AboutTeamMember {
  id: string;
  /** Empty string = no real name yet; UI displays the role only. */
  name: string;
  role: string;
  bio: string;
  /** Persian initials shown in the avatar placeholder. */
  initials: string;
  /** Optional real portrait path (e.g. "/team/founder.jpg"); leave null to keep the initials avatar. */
  image: string | null;
}

export interface AboutTestimonial {
  id: string;
  quote: string;
  name: string;
  role: string;
}

export interface AboutTrustItem {
  id: string;
  icon: AboutTrustIcon;
  title: string;
  description: string;
}

export interface AboutPageData {
  organization: {
    foundingDate: string;
    slogan: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    description: string;
    image: string;
    imageAlt: string;
    primaryCta: AboutCta;
    secondaryCta: AboutCta;
    highlights: AboutHighlight[];
  };
  story: {
    eyebrow: string;
    title: string;
    paragraphs: string[];
    quote: { text: string; attribution: string };
    image: string;
    imageAlt: string;
  };
  milestones: {
    eyebrow: string;
    title: string;
    description: string;
    items: AboutMilestone[];
  };
  mission: {
    eyebrow: string;
    title: string;
    statement: string;
    description: string;
  };
  values: {
    eyebrow: string;
    title: string;
    description: string;
    items: AboutValue[];
  };
  process: {
    eyebrow: string;
    title: string;
    description: string;
    image: string;
    imageAlt: string;
    steps: AboutProcessStep[];
  };
  stats: {
    eyebrow: string;
    title: string;
    items: AboutStat[];
  };
  team: {
    eyebrow: string;
    title: string;
    description: string;
    founder: AboutTeamMember;
    members: AboutTeamMember[];
  };
  testimonials: {
    eyebrow: string;
    title: string;
    description: string;
    items: AboutTestimonial[];
  };
  trust: {
    title: string;
    items: AboutTrustItem[];
  };
  cta: {
    title: string;
    description: string;
    primaryCta: AboutCta;
    secondaryCta: AboutCta;
  };
}

export const ABOUT_PAGE: AboutPageData = {
  organization: {
    foundingDate: "2010", // PLACEHOLDER — real founding year (Gregorian)
    slogan: "از شالیزار تا سفره، بدون واسطه", // PLACEHOLDER
  },

  hero: {
    eyebrow: "داستان الماس اخوان", // PLACEHOLDER
    title: "از یک شالیزار کوچک تا سفره‌های سراسر ایران", // PLACEHOLDER
    subtitle: "انتخابی مطمئن برای سفره‌های ایرانی",
    description:
      "ما باور داریم طعم اصیل، نتیجه‌ی احترام به زمین، کشاورز و زمان است. الماس اخوان با انتخاب مستقیم برنج، زعفران و چای از تولیدکنندگان منتخب، آنچه را که خودمان سر سفره می‌پسندیم به دست شما می‌رساند.", // PLACEHOLDER
    image: "/77.jpeg",
    imageAlt: "شالیزار سرسبز شمال ایران در سپیده‌دم — الماس اخوان",
    primaryCta: { label: "مشاهده محصولات", href: "/products" },
    secondaryCta: { label: "گفت‌وگو با ما", href: "/contact" },
    highlights: [
      { title: "تامین مستقیم", description: "بدون واسطه، از شالیزار و کارگاه تولید" }, // PLACEHOLDER
      { title: "کنترل کیفیت چندمرحله‌ای", description: "سورتینگ دقیق و آزمایش خلوص" }, // PLACEHOLDER
      { title: "ارسال به سراسر کشور", description: "بسته‌بندی ایمن و تحویل سریع" }, // PLACEHOLDER
    ],
  },

  story: {
    eyebrow: "چگونه شروع شد", // PLACEHOLDER
    title: "قصه‌ای که با یک کیسه برنج آغاز شد", // PLACEHOLDER
    paragraphs: [
      "سال‌ها پیش، در یک سفر خانوادگی به مازندران، با کشاورزی آشنا شدیم که برنجش را فقط به همسایه‌ها می‌فروخت. آن عطر و طعم، معیار ما شد برای هر دانه‌ای که امروز انتخاب می‌کنیم؛ معیاری که هیچ آزمایشگاهی نمی‌تواند جای آن را بگیرد.", // PLACEHOLDER
      "الماس اخوان از همان روز با یک هدف ساده شکل گرفت: حذف واسطه‌ها و رساندن محصول خالص و تازه به دست خانواده‌ها. امروز همان رابطه‌ی مستقیم با کشاورزان و کارگاه‌های بوجاری، هسته‌ی کار ما را می‌سازد.", // PLACEHOLDER
      "در طول این مسیر، سبد محصولات ما از برنج فراتر رفت؛ زعفران دست‌چین خراسان و چای بهاره‌ی شمال به آن اضافه شد تا سفره‌ی ایرانی، طعم‌های اصیلش را از یک جای مطمئن بگیرد.", // PLACEHOLDER
    ],
    quote: {
      text: "ما محصولی را نمی‌فروشیم که خودمان با خیال راحت سر سفره نمی‌بریم.", // PLACEHOLDER
      attribution: "بنیان‌گذار الماس اخوان", // PLACEHOLDER
    },
    image: "/درباره ما.png",
    imageAlt: "برنج اصیل ایرانی و محصولات الماس اخوان",
  },

  milestones: {
    eyebrow: "مسیر ما",
    title: "نقطه‌های مهم در طول راه", // PLACEHOLDER
    description:
      "از اولین همکاری با کشاورزان تا رسیدن به ارسال روزانه به سراسر کشور، هر مرحله را با دقت و صبر طی کرده‌ایم.", // PLACEHOLDER
    items: [
      {
        year: "۱۳۸۸", // PLACEHOLDER
        title: "آغاز با یک همکاری کوچک", // PLACEHOLDER
        description: "اولین قرارداد مستقیم با چند کشاورز منتخب در مازندران و آغاز توزیع محلی.", // PLACEHOLDER
      },
      {
        year: "۱۳۹۲", // PLACEHOLDER
        title: "راه‌اندازی خط بوجاری و سورتینگ", // PLACEHOLDER
        description: "تجهیز کارگاه به دستگاه‌های سورتینگ دقیق برای جداسازی کامل ناخالصی و دانه‌های شکسته.", // PLACEHOLDER
      },
      {
        year: "۱۳۹۶", // PLACEHOLDER
        title: "افزودن زعفران و چای به سبد", // PLACEHOLDER
        description: "همکاری با زعفران‌کاران خراسان و باغ‌های چای شمال برای تکمیل طعم‌های اصیل ایرانی.", // PLACEHOLDER
      },
      {
        year: "۱۴۰۰", // PLACEHOLDER
        title: "ارسال سراسری و فروش عمده", // PLACEHOLDER
        description: "راه‌اندازی ارسال به تمام استان‌ها و همکاری بلندمدت با رستوران‌ها و فروشگاه‌ها.", // PLACEHOLDER
      },
      {
        year: "امروز", // PLACEHOLDER
        title: "فروشگاه آنلاین الماس اخوان", // PLACEHOLDER
        description: "دسترسی آسان به همان کیفیت، با ضمانت اصالت و پشتیبانی انسانی در تمام مراحل خرید.", // PLACEHOLDER
      },
    ],
  },

  mission: {
    eyebrow: "مأموریت ما",
    title: "طعم اصیل، بدون واسطه، برای همه", // PLACEHOLDER
    statement:
      "مأموریت ما این است که محصولات اصیل ایرانی را با کیفیت قابل اعتماد و قیمت منصفانه به سفره‌ی هر خانواده برسانیم.", // PLACEHOLDER
    description:
      "این یعنی انتخاب مستقیم از منبع، کنترل کیفیت در هر مرحله و شفافیت کامل درباره‌ی آنچه می‌فروشیم؛ از وزن و درجه‌ی محصول تا منشأ و زمان برداشت.", // PLACEHOLDER
  },

  values: {
    eyebrow: "ارزش‌های ما",
    title: "چرا الماس اخوان؟", // PLACEHOLDER
    description: "چهار اصل ساده که تصمیم‌های روزمره‌ی ما را شکل می‌دهند.", // PLACEHOLDER
    items: [
      {
        id: "natural",
        icon: "sprout",
        title: "محصولات طبیعی", // PLACEHOLDER
        description: "تامین مستقیم از کشاورزان منتخب، بدون مواد نگهدارنده و بدون اختلاط.", // PLACEHOLDER
      },
      {
        id: "quality",
        icon: "shield",
        title: "کیفیت تضمینی", // PLACEHOLDER
        description: "کنترل کیفیت چندمرحله‌ای، سورتینگ دقیق و تضمین خلوص محصول.", // PLACEHOLDER
      },
      {
        id: "trust",
        icon: "handshake",
        title: "اعتماد مشتریان", // PLACEHOLDER
        description: "همراهی صادقانه با خانواده‌ها، رستوران‌ها و فروشگاه‌ها در سراسر کشور.", // PLACEHOLDER
      },
      {
        id: "craft",
        icon: "award",
        title: "وسواس در جزئیات", // PLACEHOLDER
        description: "از انتخاب شالی تا بسته‌بندی نهایی، هر مرحله با وسواس و نظارت انسانی انجام می‌شود.", // PLACEHOLDER
      },
    ],
  },

  process: {
    eyebrow: "کیفیت و تامین",
    title: "از شالیزار تا سفره شما", // PLACEHOLDER
    description:
      "هر محصول پیش از رسیدن به دست شما از چهار مرحله‌ی مشخص عبور می‌کند؛ مرحله‌هایی که نتیجه‌شان همان عطر و طعمی است که انتظار دارید.", // PLACEHOLDER
    image: "/صفحه محصول تکیپ (1).jpeg",
    imageAlt: "کنترل کیفیت و سورتینگ محصولات الماس اخوان",
    steps: [
      {
        step: "۰۱",
        title: "انتخاب شالیزارهای ممتاز شمال", // PLACEHOLDER
        description:
          "همکاری مستقیم با کشاورزان منتخب مازندران و گیلان برای انتخاب مرغوب‌ترین شالی‌های کشت اول و دوم.",
      },
      {
        step: "۰۲",
        title: "خشک‌کردن اصولی و کنترل رطوبت", // PLACEHOLDER
        description:
          "خشک‌سازی استاندارد دانه‌ها در کارخانه شالی‌کوبی مدرن به منظور حفظ عطر طبیعی و جلوگیری از شکستگی.",
      },
      {
        step: "۰۳",
        title: "بوجاری و سورتینگ لیزری", // PLACEHOLDER
        description:
          "جداسازی کامل دانه‌های شکسته، گچی و ناخالصی‌ها با دستگاه‌های سورتینگ دقیق تک‌دانه.",
      },
      {
        step: "۰۴",
        title: "بسته‌بندی بهداشتی و ارسال مستقیم", // PLACEHOLDER
        description:
          "بسته‌بندی در اوزان مختلف و ارسال مستقیم از انبار الماس اخوان به دست مصرف‌کننده بدون واسطه.",
      },
    ],
  },

  stats: {
    eyebrow: "الماس اخوان در یک نگاه",
    title: "اعدادی که پشتشان تجربه است", // PLACEHOLDER
    items: [
      { value: "+۱۵", label: "سال تجربه تامین برنج اصیل" },
      { value: "+۱۲,۰۰۰", label: "خانواده و مشتری وفادار" },
      { value: "۱۰۰٪", label: "تضمین خلوص و بدون اختلاط" },
      { value: "۴۸ ساعته", label: "ارسال سریع به سراسر کشور" },
    ],
  },



  team: {
    eyebrow: "آدم‌های پشت برند",
    title: "تیمی که کیفیت را انتخاب می‌کند", // PLACEHOLDER
    description:
      "ما گروهی کوچک از آدم‌هایی هستیم که پیش از فروش، خودمان مصرف‌کننده‌ی محصولاتمان هستیم.", // PLACEHOLDER
    founder: {
      id: "founder",
      name: "", // PLACEHOLDER — empty until a real name is supplied; UI shows role only, never a fake name
      role: "بنیان‌گذار و مدیرعامل", // PLACEHOLDER
      bio: "با بیش از دو دهه تجربه در تامین محصولات کشاورزی، مسئول انتخاب منبع و کنترل کیفیت نهایی محصولات است.", // PLACEHOLDER
      initials: "ب.ا", // PLACEHOLDER
      image: null,
    },
    members: [
      {
        id: "quality",
        name: "", // PLACEHOLDER — role-only display
        role: "مسئول کنترل کیفیت", // PLACEHOLDER
        bio: "نظارت بر سورتینگ، نمونه‌برداری و آزمایش هر بچ پیش از بسته‌بندی.", // PLACEHOLDER
        initials: "م.ک", // PLACEHOLDER
        image: null,
      },
      {
        id: "sourcing",
        name: "", // PLACEHOLDER — role-only display
        role: "مسئول تامین و کشاورزان", // PLACEHOLDER
        bio: "هماهنگی مستقیم با کشاورزان و کارگاه‌های بوجاری در مازندران، گیلان و خراسان.", // PLACEHOLDER
        initials: "م.ت", // PLACEHOLDER
        image: null,
      },
      {
        id: "support",
        name: "", // PLACEHOLDER — role-only display
        role: "مسئول تجربه مشتری", // PLACEHOLDER
        bio: "پاسخ‌گویی به سوالات خرید، پیگیری سفارش‌ها و رسیدگی به درخواست‌های مشتریان.", // PLACEHOLDER
        initials: "م.پ", // PLACEHOLDER
        image: null,
      },
    ],
  },

  testimonials: {
    eyebrow: "اعتماد مشتریان",
    title: "آنچه مشتریان ما می‌گویند", // PLACEHOLDER
    description: "بخشی از بازخوردهای مشتریان درباره‌ی کیفیت و خدمات ما.", // PLACEHOLDER
    items: [
      {
        id: "t1",
        quote: "برنجش همان عطری را دارد که از کودکی یادم مانده؛ برای غذای مجلسی همیشه از الماس اخوان می‌گیرم.", // PLACEHOLDER
        name: "", // PLACEHOLDER — role-only display
        role: "مشتری خانگی — تهران", // PLACEHOLDER
      },
      {
        id: "t2",
        quote: "برای رستوران‌مان ماهانه سفارش می‌دهیم؛ کیفیت یکدست است و ارسال هیچ‌وقت عقب نمی‌افتد.", // PLACEHOLDER
        name: "", // PLACEHOLDER — role-only display
        role: "مدیر رستوران — اصفهان", // PLACEHOLDER
      },
      {
        id: "t3",
        quote: "زعفرانش رنگ و عطر واقعی دارد. مشاوره‌ی قبل از خرید هم کمک کرد دقیقاً همان چیزی را بگیرم که می‌خواستم.", // PLACEHOLDER
        name: "", // PLACEHOLDER — role-only display
        role: "مشتری خانگی — شیراز", // PLACEHOLDER
      },
    ],
  },

  trust: {
    title: "خرید مطمئن، بدون ریسک", // PLACEHOLDER
    items: [
      {
        id: "authentic",
        icon: "shield",
        title: "ضمانت اصالت", // PLACEHOLDER
        description: "اگر محصول با توضیحات مطابقت نداشت، بازگشت وجه انجام می‌شود.", // PLACEHOLDER
      },
      {
        id: "lab",
        icon: "check",
        title: "کنترل کیفیت", // PLACEHOLDER
        description: "نمونه‌برداری و بررسی هر بچ پیش از بسته‌بندی.", // PLACEHOLDER
      },
      {
        id: "shipping",
        icon: "truck",
        title: "ارسال سریع", // PLACEHOLDER
        description: "بسته‌بندی ایمن و ارسال به سراسر کشور.", // PLACEHOLDER
      },
      {
        id: "support",
        icon: "support",
        title: "پشتیبانی انسانی", // PLACEHOLDER
        description: "پاسخ‌گویی تلفنی و آنلاین در تمام روزهای هفته.", // PLACEHOLDER
      },
    ],
  },

  cta: {
    title: "بیایید طعم اصیل را با هم تجربه کنیم", // PLACEHOLDER
    description:
      "محصولات تازه‌برداشت را ببینید یا برای خرید عمده و همکاری با ما گفت‌وگو کنید.", // PLACEHOLDER
    primaryCta: { label: "مشاهده محصولات", href: "/products" },
    secondaryCta: { label: "تماس با ما", href: "/contact" },
  },
};
