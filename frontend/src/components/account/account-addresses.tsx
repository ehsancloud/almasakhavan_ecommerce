"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveAddresses,
  liveCreateAddress,
  liveDeleteAddress,
  liveUpdateAddress,
  type LiveAddress,
} from "@/lib/live-mutations";

const STORAGE_KEY = "almasakhavan_account_addresses_v1";
const EMPTY: Omit<LiveAddress, "id"> = {
  title: "",
  province: "",
  city: "",
  fullAddress: "",
  postalCode: "",
  receiverName: "",
  receiverMobile: "",
  isDefault: false,
};

/** Address book: live CRUD against `/me/addresses`, localStorage in mock mode. */
export function AccountAddresses() {
  const [addresses, setAddresses] = useState<LiveAddress[]>([]);
  const [form, setForm] = useState<Omit<LiveAddress, "id">>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (IS_LIVE_API) {
      fetchLiveAddresses()
        .then(setAddresses)
        .catch(() => setAddresses([]));
      return;
    }
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) as LiveAddress[]) : [];
      })
      .then((items) => {
        if (!cancelled) setAddresses(items);
      })
      .catch(() => {
        if (!cancelled) setAddresses([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persistMock = (next: LiveAddress[]) => {
    setAddresses(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      if (IS_LIVE_API) {
        if (editingId) {
          const saved = await liveUpdateAddress(editingId, form);
          setAddresses((prev) =>
            prev.map((a) => (a.id === editingId ? saved : a)),
          );
        } else {
          const created = await liveCreateAddress(form);
          setAddresses((prev) => [created, ...prev]);
        }
      } else if (editingId) {
        persistMock(
          addresses.map((a) => (a.id === editingId ? { ...form, id: a.id } : a)),
        );
      } else {
        persistMock([{ ...form, id: `addr-${Date.now()}` }, ...addresses]);
      }
      setForm(EMPTY);
      setEditingId(null);
    } catch {
      setError("ذخیره نشانی انجام نشد. اطلاعات را بررسی کنید.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (IS_LIVE_API) await liveDeleteAddress(id);
      const next = addresses.filter((a) => a.id !== id);
      if (IS_LIVE_API) setAddresses(next);
      else persistMock(next);
    } catch {
      setError("حذف نشانی انجام نشد.");
    }
  };

  const field =
    "h-10 rounded-xl border border-border-subtle bg-background/60 px-3 text-xs font-bold text-text-primary focus:border-brand-primary focus:outline-none";

  return (
    <section
      aria-labelledby="account-addresses-title"
      className="flex flex-col gap-3 rounded-[24px] border border-border-subtle bg-surface-card p-5 shadow-card"
    >
      <h2 id="account-addresses-title" className="text-sm font-bold text-brand-dark">
        دفتر نشانی‌ها
      </h2>
      {addresses.length === 0 ? (
        <p className="text-xs text-text-muted">هنوز نشانی ثبت نشده است.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {addresses.map((address) => (
            <li
              key={address.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle px-4 py-3"
            >
              <div className="text-xs leading-6 text-text-primary">
                <span className="font-bold text-brand-dark">
                  {address.title || address.receiverName}
                </span>
                {" — "}
                {address.province}، {address.city}، {address.fullAddress}
                {address.isDefault ? " (پیش‌فرض)" : ""}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingId(address.id);
                    setForm({ ...address });
                  }}
                >
                  ویرایش
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleDelete(address.id)}
                >
                  حذف
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input className={field} placeholder="عنوان (خانه)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input className={field} placeholder="نام گیرنده" required value={form.receiverName} onChange={(e) => setForm({ ...form, receiverName: e.target.value })} />
        <input className={field} placeholder="موبایل گیرنده" required dir="ltr" value={form.receiverMobile} onChange={(e) => setForm({ ...form, receiverMobile: e.target.value })} />
        <input className={field} placeholder="استان" required value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} />
        <input className={field} placeholder="شهر" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        <input className={field} placeholder="کد پستی ۱۰ رقمی" required dir="ltr" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
        <input className={`${field} sm:col-span-2`} placeholder="نشانی کامل" required value={form.fullAddress} onChange={(e) => setForm({ ...form, fullAddress: e.target.value })} />
        <label className="flex items-center gap-2 text-xs font-bold text-text-primary">
          <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />
          نشانی پیش‌فرض
        </label>
        <Button type="submit" size="sm">
          {editingId ? "ذخیره تغییرات" : "افزودن نشانی"}
        </Button>
        {error && (
          <p role="alert" className="text-xs font-bold text-rose-text sm:col-span-2">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
