"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ChevronLeftIcon,
  InstagramIcon,
  LinkedInIcon,
  MailIcon,
  ShieldCheckIcon,
  TelegramIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { FOOTER_LINK_GROUPS, type FooterLinkGroup } from "@/data/home";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import { fireLive, liveSubmitNewsletter } from "@/lib/live-mutations";
import { useSiteContact } from "@/lib/site-contact";

export interface FooterProps {
  linkGroups?: FooterLinkGroup[];
  className?: string;
}

const SOCIAL_LINKS = [
  { label: "اینستاگرام", href: "https://instagram.com", icon: InstagramIcon },
  { label: "لینکدین", href: "https://linkedin.com", icon: LinkedInIcon },
  { label: "تلگرام", href: "https://t.me", icon: TelegramIcon },
  { label: "واتساپ", href: "https://wa.me", icon: WhatsAppIcon },
];

/**
 * Full-width dark forest-green footer with brand info, navigation columns, newsletter, and trust seals.
 */
export function Footer({
  linkGroups = FOOTER_LINK_GROUPS,
  className,
}: FooterProps) {
  const siteContact = useSiteContact();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    if (IS_LIVE_API) {
      fireLive("newsletter", liveSubmitNewsletter({ email: trimmed }));
    }
    setSubscribed(true);
    setEmail("");
  };

  return (
    <footer
      className={cn(
        "relative overflow-hidden bg-gradient-to-b from-[#234D1C] via-[#1D4016] to-[#173311] text-white",
        className,
      )}
    >
      {/* Subtle Decorative Paddy Silhouette Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20 bg-[radial-gradient(ellipse_at_bottom_right,rgba(215,240,186,0.22),transparent_55%),radial-gradient(ellipse_at_top_left,rgba(122,217,87,0.14),transparent_50%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-12 pb-8 sm:px-6 lg:px-10">
        {/* Top Columns */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-12 lg:gap-6">
          {/* Brand Column */}
          <div className="col-span-2 lg:col-span-3 flex flex-col items-start">
            <Link href="/" className="inline-flex items-center">
              <Image
                src="/logotype.png"
                alt="الماس اخوان"
                width={150}
                height={38}
                className="h-8 w-auto object-contain brightness-0 invert"
              />
            </Link>

            <p className="mt-4 text-sm font-bold text-white">
              برنج ایرانی، کیفیت ماندگار
            </p>
            <p className="mt-2 max-w-[260px] text-xs text-white/75 leading-relaxed">
              با ما، طعم اصیل برنج ایرانی را در سفره‌های خود تجربه کنید.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-white/75">
              {siteContact.address}
            </p>
            <a
              href={siteContact.phoneHref}
              dir="ltr"
              className="mt-1 text-xs font-bold tabular-nums text-white/90 transition-colors hover:text-brand-light"
            >
              {siteContact.phoneDisplay}
            </a>
          </div>

          {/* Link Groups */}
          {linkGroups.map((group) => (
            <div key={group.title} className="col-span-1 lg:col-span-2">
              <h3 className="text-sm font-bold text-white mb-4">
                {group.title}
              </h3>
              <ul className="flex flex-col gap-2.5">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-flex items-center gap-1 text-xs text-white/80 transition-colors hover:text-brand-light"
                    >
                      <span>{link.label}</span>
                      <ChevronLeftIcon className="h-3 w-3 opacity-65" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Socials & Newsletter Column */}
          <div className="col-span-2 lg:col-span-4 lg:ms-auto">
            <h3 className="text-sm font-bold text-white">همراه ما باشید</h3>

            <div className="mt-3 flex items-center gap-2.5">
              {SOCIAL_LINKS.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-brand-dark transition-colors hover:bg-brand-light"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>

            <p className="mt-4 max-w-[320px] text-xs text-white/80 leading-relaxed">
              با عضویت در خبرنامه، از تخفیف‌ها و جدیدترین محصولات باخبر شوید.
            </p>

            <form
              onSubmit={handleSubscribe}
              className="mt-3 flex w-full sm:max-w-[320px] flex-col items-stretch sm:items-start gap-2.5"
            >
              <div className="flex h-10 w-full items-center gap-2 rounded-full bg-white px-4 text-text-primary shadow-xs">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (subscribed) setSubscribed(false);
                  }}
                  placeholder="ایمیل خود را وارد کنید..."
                  aria-label="ایمیل برای عضویت در خبرنامه"
                  className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
                />
                <MailIcon className="h-4 w-4 text-text-muted shrink-0" />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full">
                <button
                  type="submit"
                  className="inline-flex h-10 sm:h-9 w-full sm:w-auto items-center justify-center rounded-full bg-brand-primary px-7 text-xs font-bold text-white transition-colors hover:bg-[#318e16] cursor-pointer"
                >
                  عضویت
                </button>
                {subscribed && (
                  <span className="text-xs text-brand-light text-center sm:text-start">
                    عضویت شما با موفقیت ثبت شد.
                  </span>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Bottom Legal & Trust Row */}
        <div className="mt-10 border-t border-white/15 pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-white/75">
              تمامی حقوق مادی و معنوی متعلق به الماس اخوان می‌باشد. © ۱۴۰۵
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-white/75">
              <Link href="/privacy" className="hover:text-brand-light transition-colors">
                حریم خصوصی
              </Link>
              <span aria-hidden="true" className="text-white/30">
                |
              </span>
              <Link href="/terms" className="hover:text-brand-light transition-colors">
                قوانین و مقررات
              </Link>
              <span aria-hidden="true" className="text-white/30">
                |
              </span>
              <Link href="/sitemap.xml" className="hover:text-brand-light transition-colors">
                نقشه سایت
              </Link>
            </div>
          </div>

          {/* Trust Seals */}
          <div className="mt-5 flex items-center justify-start sm:justify-end gap-2.5">
            <div
              title="نماد اعتماد الکترونیکی"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/95 text-brand-primary shadow-xs"
            >
              <ShieldCheckIcon className="h-6 w-6" />
            </div>
            <div
              title="نشان ملی ثبت"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/95 p-1.5 shadow-xs"
            >
              <Image
                src="/Logo.png"
                alt="نشان الماس اخوان"
                width={32}
                height={32}
                className="h-7 w-7 object-contain"
              />
            </div>
            <div
              title="پرداخت امن بانکی"
              className="flex h-11 px-3 items-center justify-center rounded-xl bg-white/95 text-[11px] font-bold text-brand-dark shadow-xs"
            >
              پرداخت امن
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
