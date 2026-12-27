"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { Reveal } from "@/components/about/reveal";
import { WholesaleBannerSection } from "@/components/home/wholesale-banner-section";
import { ArrowLeftIcon, LeafIcon } from "@/components/icons";
import { Header } from "@/components/layout/header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import { ABOUT_TEXT } from "@/data/about-text";
import { cn } from "@/lib/cn";

/** Small label used above section titles. */
function Eyebrow({
  children,
  tone = "light",
}: {
  children: ReactNode;
  tone?: "light" | "dark";
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold sm:text-xs",
        tone === "dark"
          ? "border border-white/15 bg-white/12 text-white backdrop-blur-sm"
          : "bg-surface-light text-brand-primary",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "dark" ? "bg-brand-light" : "bg-brand-primary",
        )}
      />
      <span>{children}</span>
    </span>
  );
}

/** Long-form paragraph stack; renders any number of paragraphs elegantly. */
function Paragraphs({
  items,
  tone = "light",
  className,
}: {
  items: readonly string[];
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {items.map((paragraph, index) => (
        <p
          key={index}
          className={cn(
            "text-xs leading-loose sm:text-[15px]",
            tone === "dark" ? "text-white/80" : "text-text-muted",
          )}
        >
          {paragraph}
        </p>
      ))}
    </div>
  );
}

/**
 * About page: تجارتخانه اخوان سیگاری, founded ۱۳۰۵ — three-generation
 * story (حاج غلامحسین → حاج مهدی → نسل سوم as merged explanation
 * paragraphs, no cards — Rubik 2026-12-27), the two brands side by side
 * (الماس اخوان / گرانمایه), today, and the closing statement.
 * All copy lives in src/data/about-text.ts (exact text injected by parent).
 * The former «نقطه‌های مهم» milestones section is removed completely.
 */
export function AboutPageContent() {
  const { totalCount } = useCart();
  const { hero, generations, brands, today, closing } = ABOUT_TEXT;

  return (
    <>
      <Header activePath="/about" cartCount={totalCount} sticky />

      <main className="flex flex-1 flex-col">
        {/* 1. Hero */}
        <section
          aria-labelledby="about-hero-title"
          className="relative isolate overflow-hidden bg-[#122c10] pt-[104px] pb-14 sm:pt-[132px] sm:pb-20 lg:pt-[150px]"
        >
          <Image
            src={hero.image}
            alt=""
            aria-hidden="true"
            fill
            preload
            sizes="100vw"
            className="pointer-events-none object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#122c10]/85 via-[#174615]/80 to-[#0d2109]/95"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(215,240,186,0.22),transparent_55%)]"
          />

          <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-10">
            <Breadcrumb
              items={[{ label: "صفحه اصلی", href: "/" }, { label: "درباره ما" }]}
              currentHref="/about"
              className="w-fit border border-white/12 bg-white/10 text-white/80 backdrop-blur-sm [&_a:hover]:text-white [&_a]:text-white/80 [&_span[aria-current]]:text-white"
            />

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="flex flex-col items-start gap-5 lg:col-span-7">
                <h1
                  id="about-hero-title"
                  className="max-w-[19ch] text-3xl font-bold leading-[1.25] text-white sm:text-4xl lg:text-[52px]"
                >
                  {hero.title}
                </h1>

                <p className="text-base font-bold text-brand-light sm:text-lg">
                  {hero.subtitle}
                </p>

                <Paragraphs items={hero.paragraphs} tone="dark" className="max-w-xl" />

                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <Button
                    href="/products"
                    variant="soft"
                    size="lg"
                    endIcon={<ArrowLeftIcon className="h-4 w-4" />}
                  >
                    مشاهده محصولات
                  </Button>
                  <Button href="/contact" variant="glass" size="lg">
                    گفت‌وگو با ما
                  </Button>
                </div>
              </div>

              <div className="relative lg:col-span-5 lg:self-center">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[26px] border border-white/15 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.65)] sm:rounded-[30px]">
                  <Image
                    src={hero.storyImage}
                    alt={hero.storyImageAlt}
                    fill
                    sizes="(max-width: 1024px) 92vw, 460px"
                    className="object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d2109]/70 via-transparent to-transparent"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Three generations, merged explanation */}
        <section
          aria-labelledby="about-generations-title"
          className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-10"
        >
          <Reveal>
            <div className="flex flex-col items-center gap-3 text-center">
              <Eyebrow>{generations.eyebrow}</Eyebrow>
              <h2
                id="about-generations-title"
                className="text-2xl font-bold leading-tight text-brand-dark sm:text-3xl lg:text-[34px]"
              >
                {generations.title}
              </h2>
            </div>
          </Reveal>

          <Reveal>
            <div className="mx-auto mt-10 flex max-w-3xl flex-col gap-5 text-center sm:mt-12">
              {generations.items.map((item) => (
                <p
                  key={item.id}
                  className="text-sm leading-loose text-text-muted sm:text-base sm:leading-loose"
                >
                  {item.paragraphs.join(" ")}
                </p>
              ))}
            </div>
          </Reveal>
        </section>

        {/* 3. Two brands side by side */}
        <section
          aria-labelledby="about-brands-title"
          className="border-y border-border-subtle bg-white py-14 sm:py-20"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-9 px-4 sm:px-6 lg:px-10">
            <Reveal>
              <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
                <Eyebrow>{brands.eyebrow}</Eyebrow>
                <h2
                  id="about-brands-title"
                  className="text-2xl font-bold leading-tight text-brand-dark sm:text-3xl lg:text-[34px]"
                >
                  {brands.title}
                </h2>
                <Paragraphs items={brands.paragraphs} />
              </div>
            </Reveal>

            <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
              {brands.items.map((brand, index) => (
                <Reveal key={brand.id} delay={index * 80} className="h-full">
                  <article
                    className={cn(
                      "relative flex h-full flex-col gap-3 overflow-hidden rounded-[26px] p-6 shadow-card sm:p-8",
                      index === 0
                        ? "bg-gradient-to-l from-[#1D4016] via-[#234D1C] to-[#2a5a22] text-white"
                        : "border border-brand-primary/15 bg-surface-light",
                    )}
                  >
                    <LeafIcon
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute -end-5 -bottom-6 h-32 w-32",
                        index === 0 ? "text-white/10" : "text-brand-primary/10",
                      )}
                    />
                    <h3
                      className={cn(
                        "relative z-10 text-2xl font-bold sm:text-3xl",
                        index === 0 ? "text-white" : "text-brand-dark",
                      )}
                    >
                      {brand.name}
                    </h3>
                    <Paragraphs
                      items={brand.paragraphs}
                      tone={index === 0 ? "dark" : "light"}
                      className="relative z-10"
                    />
                  </article>
                </Reveal>
              ))}
            </div>
            <Reveal>
              <Paragraphs items={brands.afterParagraphs} className="mx-auto mt-8 max-w-3xl" />
            </Reveal>
          </div>
        </section>

        {/* 4. Today */}
        <section
          aria-labelledby="about-today-title"
          className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-10"
        >
          <Reveal>
            <div className="mx-auto flex max-w-3xl flex-col items-start gap-4">
              <Eyebrow>{today.eyebrow}</Eyebrow>
              <h2
                id="about-today-title"
                className="text-2xl font-bold leading-tight text-brand-dark sm:text-3xl lg:text-[34px]"
              >
                {today.title}
              </h2>
              <Paragraphs items={today.paragraphs} />
            </div>
          </Reveal>
        </section>

        {/* 5. Closing statement */}
        <section
          aria-labelledby="about-closing-title"
          className="mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-10"
        >
          <Reveal>
            <div className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-l from-[#1D4016] via-[#234D1C] to-[#2a5a22] p-7 text-center shadow-card sm:rounded-[30px] sm:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(215,240,186,0.2),transparent_55%)]"
              />
              <LeafIcon
                aria-hidden="true"
                className="pointer-events-none absolute -start-6 -bottom-8 h-40 w-40 text-white/10"
              />

              <div className="relative z-10 mx-auto flex max-w-2xl flex-col items-center gap-4">
                <h2
                  id="about-closing-title"
                  className="text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-[34px]"
                >
                  {closing.title}
                </h2>
                <Paragraphs items={closing.paragraphs} tone="dark" />
                <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
                  <Button
                    href="/products"
                    variant="soft"
                    size="lg"
                    endIcon={<ArrowLeftIcon className="h-4 w-4" />}
                  >
                    مشاهده محصولات
                  </Button>
                  <Button href="/contact" variant="glass" size="lg">
                    تماس با ما
                  </Button>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Wholesale banner (shared with the homepage) */}
        <div className="mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-10">
          <WholesaleBannerSection className="px-0 sm:px-0 lg:px-0" />
        </div>
      </main>
    </>
  );
}
