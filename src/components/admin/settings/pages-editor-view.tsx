"use client";

import { useRef, useState } from "react";
import { SelectField, TextField } from "@/components/admin/ui/fields";
import { AdminFormPage, AdminFormSection } from "@/components/admin/ui/form-page";
import {
  DEFAULT_EDITABLE_PAGES,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type EditablePageGroup,
} from "@/lib/admin/settings-store";
import { cn } from "@/lib/cn";

/**
 * 9. Editable page copy view (`super_admin` and `writer`).
 * Features page dropdown, selectable section list (defaulting to «معرفی فروشگاه»),
 * and a simple formatting toolbar (پیوند، فهرست، راست‌چین، B / I / U).
 */
export function AdminPagesEditorView() {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.pages,
    DEFAULT_EDITABLE_PAGES,
  );
  const [draft, setDraft] = useState<EditablePageGroup[] | null>(null);
  const pages = draft ?? store.value;
  const [selectedPageId, setSelectedPageId] = useState<EditablePageGroup["id"]>("home");
  const [selectedSectionId, setSelectedSectionId] = useState("intro");
  const [textAlignRtl, setTextAlignRtl] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const activePage =
    pages.find((page) => page.id === selectedPageId) ?? pages[0];
  const activeSection =
    activePage.sections.find((sec) => sec.id === selectedSectionId) ??
    activePage.sections[0];

  const updateSectionField = (
    field: "title" | "subtitle" | "body" | "ctaText" | "ctaHref",
    value: string,
  ) => {
    setDraft((prev) =>
      (prev ?? store.value).map((page) =>
        page.id !== activePage.id
          ? page
          : {
              ...page,
              sections: page.sections.map((sec) =>
                sec.id === activeSection.id ? { ...sec, [field]: value } : sec,
              ),
            },
      ),
    );
  };

  const applyToolbarFormat = (kind: "bold" | "italic" | "underline" | "link" | "list") => {
    const el = textareaRef.current;
    const currentBody = activeSection.body;
    const start = el?.selectionStart ?? currentBody.length;
    const end = el?.selectionEnd ?? currentBody.length;
    const selected = currentBody.slice(start, end) || "متن";

    let insertion = selected;
    if (kind === "bold") insertion = `**${selected}**`;
    if (kind === "italic") insertion = `*${selected}*`;
    if (kind === "underline") insertion = `<u>${selected}</u>`;
    if (kind === "link") insertion = `[${selected}](https://almasakhavan.ir)`;
    if (kind === "list") insertion = `\n- ${selected}`;

    const next = currentBody.slice(0, start) + insertion + currentBody.slice(end);
    updateSectionField("body", next);
  };

  const handleSubmit = async () => {
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    store.save(pages);
    setDraft(null);
    setIsSaving(false);
    return `متن بخش «${activeSection.label}» ذخیره شد.`;
  };

  return (
    <AdminFormPage
      formId="settings-pages-form"
      title="ویرایش متن صفحات"
      subtitle="ویرایش عنوان، زیرعنوان، متن و دکمه‌های صفحات اصلی سایت"
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "تنظیمات سایت", href: "/admin/settings" },
        { label: "ویرایش متن صفحات" },
      ]}
      isSaving={isSaving}
      onSubmit={handleSubmit}
      mainContent={
        <AdminFormSection
          title={`بخش ${activeSection.label}`}
          subtitle={`صفحه: ${activePage.label}`}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="page-sec-title"
              label="عنوان بخش"
              value={activeSection.title}
              onChange={(e) => updateSectionField("title", e.target.value)}
            />

            <TextField
              id="page-sec-subtitle"
              label="زیرعنوان"
              value={activeSection.subtitle}
              onChange={(e) => updateSectionField("subtitle", e.target.value)}
            />

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="page-sec-body"
                className="text-xs font-bold text-text-primary"
              >
                متن معرفی
              </label>

              <div className="overflow-hidden rounded-2xl border border-border-subtle bg-background/60 focus-within:border-brand-primary focus-within:bg-white">
                {/* Simple formatting toolbar */}
                <div
                  role="toolbar"
                  aria-label="ابزار قالب‌بندی متن"
                  className="flex flex-wrap items-center gap-1 border-b border-border-subtle bg-surface-light/60 px-2.5 py-2"
                >
                  <button
                    type="button"
                    onClick={() => applyToolbarFormat("bold")}
                    title="پررنگ (Bold)"
                    className="h-8 min-w-8 rounded-lg bg-white px-2 text-xs font-bold text-brand-dark shadow-xs hover:bg-brand-light cursor-pointer"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => applyToolbarFormat("italic")}
                    title="مورب (Italic)"
                    className="h-8 min-w-8 rounded-lg bg-white px-2 text-xs italic font-bold text-brand-dark shadow-xs hover:bg-brand-light cursor-pointer"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => applyToolbarFormat("underline")}
                    title="زیرخط (Underline)"
                    className="h-8 min-w-8 rounded-lg bg-white px-2 text-xs underline font-bold text-brand-dark shadow-xs hover:bg-brand-light cursor-pointer"
                  >
                    U
                  </button>
                  <span aria-hidden="true" className="mx-1 h-4 w-px bg-border-subtle" />
                  <button
                    type="button"
                    onClick={() => applyToolbarFormat("link")}
                    className="h-8 rounded-lg bg-white px-2.5 text-[11px] font-bold text-brand-dark shadow-xs hover:bg-brand-light cursor-pointer"
                  >
                    پیوند
                  </button>
                  <button
                    type="button"
                    onClick={() => applyToolbarFormat("list")}
                    className="h-8 rounded-lg bg-white px-2.5 text-[11px] font-bold text-brand-dark shadow-xs hover:bg-brand-light cursor-pointer"
                  >
                    فهرست
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextAlignRtl((prev) => !prev)}
                    aria-pressed={textAlignRtl}
                    className={cn(
                      "h-8 rounded-lg px-2.5 text-[11px] font-bold shadow-xs transition-colors cursor-pointer",
                      textAlignRtl
                        ? "bg-brand-primary text-white"
                        : "bg-white text-brand-dark hover:bg-brand-light",
                    )}
                  >
                    راست‌چین
                  </button>
                </div>

                <textarea
                  ref={textareaRef}
                  id="page-sec-body"
                  rows={7}
                  dir={textAlignRtl ? "rtl" : "ltr"}
                  value={activeSection.body}
                  onChange={(e) => updateSectionField("body", e.target.value)}
                  className={cn(
                    "w-full resize-y bg-transparent p-3.5 text-xs leading-7 text-text-primary focus:outline-none sm:text-sm",
                    textAlignRtl ? "text-right" : "text-left",
                  )}
                />
              </div>
            </div>

            <TextField
              id="page-sec-cta-text"
              label="متن دکمه"
              value={activeSection.ctaText}
              onChange={(e) => updateSectionField("ctaText", e.target.value)}
            />

            <TextField
              id="page-sec-cta-href"
              label="لینک دکمه"
              dir="ltr"
              value={activeSection.ctaHref}
              onChange={(e) => updateSectionField("ctaHref", e.target.value)}
              className="[&_input]:text-start [&_input]:font-mono"
            />
          </div>
        </AdminFormSection>
      }
      sideContent={
        <AdminFormSection title="صفحه و بخش">
          <div className="flex flex-col gap-4">
            <SelectField
              id="page-selector"
              label="انتخاب صفحه"
              value={selectedPageId}
              onChange={(e) => {
                const nextPageId = e.target.value as EditablePageGroup["id"];
                setSelectedPageId(nextPageId);
                const nextPage = pages.find((p) => p.id === nextPageId);
                if (nextPage?.sections[0]) {
                  setSelectedSectionId(nextPage.sections[0].id);
                }
              }}
            >
              {pages.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.label}
                </option>
              ))}
            </SelectField>

            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-bold text-text-primary">بخش‌های صفحه</p>
              <ul className="flex flex-col gap-1.5">
                {activePage.sections.map((section) => {
                  const active = section.id === activeSection.id;
                  return (
                    <li
                      key={section.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-xs transition-colors",
                        active
                          ? "border-brand-primary/30 bg-surface-light font-bold text-brand-dark"
                          : "border-border-subtle bg-background/50 text-text-primary",
                      )}
                    >
                      <span className="truncate">{section.label}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedSectionId(section.id)}
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                          active
                            ? "bg-brand-primary text-white"
                            : "bg-white text-brand-primary hover:bg-brand-light",
                        )}
                      >
                        ویرایش
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </AdminFormSection>
      }
    />
  );
}
