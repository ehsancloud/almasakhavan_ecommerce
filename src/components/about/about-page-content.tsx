"use client";

import Image from "next/image";
import type { ComponentType, ReactNode } from "react";
import { Reveal } from "@/components/about/reveal";
import { WholesaleBannerSection } from "@/components/home/wholesale-banner-section";
import {
  ArrowLeftIcon,
  AwardIcon,
  CheckIcon,
  HandshakeIcon,
  HeadsetIcon,
  LeafIcon,
  ShieldCheckIcon,
  SproutIcon,
  StarIcon,
  TruckIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import {
  ABOUT_PAGE,
  type AboutTeamMember,
  type AboutTrustIcon,
  type AboutValueIcon,
} from "@/data/about";
import { cn } from "@/lib/cn";

type IconComponent = ComponentType<{ className?: string }>;

const VALUE_ICONS: Record<AboutValueIcon, IconComponent> = {
  sprout: SproutIcon,
  shield: ShieldCheckIcon,
  handshake: HandshakeIcon,
  award: AwardIcon,
};

const TRUST_ICONS: Record<AboutTrustIcon, IconComponent> = {
  shield: ShieldCheckIcon,
  truck: TruckIcon,
  support: HeadsetIcon,
  check: CheckIcon,
};

/** Small label used above section titles. */
function Eyebrow({ children, tone = "light" }: { children: ReactNode; tone?: "light" | "dark" }) {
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

/** Section intro: eyebrow + title + optional description. */
function SectionIntro({
  id,
  eyebrow,
  title,
  description,
  align = "start",
  tone = "light",
  className,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  description?: string;
  align?: "start" | "center";
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        align === "center" ? "items-center text-center" : "items-start",
        className,
      )}
    >
      <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
      <h2
        id={id}
        className={cn(
          "text-2xl font-bold leading-tight sm:text-3xl lg:text-[34px]",
          tone === "dark" ? "text-white" : "text-brand-dark",
        )}
      >
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            "max-w-2xl text-xs leading-loose sm:text-[15px]",
            tone === "dark" ? "text-white/75" : "text-text-muted",
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
}

/** Initials avatar placeholder used until real portraits are supplied. */
function MemberAvatar({
  member,
  className,
  size = "md",
}: {
  member: AboutTeamMember;
  className?: string;
  size?: "md" | "lg";
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-gradient-to-br from-[#1D4016] via-[#234D1C] to-[#2a5a22]",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(215,240,186,0.2),transparent_58%)]"
      />
      <LeafIcon
        aria-hidden="true"
        className="pointer-events-none absolute -end-4 -bottom-4 h-24 w-24 text-white/10"
      />

      {member.image ? (
        <Image
          src={member.image}
          alt={member.name || member.role}
          fill
          sizes={
            size === "lg"
              ? "(max-width: 1024px) 90vw, 420px"
              : "(max-width: 1024px) 45vw, 240px"
          }
          className="object-cover"
        />
      ) : (
        <span
          className={cn(
            "relative z-10 flex h-full min-h-[180px] w-full items-center justify-center font-bold text-brand-light",
            size === "lg" ? "text-3xl sm:text-4xl" : "text-xl",
          )}
        >
          {member.initials}
        </span>
      )}
    </div>
  );
}

/**
 * Premium brand-storytelling About page: cinematic hero, origin story, milestones,
 * mission and values, sourcing process, key numbers, team, customer trust, closing CTA.
 * All copy lives in `src/data/about.ts`.
 */
export function AboutPageContent() {
  const { totalCount } = useCart();
  const {
    hero,
    story,
    milestones,
    mission,
    values,
    process,
    stats,
    team,
    testimonials,
    trust,
    cta,
  } = ABOUT_PAGE;

  return (
    <>
      <Header activePath="/about" cartCount={totalCount} sticky />

      <main className="flex flex-1 flex-col">
        {/* 1. Cinematic hero */}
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
              items={[
                { label: "صفحه اصلی", href: "/" },
                { label: "درباره ما" },
              ]}
              currentHref="/about"
              className="w-fit border border-white/12 bg-white/10 text-white/80 backdrop-blur-sm [&_a:hover]:text-white [&_a]:text-white/80 [&_span[aria-current]]:text-white"
            />

            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
              <div className="flex flex-col items-start gap-5 lg:col-span-7">
                <Eyebrow tone="dark">{hero.eyebrow}</Eyebrow>

                <h1
                  id="about-hero-title"
                  className="max-w-[19ch] text-3xl font-bold leading-[1.25] text-white sm:text-4xl lg:text-[52px]"
                >
                  {hero.title}
                </h1>

                <p className="text-base font-bold text-brand-light sm:text-lg">
                  {hero.subtitle}
                </p>

                <p className="max-w-xl text-xs leading-loose text-white/75 sm:text-[15px]">
                  {hero.description}
                </p>

                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <Button
                    href={hero.primaryCta.href}
                    variant="soft"
                    size="lg"
                    endIcon={<ArrowLeftIcon className="h-4 w-4" />}
                  >
                    {hero.primaryCta.label}
                  </Button>
                  <Button
                    href={hero.secondaryCta.href}
                    variant="glass"
                    size="lg"
                  >
                    {hero.secondaryCta.label}
                  </Button>
                </div>
              </div>

              <div className="relative lg:col-span-5 lg:self-center">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[26px] border border-white/15 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.65)] sm:rounded-[30px]">
                  <Image
                    src={hero.image}
                    alt={hero.imageAlt}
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

            <ul className="grid grid-cols-1 gap-3 border-t border-white/12 pt-6 sm:grid-cols-3 sm:gap-5">
              {hero.highlights.map((item) => (
                <li key={item.title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-light/15 text-brand-light">
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-white sm:text-[13px]">
                      {item.title}
                    </span>
                    <span className="text-[11px] leading-relaxed text-white/65">
                      {item.description}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 2. Origin story */}
        <section
          aria-labelledby="about-story-title"
          className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-10"
        >
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
            <Reveal className="lg:col-span-5 lg:self-center" delay={0}>
              <div className="relative mx-auto aspect-[4/5] w-full max-w-[460px] overflow-hidden rounded-[26px] border border-border-subtle bg-surface-light shadow-card sm:rounded-[30px] lg:max-h-[560px]">
                <Image
                  src={story.image}
                  alt={story.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 92vw, 460px"
                  className="object-cover"
                />
              </div>
            </Reveal>

            <div className="flex flex-col gap-5 lg:col-span-7">
              <Reveal delay={60}>
                <SectionIntro
                  id="about-story-title"
                  eyebrow={story.eyebrow}
                  title={story.title}
                  className="[&>h2]:max-w-[24ch]"
                />
              </Reveal>

              <div className="flex flex-col gap-4">
                {story.paragraphs.map((paragraph, index) => (
                  <Reveal key={paragraph.slice(0, 24)} delay={100 + index * 60}>
                    <p className="text-xs leading-loose text-text-muted sm:text-[15px]">
                      {paragraph}
                    </p>
                  </Reveal>
                ))}
              </div>

              <Reveal delay={280}>
                <figure className="relative mt-1 overflow-hidden rounded-[22px] border border-brand-primary/10 bg-surface-light p-5 ps-6 sm:p-6 sm:ps-8">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute end-4 top-1 text-6xl font-bold leading-none text-brand-primary/15"
                  >
                    ”
                  </span>
                  <blockquote className="relative z-10 text-sm font-bold leading-loose text-brand-dark sm:text-base">
                    {story.quote.text}
                  </blockquote>
                  <figcaption className="mt-3 flex items-center gap-2 text-[11px] text-text-muted sm:text-xs">
                    <span
                      aria-hidden="true"
                      className="h-px w-6 bg-brand-primary/40"
                    />
                    {story.quote.attribution}
                  </figcaption>
                </figure>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 3. Milestones timeline */}
        <section
          aria-labelledby="about-milestones-title"
          className="border-y border-border-subtle bg-white py-14 sm:py-20"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 sm:px-6 lg:px-10">
            <Reveal>
              <SectionIntro
                id="about-milestones-title"
                eyebrow={milestones.eyebrow}
                title={milestones.title}
                description={milestones.description}
                align="center"
                className="mx-auto"
              />
            </Reveal>

            <ol className="relative mx-auto flex w-full max-w-3xl flex-col gap-4 before:absolute before:inset-y-3 before:start-[11px] before:w-px before:bg-brand-primary/20 sm:gap-5">
              {milestones.items.map((item, index) => (
                <li key={`${item.year}-${item.title}`} className="relative ps-9 sm:ps-11">
                  <Reveal delay={index * 70}>
                    <span
                      aria-hidden="true"
                      className="absolute start-0 top-4 flex h-[23px] w-[23px] items-center justify-center rounded-full border-[3px] border-white bg-brand-primary shadow-xs"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    </span>

                    <div className="flex flex-col gap-2 rounded-[20px] border border-border-subtle bg-background p-4 transition-colors hover:border-brand-primary/20 sm:p-5">
                      <span className="w-fit rounded-full bg-brand-light px-2.5 py-1 text-[10px] font-bold text-brand-dark tabular-nums">
                        {item.year}
                      </span>
                      <h3 className="text-sm font-bold text-brand-dark sm:text-[15px]">
                        {item.title}
                      </h3>
                      <p className="text-[11px] leading-relaxed text-text-muted sm:text-xs">
                        {item.description}
                      </p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 4. Mission */}
        <section
          aria-labelledby="about-mission-title"
          className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-10"
        >
          <Reveal>
            <div className="relative isolate overflow-hidden rounded-[26px] border border-border-subtle bg-white p-6 shadow-card sm:rounded-[30px] sm:p-9 lg:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(215,240,186,0.5),transparent_60%)]"
              />
              <div className="relative z-10 grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-12">
                <div className="flex flex-col gap-4 lg:col-span-7">
                  <Eyebrow>{mission.eyebrow}</Eyebrow>
                  <h2
                    id="about-mission-title"
                    className="max-w-[22ch] text-2xl font-bold leading-tight text-brand-dark sm:text-3xl lg:text-[36px]"
                  >
                    {mission.title}
                  </h2>
                  <p className="text-sm font-bold leading-loose text-brand-dark sm:text-base">
                    {mission.statement}
                  </p>
                  <p className="max-w-xl text-xs leading-loose text-text-muted sm:text-[15px]">
                    {mission.description}
                  </p>
                </div>

                <div className="lg:col-span-5">
                  <div className="flex flex-col gap-3 rounded-[22px] border border-brand-primary/10 bg-surface-light p-5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-primary shadow-xs">
                      <SproutIcon className="h-5 w-5" />
                    </span>
                    <p className="text-xs font-bold leading-loose text-brand-dark sm:text-[13px]">
                      {story.quote.text}
                    </p>
                    <span className="text-[11px] text-text-muted">
                      {story.quote.attribution}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>


        {/* 5. Values */}
        <section
          aria-labelledby="about-values-title"
          className="mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-10"
        >
          <div className="flex flex-col gap-8">
            <Reveal>
              <SectionIntro
                id="about-values-title"
                eyebrow={values.eyebrow}
                title={values.title}
                description={values.description}
              />
            </Reveal>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {values.items.map((value, index) => {
                const Icon = VALUE_ICONS[value.icon];

                return (
                  <Reveal key={value.id} delay={index * 70}>
                    <div className="group flex h-full flex-col gap-3 rounded-[24px] border border-border-subtle bg-white p-5 shadow-card transition-shadow duration-300 hover:shadow-card-hover sm:p-6">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-light text-brand-primary transition-colors duration-300 group-hover:bg-brand-light">
                        <Icon className="h-6 w-6" />
                      </span>
                      <h3 className="text-base font-bold text-brand-dark">
                        {value.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-text-muted">
                        {value.description}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. Quality & sourcing process */}
        <section
          aria-labelledby="about-process-title"
          className="border-y border-border-subtle bg-white py-14 sm:py-20"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-9 px-4 sm:px-6 lg:px-10">
            <Reveal>
              <SectionIntro
                id="about-process-title"
                eyebrow={process.eyebrow}
                title={process.title}
                description={process.description}
              />
            </Reveal>

            <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-10">
              <Reveal className="lg:col-span-5">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[24px] bg-surface-light shadow-card sm:rounded-[26px]">
                  <Image
                    src={process.image}
                    alt={process.imageAlt}
                    fill
                    sizes="(max-width: 1024px) 92vw, 480px"
                    className="object-cover"
                  />
                </div>
              </Reveal>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
                {process.steps.map((item, index) => (
                  <Reveal key={item.step} delay={index * 70}>
                    <div className="flex h-full flex-col gap-2 rounded-[22px] border border-border-subtle bg-background p-5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand-dark tabular-nums">
                        {item.step}
                      </span>
                      <h3 className="text-sm font-bold text-brand-dark sm:text-base">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-text-muted">
                        {item.description}
                      </p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 7. Key numbers */}
        <section
          aria-labelledby="about-stats-title"
          className="relative isolate overflow-hidden bg-[#122c10] py-14 sm:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(215,240,186,0.18),transparent_58%)]"
          />
          <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-9 px-4 sm:px-6 lg:px-10">
            <SectionIntro
              id="about-stats-title"
              eyebrow={stats.eyebrow}
              title={stats.title}
              align="center"
              tone="dark"
              className="mx-auto"
            />

            <dl className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
              {stats.items.map((stat, index) => (
                <Reveal key={stat.label} delay={index * 70}>
                  <div className="flex h-full flex-col items-center justify-center gap-1.5 rounded-[22px] border border-white/12 bg-white/8 px-4 py-7 text-center backdrop-blur-sm">
                    <dd className="text-2xl font-bold text-brand-light tabular-nums sm:text-3xl lg:text-[34px]">
                      {stat.value}
                    </dd>
                    <dt className="text-[11px] font-bold leading-relaxed text-white/80 sm:text-sm">
                      {stat.label}
                    </dt>
                  </div>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* 8. Team / founder */}
        <section
          aria-labelledby="about-team-title"
          className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-10"
        >
          <div className="flex flex-col gap-9">
            <Reveal>
              <SectionIntro
                id="about-team-title"
                eyebrow={team.eyebrow}
                title={team.title}
                description={team.description}
              />
            </Reveal>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
              <Reveal className="lg:col-span-5">
                <article className="flex h-full flex-col overflow-hidden rounded-[26px] border border-border-subtle bg-white shadow-card sm:rounded-[30px]">
                  <MemberAvatar
                    member={team.founder}
                    size="lg"
                    className="aspect-[4/3] sm:aspect-[16/11]"
                  />
                  <div className="flex flex-col gap-2 p-5 sm:p-6">
                    {/* No real name yet: role-only, never a placeholder name */}
                    <h3 className="text-lg font-bold text-brand-dark">
                      {team.founder.name || team.founder.role}
                    </h3>
                    {team.founder.name && (
                      <span className="w-fit rounded-full bg-surface-light px-2.5 py-1 text-[10px] font-bold text-brand-primary">
                        {team.founder.role}
                      </span>
                    )}
                    <p className="text-xs leading-relaxed text-text-muted">
                      {team.founder.bio}
                    </p>
                  </div>
                </article>
              </Reveal>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7 lg:grid-cols-1 lg:gap-4">
                {team.members.map((member, index) => (
                  <Reveal key={member.id} delay={index * 70}>
                    <article className="flex h-full items-center gap-4 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card transition-shadow duration-300 hover:shadow-card-hover sm:p-5">
                      <MemberAvatar
                        member={member}
                        className="h-20 w-20 shrink-0 rounded-[18px]"
                      />
                      <div className="flex min-w-0 flex-col gap-1">
                        <h3 className="text-sm font-bold text-brand-dark">
                          {member.name || member.role}
                        </h3>
                        {member.name && (
                          <span className="text-[11px] font-bold text-brand-primary">
                            {member.role}
                          </span>
                        )}
                        <p className="text-[11px] leading-relaxed text-text-muted">
                          {member.bio}
                        </p>
                      </div>
                    </article>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 9. Customer trust */}
        <section
          aria-labelledby="about-testimonials-title"
          className="border-y border-border-subtle bg-white py-14 sm:py-20"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-9 px-4 sm:px-6 lg:px-10">
            <Reveal>
              <SectionIntro
                id="about-testimonials-title"
                eyebrow={testimonials.eyebrow}
                title={testimonials.title}
                description={testimonials.description}
                align="center"
                className="mx-auto"
              />
            </Reveal>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
              {testimonials.items.map((item, index) => (
                <Reveal key={item.id} delay={index * 80}>
                  <figure className="flex h-full flex-col gap-4 rounded-[24px] border border-border-subtle bg-background p-5 shadow-card sm:p-6">
                    <div
                      className="flex items-center gap-0.5 text-amber-400"
                      role="img"
                      aria-label="امتیاز پنج از پنج"
                    >
                      {[0, 1, 2, 3, 4].map((star) => (
                        <StarIcon key={star} className="h-3.5 w-3.5" />
                      ))}
                    </div>
                    <blockquote className="flex-1 text-xs leading-loose text-text-primary sm:text-[13px]">
                      {item.quote}
                    </blockquote>
                    <figcaption className="flex items-center gap-2.5 border-t border-border-subtle pt-4">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-[11px] font-bold text-brand-dark"
                      >
                        {(item.name || item.role).replace(/[«»]/g, "").trim().charAt(0)}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        {item.name ? (
                          <>
                            <span className="truncate text-[11px] font-bold text-brand-dark">
                              {item.name}
                            </span>
                            <span className="truncate text-[10px] text-text-muted">
                              {item.role}
                            </span>
                          </>
                        ) : (
                          <span className="truncate text-[11px] font-bold text-brand-dark">
                            {item.role}
                          </span>
                        )}
                      </span>
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>

            <Reveal delay={120}>
              <div className="rounded-[24px] border border-brand-primary/10 bg-surface-light p-5 sm:p-6">
                <h3 className="text-center text-sm font-bold text-brand-dark sm:text-base">
                  {trust.title}
                </h3>
                <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {trust.items.map((item) => {
                    const Icon = TRUST_ICONS[item.icon];

                    return (
                      <li
                        key={item.id}
                        className="flex items-start gap-2.5 rounded-2xl bg-white/70 p-3.5"
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-light/70 text-brand-dark">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="flex flex-col gap-0.5">
                          <span className="text-[11px] font-bold text-brand-dark">
                            {item.title}
                          </span>
                          <span className="text-[10px] leading-relaxed text-text-muted">
                            {item.description}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 10. Closing CTA */}
        <section
          aria-labelledby="about-cta-title"
          className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-10"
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
                  id="about-cta-title"
                  className="text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-[34px]"
                >
                  {cta.title}
                </h2>
                <p className="text-xs leading-loose text-white/75 sm:text-[15px]">
                  {cta.description}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
                  <Button
                    href={cta.primaryCta.href}
                    variant="soft"
                    size="lg"
                    endIcon={<ArrowLeftIcon className="h-4 w-4" />}
                  >
                    {cta.primaryCta.label}
                  </Button>
                  <Button href={cta.secondaryCta.href} variant="glass" size="lg">
                    {cta.secondaryCta.label}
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

