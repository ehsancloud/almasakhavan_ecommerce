"use client";

import { useState } from "react";
import { EditIcon, InfoIcon } from "@/components/icons";
import { SelectField, TextField } from "@/components/admin/ui/fields";
import { AdminFormPage, AdminFormSection } from "@/components/admin/ui/form-page";
import { AdminModal } from "@/components/admin/ui/modal";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_SOCIAL_LINKS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type SocialLinkItem,
} from "@/lib/admin/settings-store";

/**
 * 4. Social media links settings (`super_admin` only).
 */
export function AdminSocialSettingsView() {
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.social,
    DEFAULT_SOCIAL_LINKS,
  );
  const [draft, setDraft] = useState<SocialLinkItem[] | null>(null);
  const links = draft ?? store.value;
  const [editing, setEditing] = useState<SocialLinkItem | null>(null);
  const [modalUrl, setModalUrl] = useState("");
  const [modalStatus, setModalStatus] = useState<"active" | "inactive">("active");
  const [isSaving, setIsSaving] = useState(false);

  const openEditModal = (item: SocialLinkItem) => {
    setEditing(item);
    setModalUrl(item.url);
    setModalStatus(item.status);
  };

  const applyModalEdit = () => {
    if (!editing) return;
    setDraft((prev) =>
      (prev ?? store.value).map((item) =>
        item.id === editing.id
          ? { ...item, url: modalUrl.trim(), status: modalStatus }
          : item,
      ),
    );
    setEditing(null);
  };

  const handleSubmit = async () => {
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    store.save(links);
    setDraft(null);
    setIsSaving(false);
    return "لینک‌های شبکه‌های اجتماعی ذخیره شد.";
  };

  return (
    <>
      <AdminFormPage
        formId="settings-social-form"
        title="شبکه‌های اجتماعی"
        subtitle="مدیریت آدرس و وضعیت نمایش شبکه‌های اجتماعی در سایت"
        breadcrumbItems={[
          { label: "داشبورد", href: "/admin" },
          { label: "تنظیمات سایت", href: "/admin/settings" },
          { label: "شبکه‌های اجتماعی" },
        ]}
        isSaving={isSaving}
        onSubmit={handleSubmit}
        mainContent={
          <AdminFormSection
            title="راه‌های ارتباطی در سایت"
            subtitle="آدرس صفحات رسمی اینستاگرام، تلگرام و واتساپ فروشگاه"
          >
            <div className="flex flex-col gap-3">
              {links.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-background/50 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3 sm:w-36 shrink-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-xs font-bold text-brand-dark">
                      {item.code}
                    </span>
                    <span className="text-sm font-bold text-brand-dark">
                      {item.label}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <input
                      type="url"
                      dir="ltr"
                      aria-label={`آدرس ${item.label}`}
                      value={item.url}
                      onChange={(e) =>
                        setDraft((prev) =>
                          (prev ?? store.value).map((row) =>
                            row.id === item.id ? { ...row, url: e.target.value } : row,
                          ),
                        )
                      }
                      className="h-10 w-full rounded-xl border border-border-subtle bg-white px-3 text-start font-mono text-xs text-text-primary focus:border-brand-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2.5 sm:justify-end">
                    <StatusBadge status={item.status} size="xs" />
                    <Button
                      type="button"
                      variant="surface"
                      size="xs"
                      onClick={() => openEditModal(item)}
                      startIcon={<EditIcon className="h-3.5 w-3.5" />}
                    >
                      ویرایش
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </AdminFormSection>
        }
        sideContent={
          <AdminFormSection title="اطلاع‌رسانی">
            <div className="flex items-start gap-2.5 rounded-2xl bg-surface-light p-3.5 text-xs leading-6 text-brand-dark">
              <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              <p>لینک‌های فعال در پاورقی و بخش تماس سایت نمایش داده می‌شوند.</p>
            </div>
          </AdminFormSection>
        }
      />

      <AdminModal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `ویرایش ${editing.label}` : "ویرایش شبکه اجتماعی"}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
              انصراف
            </Button>
            <Button size="sm" onClick={applyModalEdit}>
              اعمال تغییرات
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <TextField
            id="social-modal-url"
            label="آدرس صفحه"
            dir="ltr"
            value={modalUrl}
            onChange={(e) => setModalUrl(e.target.value)}
            className="[&_input]:text-start [&_input]:font-mono"
          />
          <SelectField
            id="social-modal-status"
            label="وضعیت"
            value={modalStatus}
            onChange={(e) =>
              setModalStatus(e.target.value as "active" | "inactive")
            }
          >
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </SelectField>
        </div>
      </AdminModal>
    </>
  );
}
