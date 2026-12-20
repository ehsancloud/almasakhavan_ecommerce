"use client";

import { useState } from "react";
import { EditIcon, PlusIcon, ShieldCheckIcon } from "@/components/icons";
import {
  AdminCard,
  PasswordField,
  SelectField,
  TextField,
} from "@/components/admin/ui/fields";
import { AdminModal } from "@/components/admin/ui/modal";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { toPersianDigits } from "@/lib/admin/format";
import { ROLE_LABELS } from "@/lib/admin/permissions";
import {
  DEFAULT_PANEL_ADMINS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type PanelAdminRecord,
} from "@/lib/admin/settings-store";
import type { AdminRole } from "@/lib/admin/types";
import { toCanonicalMobile } from "@/lib/mobile";
import { IS_LIVE_API } from "@/config/env";
import {
  fireLive,
  isBackendId,
  liveCreateAdmin,
  liveUpdateAdmin,
} from "@/lib/live-mutations";

const ROLE_CARDS: { role: AdminRole; description: string }[] = [
  {
    role: "super_admin",
    description: "دسترسی کامل به تنظیمات، سفارشات و کاربران",
  },
  {
    role: "writer",
    description: "مدیریت نوشته‌ها و محتوای سایت",
  },
  {
    role: "support",
    description: "مشاهده سفارش‌ها و پاسخگویی به مشتریان",
  },
];

/**
 * 5. Panel admins & role permissions view (`super_admin` only).
 */
export function AdminUsersSettingsView() {
  const toast = useToast();
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.admins,
    DEFAULT_PANEL_ADMINS,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PanelAdminRecord | null>(null);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [role, setRole] = useState<AdminRole>("writer");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [formError, setFormError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setFullName("");
    setMobile("");
    setRole("writer");
    setPassword("");
    setStatus("active");
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (admin: PanelAdminRecord) => {
    setEditing(admin);
    setFullName(admin.fullName);
    setMobile(admin.mobile);
    setRole(admin.role);
    setPassword("");
    setStatus(admin.status);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveAdmin = () => {
    if (!fullName.trim()) {
      setFormError("نام کاربر الزامی است.");
      return;
    }
    const canonical = toCanonicalMobile(mobile);
    if (!canonical) {
      setFormError("شماره همراه معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).");
      return;
    }
    if (!editing && password.trim().length < 6) {
      setFormError("رمز عبور برای مدیر جدید باید حداقل ۶ کاراکتر باشد.");
      return;
    }

    if (editing) {
      const next = store.value.map((row) =>
        row.id === editing.id
          ? { ...row, fullName: fullName.trim(), mobile: canonical, role, status }
          : row,
      );
      store.save(next);
      if (IS_LIVE_API && isBackendId(editing.id) && password.trim()) {
        fireLive(
          "admin password update",
          liveUpdateAdmin(editing.id, {
            fullName: fullName.trim(),
            role,
            status,
            password: password.trim(),
          }),
        );
      }
      toast.success(`اطلاعات «${fullName.trim()}» به‌روزرسانی شد.`);
    } else {
      const next: PanelAdminRecord = {
        id: `adm-${Date.now().toString(36)}`,
        fullName: fullName.trim(),
        mobile: canonical,
        role,
        lastLogin: "هنوز وارد نشده",
        status,
      };
      store.save([next, ...store.value]);
      if (IS_LIVE_API) {
        fireLive(
          "admin create",
          liveCreateAdmin({
            fullName: next.fullName,
            mobile: canonical,
            role,
            password: password.trim(),
          }).then((created) => {
            store.save(
              store.readFresh().map((row) =>
                row.id === next.id ? { ...created, status } : row,
              ),
            );
          }),
        );
      }
      toast.success(`مدیر جدید «${fullName.trim()}» افزوده شد.`);
    }
    setModalOpen(false);
  };

  return (
    <>
      <div className="flex flex-col gap-5 sm:gap-6">
        <AdminPageHeader
          title="مدیران و دسترسی"
          subtitle="مدیریت حساب‌های مدیران پنل و بررسی سطح دسترسی هر نقش"
          breadcrumbItems={[
            { label: "داشبورد", href: "/admin" },
            { label: "تنظیمات سایت", href: "/admin/settings" },
            { label: "مدیران و دسترسی" },
          ]}
          action={
            <Button
              size="md"
              onClick={openCreate}
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              افزودن مدیر
            </Button>
          }
        />

        <AdminCard
          title="مدیران پنل"
          subtitle="فهرست کاربران مجاز برای ورود به پنل مدیریت سایت"
          bodyClassName="p-0 sm:p-0"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-start text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted sm:text-xs">
                  <th scope="col" className="px-5 py-3 text-start font-bold">
                    نام کاربر
                  </th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">
                    نقش
                  </th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">
                    شماره همراه
                  </th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">
                    آخرین ورود
                  </th>
                  <th scope="col" className="px-5 py-3 text-start font-bold">
                    وضعیت
                  </th>
                  <th scope="col" className="px-5 py-3 text-end font-bold">
                    عملیات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {store.value.map((admin) => (
                  <tr
                    key={admin.id}
                    className="transition-colors hover:bg-background/60"
                  >
                    <td className="px-5 py-3.5 font-bold text-brand-dark">
                      {admin.fullName}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
                        {ROLE_LABELS[admin.role]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span dir="ltr" className="tabular-nums text-text-primary">
                        {toPersianDigits(admin.mobile)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-text-muted">
                      {admin.lastLogin}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={admin.status} size="xs" />
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      <Button
                        type="button"
                        variant="surface"
                        size="xs"
                        onClick={() => openEdit(admin)}
                        startIcon={<EditIcon className="h-3.5 w-3.5" />}
                      >
                        ویرایش
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>

        <AdminCard
          title="سطوح دسترسی"
          subtitle="شرح خلاصه اختیارات هر یک از نقش‌های سه‌گانه‌ی پنل"
        >
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {ROLE_CARDS.map((item) => (
              <div
                key={item.role}
                className="flex flex-col gap-2 rounded-2xl border border-border-subtle bg-background/60 p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
                    <ShieldCheckIcon className="h-4.5 w-4.5" />
                  </span>
                  <h3 className="text-sm font-bold text-brand-dark">
                    {ROLE_LABELS[item.role]}
                  </h3>
                </div>
                <p className="text-xs leading-6 text-text-muted">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </AdminCard>
      </div>

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "ویرایش مدیر" : "افزودن مدیر جدید"}
        description="اطلاعات حساب کاربری و نقش مدیر را مشخص کنید."
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              انصراف
            </Button>
            <Button size="sm" onClick={handleSaveAdmin}>
              ذخیره تغییرات
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <TextField
            id="admin-user-name"
            label="نام"
            required
            placeholder="مثال: علی محمدی"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setFormError(null);
            }}
          />

          <TextField
            id="admin-user-mobile"
            label="شماره همراه"
            required
            dir="ltr"
            placeholder="09123456789"
            value={mobile}
            onChange={(e) => {
              setMobile(e.target.value);
              setFormError(null);
            }}
            className="[&_input]:text-start [&_input]:tabular-nums"
          />

          <SelectField
            id="admin-user-role"
            label="نقش"
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
          >
            <option value="super_admin">مدیر کل</option>
            <option value="writer">نویسنده</option>
            <option value="support">پشتیبان</option>
            <option value="pos_manager">مدیر حضوری</option>
          </SelectField>

          <PasswordField
            id="admin-user-password"
            label={editing ? "رمز جدید (اختیاری)" : "رمز"}
            required={!editing}
            dir="ltr"
            placeholder="••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setFormError(null);
            }}
            className="[&_input]:text-start"
          />

          <SelectField
            id="admin-user-status"
            label="وضعیت"
            value={status}
            onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
          >
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </SelectField>

          {formError && (
            <p role="alert" className="text-xs font-bold text-rose-text">
              {formError}
            </p>
          )}
        </div>
      </AdminModal>
    </>
  );
}
