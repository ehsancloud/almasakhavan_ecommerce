"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { WalletIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { IS_LIVE_API } from "@/config/env";
import { formatPrice, toEnglishDigits, toPersianDigits } from "@/lib/format";
import {
  fetchLiveWallet,
  startLiveWalletDeposit,
  type LiveWallet,
} from "@/lib/live-api";

const PRESET_AMOUNTS = [100_000, 200_000, 500_000, 1_000_000];

const TX_LABELS: Record<string, string> = {
  DEPOSIT: "شارژ کیف پول",
  PAYMENT: "پرداخت سفارش",
  REFUND: "بازگشت مبلغ سفارش",
  ADJUSTMENT: "اصلاح موجودی",
};
const TX_STATUS_LABELS: Record<string, string> = {
  PENDING: "در انتظار پرداخت",
  COMPLETED: "انجام‌شده",
  FAILED: "ناموفق",
};

/** Customer wallet: live balance, gateway deposit, and ledger history. */
export function AccountWalletContent() {
  const searchParams = useSearchParams();
  const depositResult = searchParams.get("deposit");
  const [wallet, setWallet] = useState<LiveWallet | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveWallet()
      .then((w) => { if (!cancelled) setWallet(w); })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "دریافت موجودی کیف پول انجام نشد.");
        }
      });
    return () => { cancelled = true; };
  }, []);

  const amount = Number(toEnglishDigits(amountText).replace(/\D/g, "")) || 0;

  const handleDeposit = async () => {
    if (busy) return;
    if (amount < 1_000) {
      setMessage("مبلغ شارژ باید حداقل ۱٬۰۰۰ تومان باشد.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await startLiveWalletDeposit(amount);
      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
      } else {
        setMessage("اتصال به درگاه پرداخت برقرار نشد. لطفاً دوباره تلاش کنید.");
        setBusy(false);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "شروع پرداخت انجام نشد.");
      setBusy(false);
    }
  };

  return (
    <AccountShell>
      <section aria-labelledby="wallet-title" className="flex flex-col gap-4">
        <h2 id="wallet-title" className="sr-only">کیف پول</h2>

        {depositResult === "paid" && (
          <p role="status" className="rounded-2xl bg-brand-light/70 px-4 py-3 text-xs font-bold text-brand-dark">
            کیف پول شما با موفقیت شارژ شد.
          </p>
        )}
        {depositResult === "failed" && (
          <p role="alert" className="rounded-2xl bg-rose-soft px-4 py-3 text-xs font-bold text-rose-text">
            شارژ کیف پول انجام نشد؛ مبلغی از حساب شما کم نشده است. دوباره تلاش کنید.
          </p>
        )}
        {depositResult === "canceled" && (
          <p role="status" className="rounded-2xl bg-warning-soft px-4 py-3 text-xs font-bold text-warning-text">
            پرداخت شارژ کیف پول لغو شد.
          </p>
        )}

        {!IS_LIVE_API ? (
          <div className="rounded-[24px] border border-border-subtle bg-white p-6 text-center shadow-card">
            <p className="text-sm font-bold text-brand-dark">کیف پول در حالت نمایشی فعال نیست.</p>
            <p className="mt-1 text-xs text-text-muted">
              موجودی و شارژ کیف پول پس از اتصال به سرور در این بخش نمایش داده می‌شود.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-4 rounded-[24px] border border-border-subtle bg-white p-5 shadow-card sm:p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
                <WalletIcon className="h-6 w-6" />
              </span>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-text-muted">موجودی کیف پول</span>
                <span className="text-2xl font-bold tabular-nums text-brand-dark">
                  {wallet ? `${formatPrice(wallet.balance)} تومان` : loadError ? "—" : "…"}
                </span>
                {loadError && <span className="text-[11px] font-bold text-rose-text">{loadError}</span>}
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-[24px] border border-border-subtle bg-white p-5 shadow-card sm:p-6">
              <h3 className="text-sm font-bold text-brand-dark">شارژ کیف پول</h3>
              <div className="flex flex-wrap gap-2">
                {PRESET_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountText(String(preset))}
                    className="min-h-10 rounded-full border border-border-subtle bg-background/60 px-4 text-xs font-bold tabular-nums text-text-primary transition-colors hover:border-brand-primary hover:text-brand-dark"
                  >
                    {formatPrice(preset)} تومان
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="مبلغ دلخواه (تومان)"
                  aria-label="مبلغ شارژ کیف پول به تومان"
                  className="h-11 flex-1 rounded-xl border border-border-subtle bg-white px-3 text-sm tabular-nums outline-none focus:border-brand-primary"
                />
                <Button type="button" size="sm" isLoading={busy} onClick={handleDeposit}>
                  پرداخت و شارژ
                </Button>
              </div>
              {amount > 0 && (
                <p className="text-[11px] tabular-nums text-text-muted">
                  مبلغ انتخابی: {formatPrice(amount)} تومان — پرداخت از درگاه امن زرین‌پال انجام می‌شود و
                  موجودی فقط پس از تأیید درگاه افزایش می‌یابد.
                </p>
              )}
              {message && <p role="alert" className="text-xs font-bold text-rose-text">{message}</p>}
            </div>

            <div className="flex flex-col gap-3 rounded-[24px] border border-border-subtle bg-white p-5 shadow-card sm:p-6">
              <h3 className="text-sm font-bold text-brand-dark">گردش کیف پول</h3>
              {!wallet ? (
                <p className="text-xs text-text-muted">{loadError ?? "در حال دریافت گردش کیف پول…"}</p>
              ) : wallet.transactions.length === 0 ? (
                <p className="text-xs text-text-muted">هنوز تراکنشی در کیف پول شما ثبت نشده است.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border-subtle">
                  {wallet.transactions.map((tx) => (
                    <li key={tx.id} className="flex items-center justify-between gap-3 py-3">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-xs font-bold text-text-primary">
                          {tx.description || TX_LABELS[tx.type] || tx.type}
                        </span>
                        <span className="text-[11px] tabular-nums text-text-muted">
                          {TX_STATUS_LABELS[tx.status] ?? tx.status}
                          {tx.createdAt
                            ? ` · ${toPersianDigits(new Date(tx.createdAt).toLocaleDateString("fa-IR"))}`
                            : ""}
                          {` · موجودی پس از تراکنش: ${formatPrice(tx.balanceAfter)} تومان`}
                        </span>
                      </span>
                      <span
                        dir="ltr"
                        className={`shrink-0 text-sm font-bold tabular-nums ${
                          tx.amount >= 0 ? "text-brand-primary" : "text-rose-text"
                        }`}
                      >
                        {tx.amount >= 0 ? "+" : "−"}{formatPrice(Math.abs(tx.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </section>
    </AccountShell>
  );
}
