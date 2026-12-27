"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  CheckIcon,
  EditIcon,
  InfoIcon,
  RefreshIcon,
  SendIcon,
} from "@/components/icons";
import {
  PasswordField,
  SelectField,
  TextAreaField,
  TextField,
  ToggleField,
} from "@/components/admin/ui/fields";
import { AdminFormPage, AdminFormSection } from "@/components/admin/ui/form-page";
import { AdminModal } from "@/components/admin/ui/modal";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { formatAdminNumber, formatJalaliDateTime, toPersianDigits } from "@/lib/admin/format";
import { toCanonicalMobile } from "@/lib/mobile";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveSmsLogs,
  fetchLiveSmsSettings,
  liveSaveSmsSettings,
  liveSendSmsTest,
  type LiveSmsLogEntry,
  type LiveSmsSettings,
} from "@/lib/live-mutations";
import {
  countSmsSegments,
  interpolateSmsText,
  resetSmsTemplate,
  saveSmsConfig,
  saveSmsTemplate,
  smsProvider,
  useSmsConfig,
  useSmsLog,
  useSmsTemplates,
  validateSmsTemplate,
  type SmsProviderConfig,
  type SmsTemplateRecord,
} from "@/lib/sms/provider";

/**
 * Site Admin SMS Provider & Templates settings (`/admin/settings/sms` — D09, D14, A04).
 * Restricted strictly to `super_admin`. Templates saved here propagate live to
 * `/in-store/checks`, `/in-store/settings`, `/wholesale`, checkout, and auth flows.
 */
export function AdminSmsSettingsView() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const { config } = useSmsConfig();
  const { templates } = useSmsTemplates();
  const { logs } = useSmsLog();
  // Live mode: server SMS log (OTP + notifications), not browser-local.
  const [serverLogs, setServerLogs] = useState<LiveSmsLogEntry[] | null>(null);
  const [serverLogTotal, setServerLogTotal] = useState(0);
  const [serverLogError, setServerLogError] = useState<string | null>(null);
  const [isLoadingServerLogs, setIsLoadingServerLogs] = useState(false);

  const loadServerLogs = useCallback(async () => {
    if (!IS_LIVE_API) return;
    setIsLoadingServerLogs(true);
    try {
      const { entries, total } = await fetchLiveSmsLogs(50);
      setServerLogs(entries);
      setServerLogTotal(total);
      setServerLogError(null);
    } catch {
      setServerLogError("لاگ پیامک سرور بارگذاری نشد؛ دوباره تلاش کنید.");
    } finally {
      setIsLoadingServerLogs(false);
    }
  }, []);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveSmsLogs(50)
      .then(({ entries, total }) => {
        if (cancelled) return;
        setServerLogs(entries);
        setServerLogTotal(total);
        setServerLogError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setServerLogError("لاگ پیامک سرور بارگذاری نشد؛ دوباره تلاش کنید.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [configDraft, setConfigDraft] = useState<SmsProviderConfig | null>(null);
  const [liveSettings, setLiveSettings] = useState<LiveSmsSettings | null>(null);
  const [liveSettingsError, setLiveSettingsError] = useState<string | null>(null);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveSmsSettings()
      .then((settings) => {
        if (cancelled) return;
        setLiveSettings(settings);
        setLiveSettingsError(null);
      })
      .catch(() => {
        if (!cancelled) setLiveSettingsError("تنظیمات پیامک سرور بارگذاری نشد؛ دوباره تلاش کنید.");
      });
    return () => { cancelled = true; };
  }, []);
  const [testMobile, setTestMobile] = useState("09121234567");
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const requestedKey = searchParams.get("template");
  const [editingKey, setEditingKey] = useState<string | null>(requestedKey);
  const editingTemplate = useMemo(
    () => (editingKey ? templates.find((t) => t.key === editingKey) ?? null : null),
    [editingKey, templates],
  );
  const [tplBody, setTplBody] = useState("");
  const [tplActive, setTplActive] = useState(true);
  const [tplError, setTplError] = useState<string | null>(null);
  const [initializedForKey, setInitializedForKey] = useState<string | null>(null);

  if (editingTemplate && initializedForKey !== editingTemplate.key) {
    setInitializedForKey(editingTemplate.key);
    setTplBody(editingTemplate.body);
    setTplActive(editingTemplate.active);
    setTplError(null);
  }

  const serverConfig: SmsProviderConfig | null = liveSettings
    ? {
        provider: liveSettings.provider,
        apiKey: "",
        senderNumber: liveSettings.lineNumber,
        otpPatternCode: liveSettings.otpPatternCode,
        baseUrl: liveSettings.baseUrl,
        numberFormat: liveSettings.numberFormat,
      }
    : null;
  const form = configDraft ?? serverConfig ?? config;
  const farazAwaitingKey =
    form.provider === "faraz" && !form.apiKey.trim() && !(liveSettings?.hasApiKey);

  const openEditor = (tpl: SmsTemplateRecord) => {
    setEditingKey(tpl.key);
    setInitializedForKey(tpl.key);
    setTplBody(tpl.body);
    setTplActive(tpl.active);
    setTplError(null);
  };

  const closeEditor = () => {
    setEditingKey(null);
    setInitializedForKey(null);
    setTplError(null);
  };

  const handleSaveConfig = async () => {
    setIsSaving(true);
    try {
      if (IS_LIVE_API) {
        const saved = await liveSaveSmsSettings({
          provider: form.provider === "mock" ? "console" : form.provider,
          apiKey: form.apiKey.trim() || undefined,
          lineNumber: form.senderNumber.trim(),
          otpPatternCode: form.otpPatternCode.trim(),
          baseUrl: form.baseUrl.trim(),
          numberFormat: form.numberFormat,
        });
        setLiveSettings(saved);
        setConfigDraft(null);
        return saved.provider === "faraz" && !saved.hasApiKey
          ? "تنظیمات ذخیره شد؛ کلید API هنوز ثبت نشده و ارسال آزمایشی فعال است."
          : "تنظیمات پنل پیامک با موفقیت ذخیره شد و بدون نیاز به راه‌اندازی مجدد فعال است.";
      }
      await new Promise((resolve) => window.setTimeout(resolve, 200));
      saveSmsConfig({ ...form, apiKey: form.apiKey.trim(), senderNumber: form.senderNumber.trim() });
      setConfigDraft(null);
      return "تنظیمات پنل پیامک با موفقیت ذخیره شد.";
    } catch {
      toast.error("ذخیره تنظیمات پیامک ناموفق بود؛ مقادیر را بررسی و دوباره تلاش کنید.");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTest = async () => {
    const mobile = toCanonicalMobile(testMobile);
    if (!mobile) {
      toast.error("شماره موبایل آزمایشی معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).");
      return;
    }
    setIsSendingTest(true);
    try {
      const body = `پیامک آزمایشی از فروشگاه الماس اخوان (سرشماره ${form.senderNumber || "90008361"})`;
      if (IS_LIVE_API) {
        const ok = await liveSendSmsTest(mobile, body);
        toast.success(
          ok
            ? `پیامک آزمایشی از سرور به ${toPersianDigits(mobile)} ارسال و در لاگ سرور ثبت شد.`
            : "ارسال پیامک آزمایشی روی سرور ناموفق بود؛ لاگ سرور را بررسی کنید.",
        );
        await loadServerLogs();
      } else {
        await smsProvider.sendRaw({ to: mobile, body });
        toast.success(`پیامک آزمایشی به ${toPersianDigits(mobile)} ثبت شد (حالت Mock).`);
      }
    } catch {
      toast.error("ارسال پیامک آزمایشی انجام نشد.");
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleInsertVar = (varName: string) => {
    setTplBody((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}{${varName}}`);
    setTplError(null);
  };

  const handleSaveTemplate = () => {
    if (!editingTemplate) return;
    const err = validateSmsTemplate(
      tplBody,
      editingTemplate.allowedVars,
      editingTemplate.requiredVars,
    );
    if (err) {
      setTplError(err);
      return;
    }
    saveSmsTemplate(editingTemplate.key, {
      body: tplBody.trim(),
      active: tplActive,
    });
    toast.success(`قالب «${editingTemplate.title}» ذخیره شد و در تمام پنل‌ها فعال است.`);
    closeEditor();
  };

  const handleResetTemplate = () => {
    if (!editingTemplate) return;
    resetSmsTemplate(editingTemplate.key);
    setTplBody(editingTemplate.defaultBody);
    setTplActive(true);
    setTplError(null);
    toast.info(`متن قالب «${editingTemplate.title}» به حالت پیش‌فرض بازگشت.`);
  };

  const previewText = editingTemplate
    ? interpolateSmsText(tplBody, editingTemplate.sampleVars)
    : "";
  const segmentStats = countSmsSegments(previewText);

  return (
    <>
      <AdminFormPage
        formId="settings-sms-form"
        title="پیامک‌ها"
        subtitle="پیکربندی درگاه ارسال پیامک و مدیریت یکپارچه‌ی قالب پیامک‌های فروشگاه و پنل‌ها"
        breadcrumbItems={[
          { label: "داشبورد", href: "/admin" },
          { label: "تنظیمات سایت", href: "/admin/settings" },
          { label: "پیامک‌ها" },
        ]}
        isSaving={isSaving}
        onSubmit={handleSaveConfig}
        mainContent={
          <>
            <AdminFormSection
              title="پنل پیامک"
              subtitle="تنظیمات اتصال به سرویس‌دهنده‌ی پیامک (پشت رابط انتزاعی SmsProvider)"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SelectField
                  id="sms-provider"
                  label="ارائه‌دهنده پیامک"
                  value={form.provider}
                  onChange={(e) =>
                    setConfigDraft({
                      ...form,
                      provider: e.target.value as SmsProviderConfig["provider"],
                    })
                  }
                >
                  <option value="faraz">فراز اس‌ام‌اس (Faraz SMS)</option>
                  <option value="console">آزمایشی / کنسول (Console)</option>
                  <option value="http">HTTP عمومی</option>
                </SelectField>

                <TextField
                  id="sms-sender"
                  label="شماره‌ی فرستنده"
                  dir="ltr"
                  placeholder="90008361"
                  value={form.senderNumber}
                  onChange={(e) =>
                    setConfigDraft({ ...form, senderNumber: e.target.value })
                  }
                  className="[&_input]:text-start [&_input]:font-mono [&_input]:tabular-nums"
                />

                <div className="sm:col-span-2">
                  <PasswordField
                    id="sms-apikey"
                    label="کلید API پنل پیامک"
                    dir="ltr"
                    placeholder={
                      liveSettings?.hasApiKey
                        ? "کلید ذخیره شده است — برای تغییر، کلید جدید وارد کنید"
                        : "کلید API فراز اس‌ام‌اس را اینجا وارد کنید"
                    }
                    value={form.apiKey}
                    onChange={(e) =>
                      setConfigDraft({ ...form, apiKey: e.target.value })
                    }
                    className="[&_input]:text-start [&_input]:font-mono"
                  />
                </div>

                {form.provider === "faraz" && (
                  <>
                    <TextField
                      id="sms-pattern"
                      label="کد پترن کد تایید (OTP)"
                      dir="ltr"
                      placeholder="ybLWi0mcW8"
                      value={form.otpPatternCode}
                      onChange={(e) =>
                        setConfigDraft({ ...form, otpPatternCode: e.target.value })
                      }
                      className="[&_input]:text-start [&_input]:font-mono"
                    />
                    <SelectField
                      id="sms-number-format"
                      label="قالب اعداد"
                      value={form.numberFormat}
                      onChange={(e) =>
                        setConfigDraft({
                          ...form,
                          numberFormat: e.target.value as SmsProviderConfig["numberFormat"],
                        })
                      }
                    >
                      <option value="english">انگلیسی (english)</option>
                      <option value="persian">فارسی (persian)</option>
                    </SelectField>
                    <div className="sm:col-span-2">
                      <TextField
                        id="sms-base-url"
                        label="آدرس پایه وب‌سرویس"
                        dir="ltr"
                        placeholder="https://api.iranpayamak.com"
                        value={form.baseUrl}
                        onChange={(e) =>
                          setConfigDraft({ ...form, baseUrl: e.target.value })
                        }
                        className="[&_input]:text-start [&_input]:font-mono"
                      />
                    </div>
                  </>
                )}

                {liveSettingsError && (
                  <div role="alert" className="sm:col-span-2 flex items-start gap-2 rounded-2xl border border-rose-text/20 bg-rose-soft px-3.5 py-2.5 text-xs font-bold text-rose-text">
                    <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{liveSettingsError}</span>
                  </div>
                )}
                {farazAwaitingKey && (
                  <div role="alert" className="sm:col-span-2 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800">
                    <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>کلید API ثبت نشده؛ ارسال آزمایشی فعال است. کلید را وارد و ذخیره کنید تا ارسال واقعی فراز فعال شود.</span>
                  </div>
                )}

                <div className="sm:col-span-2 flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-brand-primary/30 bg-background/60 p-4">
                  <div className="min-w-[200px] flex-1">
                    <TextField
                      id="sms-test-mobile"
                      label="شماره‌ی گیرنده برای تست"
                      dir="ltr"
                      inputMode="tel"
                      placeholder="09121234567"
                      value={testMobile}
                      onChange={(e) => setTestMobile(e.target.value)}
                      className="[&_input]:text-start [&_input]:tabular-nums"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    isLoading={isSendingTest}
                    onClick={handleSendTest}
                    startIcon={<SendIcon className="h-4 w-4" />}
                  >
                    ارسال پیامک آزمایشی
                  </Button>
                </div>
              </div>
            </AdminFormSection>

            <AdminFormSection
              title="قالب پیامک‌ها"
              subtitle="این قالب‌ها تنها منبع حقیقت برای فروشگاه، پنل سایت و یادآوری چک در پنل حضوری هستند."
              bodyClassName="p-0 sm:p-0"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-start text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                      <th scope="col" className="px-4 py-3 text-start font-bold">عنوان قالب</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">رویداد</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">وضعیت</th>
                      <th scope="col" className="px-4 py-3 text-end font-bold">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {templates.map((tpl) => (
                      <tr key={tpl.key} className="hover:bg-background/40">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-brand-dark">{tpl.title}</p>
                          <p className="mt-0.5 line-clamp-1 max-w-[300px] text-[11px] text-text-muted">
                            {tpl.body}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-text-secondary">
                          {tpl.eventLabel}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge
                            status={tpl.active ? "active" : "inactive"}
                            size="xs"
                          />
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <Button
                            type="button"
                            variant="surface"
                            size="xs"
                            onClick={() => openEditor(tpl)}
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
            </AdminFormSection>
          </>
        }
        sideContent={
          <>
            <AdminFormSection title="نکته فنی">
              <div className="flex items-start gap-2 text-xs leading-6 text-text-muted">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                <p>
                  {IS_LIVE_API
                    ? "ارسال واقعی پیامک روی سرور انجام می‌شود و لاگ زیر ارسال‌های سرور (کد تأیید با کد ماسک‌شده و اطلاع‌رسانی‌ها) را نشان می‌دهد."
                    : "در حالت نمایشی همه‌ی پیامک‌ها از طریق رابط SmsProvider در لاگ آزمایشی همین مرورگر ذخیره می‌شوند."}
                </p>
              </div>
            </AdminFormSection>

            <AdminFormSection
              title={IS_LIVE_API ? "لاگ ارسال پیامک سرور" : "لاگ محلی پیامک‌های آزمایشی"}
              subtitle={
                IS_LIVE_API
                  ? `${formatAdminNumber(serverLogTotal)} ارسال ثبت‌شده روی سرور (کد تأیید ماسک‌شده)`
                  : `${formatAdminNumber(logs.length)} رکورد ثبت‌شده`
              }
            >
              {IS_LIVE_API ? (
                <>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-text-muted">
                      {isLoadingServerLogs
                        ? "در حال بارگذاری لاگ سرور…"
                        : serverLogs
                          ? `${formatAdminNumber(serverLogs.length)} رکورد اخیر`
                          : ""}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      isLoading={isLoadingServerLogs}
                      onClick={() => void loadServerLogs()}
                      startIcon={<RefreshIcon className="h-3.5 w-3.5" />}
                    >
                      تازه‌سازی
                    </Button>
                  </div>
                  {serverLogError ? (
                    <p role="alert" className="text-xs leading-6 text-rose-text">
                      {serverLogError}
                    </p>
                  ) : serverLogs && serverLogs.length === 0 ? (
                    <p className="text-xs leading-6 text-text-muted">
                      هنوز ارسالی روی سرور ثبت نشده است.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2.5">
                      {(serverLogs ?? []).slice(0, 10).map((entry) => (
                        <li
                          key={entry.id}
                          className="rounded-2xl border border-border-subtle bg-background/60 p-3 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2 text-text-muted">
                            <span dir="ltr" className="font-bold tabular-nums text-brand-dark">
                              {toPersianDigits(
                                entry.mobile.length > 4
                                  ? `${entry.mobile.slice(0, 4)}•••${entry.mobile.slice(-2)}`
                                  : entry.mobile,
                              )}
                            </span>
                            <span className="tabular-nums">
                              {formatJalaliDateTime(entry.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 leading-5 text-text-secondary">
                            {entry.text}
                          </p>
                          <p className="mt-1 text-[10px] text-text-muted">
                            {entry.templateKey ?? "ارسال مستقیم"} · {entry.provider} ·{" "}
                            {entry.status === "SENT"
                              ? "ارسال‌شده"
                              : entry.status === "FAILED"
                                ? "ناموفق"
                                : entry.status}
                            {entry.error ? ` · ${entry.error}` : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : logs.length === 0 ? (
                <p className="text-xs leading-6 text-text-muted">
                  هنوز پیامکی ثبت نشده است.
                </p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {logs.slice(0, 5).map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-2xl border border-border-subtle bg-background/60 p-3 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2 text-text-muted">
                        <span dir="ltr" className="font-bold tabular-nums text-brand-dark">
                          {toPersianDigits(entry.to)}
                        </span>
                        <span className="tabular-nums">
                          {formatJalaliDateTime(entry.sentAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 leading-5 text-text-secondary">
                        {entry.body}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </AdminFormSection>
          </>
        }
      />

      <AdminModal
        open={Boolean(editingTemplate)}
        onClose={closeEditor}
        title={editingTemplate ? `ویرایش قالب «${editingTemplate.title}»` : ""}
        description={editingTemplate?.eventLabel}
        size="lg"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetTemplate}
              startIcon={<RefreshIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به متن پیش‌فرض
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={closeEditor}>
                انصراف
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveTemplate}
                startIcon={<CheckIcon className="h-3.5 w-3.5" />}
              >
                ذخیره قالب
              </Button>
            </div>
          </div>
        }
      >
        {editingTemplate && (
          <div className="flex flex-col gap-4">
            <ToggleField
              id="tpl-active"
              label="قالب فعال باشد"
              description="در صورت غیرفعال شدن، پیامک این رویداد ارسال نخواهد شد."
              checked={tplActive}
              onChange={setTplActive}
            />

            <div>
              <span className="mb-2 block text-xs font-bold text-text-secondary">
                متغیرهای قابل‌درج (کلیک برای افزودن به انتهای متن)
              </span>
              <div className="flex flex-wrap gap-2">
                {editingTemplate.allowedVars.map((v) => {
                  const isRequired = editingTemplate.requiredVars.includes(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleInsertVar(v)}
                      className="rounded-full border border-brand-primary/25 bg-surface-light px-3 py-1 font-mono text-[11px] font-bold text-brand-dark transition-colors hover:bg-brand-light cursor-pointer"
                    >
                      {`{${v}}`}
                      {isRequired && " *"}
                    </button>
                  );
                })}
              </div>
            </div>

            <TextAreaField
              id="tpl-body"
              label="متن پیامک"
              required
              rows={4}
              value={tplBody}
              onChange={(e) => {
                setTplBody(e.target.value);
                if (tplError) setTplError(null);
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted tabular-nums">
              <span>
                طول متن پس از جایگذاری:{" "}
                <strong className="text-brand-dark">
                  {formatAdminNumber(segmentStats.chars)} کاراکتر
                </strong>
              </span>
              <span>
                تعداد بخش پیامک:{" "}
                <strong className="text-brand-dark">
                  {formatAdminNumber(segmentStats.segments)} پیامک
                </strong>{" "}
                ({segmentStats.isUnicode ? "یونیکد فارسی" : "لاتین"})
              </span>
            </div>

            {tplError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-rose-text/20 bg-rose-soft px-3.5 py-2.5 text-xs font-bold text-rose-text"
              >
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{tplError}</span>
              </div>
            )}

            <div className="rounded-2xl border border-border-subtle bg-background/70 p-4">
              <p className="mb-1 text-[11px] font-bold text-text-muted">
                پیش‌نمایش با داده‌ی نمونه:
              </p>
              <p className="text-xs leading-6 text-brand-dark">{previewText}</p>
            </div>
          </div>
        )}
      </AdminModal>
    </>
  );
}
