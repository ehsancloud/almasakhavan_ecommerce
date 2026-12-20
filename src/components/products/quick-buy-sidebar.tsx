"use client";

import Image from "next/image";
import { useState } from "react";
import {
  ArrowLeftIcon,
  AwardIcon,
  BoltIcon,
  CheckIcon,
  ChevronDownIcon,
  LeafIcon,
  ScaleIcon,
  SproutIcon,
  TagIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { CatalogProduct } from "@/data/products";
import { cn } from "@/lib/cn";

export type GuideStepId = "type" | "quality" | "weight" | "budget";

export interface GuideSelection {
  step: GuideStepId;
  value: string;
  label: string;
}

export interface QuickBuySidebarProps {
  /** Undefined while the live catalog is loading or empty. */
  recommendedProduct?: CatalogProduct;
  /** Applies the chosen guide answer as a catalog filter. */
  onGuideSelect?: (selection: GuideSelection) => void;
  /** Legacy fallback when no filter handler is wired. */
  onGuideClick?: () => void;
  className?: string;
}

const GUIDE_STEPS = [
  {
    id: "type",
    title: "چه محصولی علاقه دارید؟",
    description: "برنج، زعفران یا چای",
    icon: <SproutIcon className="h-5 w-5 text-brand-primary" />,
    options: [
      { value: "rice", label: "برنج" },
      { value: "tarom", label: "برنج طارم" },
      { value: "hashemi", label: "برنج هاشمی" },
      { value: "sadri", label: "برنج صدری" },
      { value: "fajr", label: "برنج فجر" },
      { value: "smoked", label: "برنج دودی" },
      { value: "saffron", label: "زعفران" },
      { value: "tea", label: "چای" },
      { value: "all", label: "همه محصولات" },
    ],
  },
  {
    id: "quality",
    title: "چه درجه کیفیتی می‌خواهید؟",
    description: "درجه یک یا اقتصادی",
    icon: <AwardIcon className="h-5 w-5 text-brand-primary" />,
    options: [
      { value: "grade-1", label: "درجه یک" },
      { value: "grade-2", label: "اقتصادی (درجه دو)" },
      { value: "all", label: "هر دو" },
    ],
  },
  {
    id: "weight",
    title: "چه مقدار نیاز دارید؟",
    description: "از ۱ گرم تا ۱۰ کیلوگرم",
    icon: <ScaleIcon className="h-5 w-5 text-brand-primary" />,
    options: [
      { value: "1000", label: "۱ کیلوگرم" },
      { value: "5000", label: "۵ کیلوگرم" },
      { value: "10000", label: "۱۰ کیلوگرم" },
      { value: "all", label: "هر وزنی" },
    ],
  },
  {
    id: "budget",
    title: "بودجه شما چقدر است؟",
    description: "از اقتصادی تا ممتاز",
    icon: <TagIcon className="h-5 w-5 text-brand-primary" />,
    options: [
      { value: "economy", label: "اقتصادی (تا ۳۵۰ هزار تومان)" },
      { value: "mid", label: "میان‌رده (۳۵۰ تا ۵۵۰ هزار تومان)" },
      { value: "premium", label: "ممتاز (بالای ۵۵۰ هزار تومان)" },
      { value: "all", label: "بدون محدودیت" },
    ],
  },
];

/**
 * Sticky quick-buy guide sidebar with recommended product highlight.
 */
export function QuickBuySidebar({
  recommendedProduct,
  onGuideSelect,
  onGuideClick,
  className,
}: QuickBuySidebarProps) {
  const [openStep, setOpenStep] = useState<GuideStepId | null>("type");
  const [answers, setAnswers] = useState<
    Partial<Record<GuideStepId, GuideSelection>>
  >({});

  const choose = (step: GuideStepId, value: string, label: string) => {
    const selection = { step, value, label };
    setAnswers((prev) => ({ ...prev, [step]: selection }));
    if (onGuideSelect) {
      onGuideSelect(selection);
    } else {
      onGuideClick?.();
    }
    // Advance to the next unanswered step so the guide reads as a flow.
    const order = GUIDE_STEPS.map((item) => item.id as GuideStepId);
    const next = order.find(
      (id) => id !== step && !answers[id],
    );
    setOpenStep(next ?? null);
  };

  const resetGuide = () => {
    setAnswers({});
    setOpenStep("type");
    for (const step of GUIDE_STEPS) {
      onGuideSelect?.({
        step: step.id as GuideStepId,
        value: "all",
        label: "همه",
      });
    }
  };
  return (
    <aside
      className={cn(
        "flex flex-col gap-5 rounded-[28px] border border-brand-primary/10 bg-[#E8F4D8] p-4 sm:p-5",
        className,
      )}
    >
      {/* Header */}
      <div className="text-center">
        <h2 className="inline-flex items-center justify-center gap-1.5 text-base sm:text-lg font-bold text-brand-dark">
          <BoltIcon className="h-5 w-5 text-brand-primary" />
          <span>راهنمای خرید فوری</span>
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          در چند قدم، بهترین محصول را انتخاب کنید!
        </p>
      </div>

      {/* 4 Interactive Guide Steps: expand, answer, catalog filters apply */}
      <div className="flex flex-col divide-y divide-brand-primary/12">
        {GUIDE_STEPS.map((step) => {
          const stepId = step.id as GuideStepId;
          const isOpen = openStep === stepId;
          const answer = answers[stepId];
          return (
            <div key={step.id} className="py-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenStep(isOpen ? null : stepId)}
                className="flex w-full items-start gap-3 py-3 text-start transition-opacity hover:opacity-80 cursor-pointer"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/85 shadow-xs">
                  {step.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs sm:text-[13px] font-bold text-brand-dark leading-snug">
                    {step.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-text-muted leading-relaxed">
                    {answer ? answer.label : step.description}
                  </span>
                </span>
                {answer && (
                  <CheckIcon className="mt-1.5 h-4 w-4 shrink-0 text-brand-primary" />
                )}
                <ChevronDownIcon
                  className={cn(
                    "mt-1.5 h-4 w-4 shrink-0 text-brand-dark/60 transition-transform duration-200",
                    isOpen && "rotate-180",
                  )}
                />
              </button>

              {isOpen && (
                <div className="flex flex-wrap gap-1.5 pb-3 ps-12">
                  {step.options.map((option) => {
                    const selected = answer?.value === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          choose(stepId, option.value, option.label)
                        }
                        className={cn(
                          "rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer",
                          selected
                            ? "bg-brand-dark text-white"
                            : "bg-white/85 text-brand-dark hover:bg-brand-light",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {Object.keys(answers).length > 0 && (
        <button
          type="button"
          onClick={resetGuide}
          className="self-center text-[11px] font-bold text-brand-dark/70 underline-offset-4 transition-colors hover:text-brand-dark hover:underline cursor-pointer"
        >
          شروع دوباره راهنما
        </button>
      )}

      {/* Recommended Product Card (hidden while loading/empty) */}
      {recommendedProduct ? (
      <div className="rounded-[22px] bg-[#CFE8B3] p-3.5 text-center">
        <p className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-brand-dark/85">
          <CheckIcon className="h-3.5 w-3.5 text-brand-primary" />
          <span>پیشنهاد به شما:</span>
        </p>

        <h3 className="mt-1 text-base font-bold text-brand-dark line-clamp-1">
          {recommendedProduct.title}
        </h3>
        <p className="mt-0.5 text-[11px] text-brand-dark/75">
          بهترین انتخاب برای خانواده‌ها
        </p>

        <div className="relative mx-auto mt-3 aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-white/85">
          <Image
            src={recommendedProduct.image}
            alt={recommendedProduct.title}
            fill
            sizes="240px"
            className="object-contain p-2.5 mix-blend-multiply"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-2 end-2 flex h-7 w-7 items-center justify-center rounded-full bg-brand-light text-brand-primary shadow-xs"
          >
            <LeafIcon className="h-4 w-4" />
          </span>
        </div>

        <Button
          href={recommendedProduct.href}
          variant="primary"
          size="sm"
          fullWidth
          className="mt-3"
          endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
        >
          مشاهده محصول
        </Button>
      </div>
      ) : null}
    </aside>
  );
}
