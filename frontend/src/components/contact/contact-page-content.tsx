"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ContactMap } from "@/components/contact/contact-map";
import {
  CheckIcon,
  ChevronLeftIcon,
  HeadsetIcon,
  LeafIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  SendIcon,
  TagIcon,
  UserIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { useCart } from "@/context/cart-context";
import { CONTACT_FAQS, SITE_CONTACT } from "@/data/site";
import { useSiteContact } from "@/lib/site-contact";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import { fireLive, liveSubmitContact } from "@/lib/live-mutations";

/**
 * Contact page content with banner, info cards, interactive map, message form, FAQs, and support CTA.
 */
export function ContactPageContent() {
  const searchParams = useSearchParams();
  const subjectParam = searchParams.get("subject");

  return (
    <ContactPageInner
      key={subjectParam ?? "default"}
      initialSubject={
        subjectParam === "wholesale" ? "درخواست همکاری و فروش عمده برنج" : ""
      }
    />
  );
}

function ContactPageInner({ initialSubject }: { initialSubject: string }) {
  const siteContact = useSiteContact();
  const { totalCount } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !message.trim()) return;
    if (IS_LIVE_API) {
      fireLive(
        "contact submit",
        liveSubmitContact({
          name: name.trim(),
          phone: phone.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      );
    }
    setSubmitted(true);
    setName("");
    setPhone("");
    setSubject("");
    setMessage("");
  };

  return (
    <>
      <Header activePath="/contact" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-7 sm:gap-9 px-4 pt-[92px] pb-14 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10">
        {/* Top Hero Banner */}
        <section aria-label="بنر تماس با ما">
          <h1 className="sr-only">
            تماس با ما — همیشه در کنار شما هستیم | الماس اخوان
          </h1>
          <div className="relative aspect-[1846/512] w-full overflow-hidden rounded-[18px] sm:rounded-[26px] lg:rounded-[30px] bg-[#EEF4E5] shadow-card">
            <Image
              src="/تماس باما.jpeg"
              alt="تماس با ما - همیشه در کنار شما هستیم"
              fill
              sizes="(max-width: 1280px) 100vw, 1200px"
              preload
              className="object-cover"
            />
          </div>
        </section>

        {/* 3 Contact Info Cards */}
        <section
          aria-label="راه‌های ارتباطی"
          className={cn(
            "grid grid-cols-1 gap-4",
            siteContact.phoneIsPlaceholder ? "md:grid-cols-2" : "md:grid-cols-3",
          )}
        >
          {/* Phone — hidden entirely while settings hold a placeholder */}
          {!siteContact.phoneIsPlaceholder && (
          <a
            href={siteContact.phoneHref}
            className="flex items-center gap-3.5 rounded-[22px] border border-border-subtle bg-white p-4 sm:p-5 shadow-card transition-shadow hover:shadow-card-hover"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
              <PhoneIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-brand-dark">
                پشتیبانی تلفنی
              </h2>
              <p
                dir="ltr"
                className="mt-0.5 text-sm font-bold text-text-primary text-end tabular-nums"
              >
                {siteContact.phoneDisplay}
              </p>
              <p className="mt-0.5 text-[11px] text-text-muted">
                {siteContact.phoneHours}
              </p>
            </div>
          </a>
          )}

          {/* Email */}
          <a
            href={`mailto:${siteContact.email}`}
            className="flex items-center gap-3.5 rounded-[22px] border border-border-subtle bg-white p-4 sm:p-5 shadow-card transition-shadow hover:shadow-card-hover"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
              <MailIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-brand-dark">
                پست الکترونیک
              </h2>
              <p className="mt-0.5 truncate text-sm font-bold text-text-primary">
                {siteContact.email}
              </p>
              <p className="mt-0.5 text-[11px] text-text-muted">
                {SITE_CONTACT.emailNote}
              </p>
            </div>
          </a>

          {/* Address */}
          <div className="flex items-center gap-3.5 rounded-[22px] border border-border-subtle bg-white p-4 sm:p-5 shadow-card">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
              <MapPinIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-brand-dark">
                آدرس دفتر مرکزی
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm font-bold text-text-primary leading-snug">
                {siteContact.address}
              </p>
              <p className="mt-0.5 text-[11px] text-text-muted">
                {SITE_CONTACT.addressNote}
              </p>
            </div>
          </div>
        </section>

        {/* Map + Message Form */}
        <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Map (Right on desktop, below form on mobile) */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            <ContactMap
              lat={siteContact.mapLat}
              lng={siteContact.mapLng}
              cityLabel={siteContact.cityLabel}
              address={siteContact.address}
            />
          </div>

          {/* Contact Form (Left on desktop, top on mobile) */}
          <div className="order-1 relative overflow-hidden rounded-[26px] border border-border-subtle bg-white p-5 sm:p-7 shadow-card lg:order-2 lg:col-span-6">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 -end-2 flex h-12 w-12 items-center justify-center rounded-full bg-surface-light text-brand-primary opacity-75"
            >
              <LeafIcon className="h-6 w-6" />
            </span>

            <h2 className="text-xl sm:text-2xl font-bold text-brand-dark">
              ارسال پیام
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-text-muted">
              هر سوال یا پیشنهادی دارید، از طریق فرم زیر با ما در میان بگذارید.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex h-11 items-center gap-2 rounded-2xl border border-border-subtle bg-background/60 px-3.5 focus-within:border-brand-primary focus-within:bg-white transition-colors">
                  <UserIcon className="h-4 w-4 text-text-muted shrink-0" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (submitted) setSubmitted(false);
                    }}
                    placeholder="نام شما *"
                    aria-label="نام شما"
                    className="w-full bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
                  />
                </div>

                <div className="flex h-11 items-center gap-2 rounded-2xl border border-border-subtle bg-background/60 px-3.5 focus-within:border-brand-primary focus-within:bg-white transition-colors">
                  <PhoneIcon className="h-4 w-4 text-text-muted shrink-0" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (submitted) setSubmitted(false);
                    }}
                    placeholder="شماره تماس *"
                    aria-label="شماره تماس"
                    className="w-full bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex h-11 items-center gap-2 rounded-2xl border border-border-subtle bg-background/60 px-3.5 focus-within:border-brand-primary focus-within:bg-white transition-colors">
                <TagIcon className="h-4 w-4 text-text-muted shrink-0" />
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (submitted) setSubmitted(false);
                  }}
                  placeholder="موضوع پیام"
                  aria-label="موضوع پیام"
                  className="w-full bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
                />
              </div>

              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (submitted) setSubmitted(false);
                }}
                placeholder="متن پیام شما *"
                aria-label="متن پیام شما"
                className="w-full rounded-2xl border border-border-subtle bg-background/60 p-3.5 text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:border-brand-primary focus:bg-white focus:outline-none resize-none transition-colors"
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                className="mt-1"
                endIcon={<SendIcon className="h-4 w-4" />}
              >
                ارسال پیام
              </Button>

              {submitted && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-2xl bg-surface-light px-4 py-3 text-xs sm:text-sm font-bold text-brand-dark"
                >
                  <CheckIcon className="h-4 w-4 text-brand-primary shrink-0" />
                  <span>
                    پیام شما با موفقیت ثبت شد؛ کارشناسان الماس اخوان در اسرع وقت با شما تماس می‌گیرند.
                  </span>
                </div>
              )}
            </form>
          </div>
        </section>

        {/* FAQs */}
        <section className="flex flex-col gap-5 pt-2">
          <div className="text-center">
            <SectionHeading title="سوالات متداول" />
            <p className="mt-1.5 text-xs sm:text-sm text-text-muted">
              پاسخ سوالات رایج خود را اینجا پیدا کنید.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-3">
            {CONTACT_FAQS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-[20px] border border-border-subtle bg-white shadow-card"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-start text-xs sm:text-sm font-bold text-brand-dark transition-colors hover:bg-surface-light/60 cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronLeftIcon
                      className={cn(
                        "h-4 w-4 shrink-0 text-brand-primary transition-transform duration-200",
                        isOpen ? "-rotate-90" : "rotate-0",
                      )}
                    />
                  </button>

                  {isOpen && (
                    <p className="border-t border-border-subtle bg-background/50 px-4 py-3 text-xs text-text-muted leading-relaxed">
                      {item.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Support Banner */}
        <section
          aria-label="پشتیبانی تلفنی فوری"
          className="relative flex flex-col sm:flex-row items-center justify-between gap-5 overflow-hidden rounded-[26px] border border-brand-primary/10 bg-gradient-to-l from-[#E8F3D4] via-[#F2F8E4] to-[#E5F0CE] p-5 sm:p-7 shadow-card"
        >
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 text-center sm:text-start">
            <span className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-full bg-white text-brand-primary shadow-xs">
              <HeadsetIcon className="h-8 w-8 sm:h-10 sm:w-10" />
            </span>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-brand-dark">
                هر سوال دیگری دارید؟
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-text-muted">
                با ما تماس بگیرید، ما آماده پاسخگویی به شما هستیم.
              </p>
              {!siteContact.phoneIsPlaceholder && (
                <a
                  href={siteContact.phoneHref}
                  dir="ltr"
                  className="mt-3.5 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-brand-primary px-6 text-sm font-bold text-white transition-colors hover:bg-brand-dark tabular-nums"
                >
                  <PhoneIcon className="h-4 w-4" />
                  <span>{siteContact.phoneDisplay}</span>
                </a>
              )}
            </div>
          </div>

          <div className="relative hidden md:block h-28 w-44 shrink-0 overflow-hidden rounded-2xl bg-white/60">
            <Image
              src="/دسته بندی (1).png"
              alt="پشتیبانی الماس اخوان"
              fill
              sizes="180px"
              className="object-contain p-2 mix-blend-multiply"
            />
          </div>
        </section>
      </main>
    </>
  );
}
