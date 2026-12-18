"use client";

import { useMemo, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  StarIcon,
  TrashIcon,
} from "@/components/icons";
import { Can } from "@/components/admin/can";
import { TextAreaField } from "@/components/admin/ui/fields";
import {
  AdminListPage,
  type AdminTableColumn,
} from "@/components/admin/ui/list-page";
import { AdminModal } from "@/components/admin/ui/modal";
import type { AdminStatCardProps } from "@/components/admin/ui/stat-card";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { formatJalaliDate, toPersianDigits } from "@/lib/admin/format";
import {
  deleteReview,
  replyToReview,
  updateReviewStatus,
  useProductReviews,
  type ProductReviewRecord,
} from "@/lib/reviews/store";

const REVIEW_STATUS_OPTIONS = [
  { value: "pending", label: "در انتظار" },
  { value: "approved", label: "تأیید شده" },
  { value: "rejected", label: "رد شده" },
];

/**
 * Product reviews moderation page (`/admin/reviews` — D06 / A02).
 * Accessible to `super_admin` and `support`.
 */
export function AdminReviewsListView() {
  const toast = useToast();
  const { reviews } = useProductReviews();
  const [replyTarget, setReplyTarget] = useState<ProductReviewRecord | null>(null);
  const [replyText, setReplyText] = useState("");

  const stats = useMemo<AdminStatCardProps[]>(() => {
    const pending = reviews.filter((r) => r.status === "pending").length;
    const approved = reviews.filter((r) => r.status === "approved").length;
    const rejected = reviews.filter((r) => r.status === "rejected").length;
    return [
      {
        title: "کل نظرات",
        value: reviews.length,
        growthPercent: 8,
        progress: 100,
        tone: "primary",
        icon: <StarIcon className="h-5 w-5" />,
      },
      {
        title: "در انتظار تأیید",
        value: pending,
        growthPercent: 0,
        progress: Math.round((pending / Math.max(reviews.length, 1)) * 100),
        tone: "warning",
        icon: <StarIcon className="h-5 w-5" />,
      },
      {
        title: "تأیید شده",
        value: approved,
        growthPercent: 12,
        progress: Math.round((approved / Math.max(reviews.length, 1)) * 100),
        tone: "dark",
        icon: <CheckIcon className="h-5 w-5" />,
      },
      {
        title: "رد شده",
        value: rejected,
        growthPercent: 0,
        progress: Math.round((rejected / Math.max(reviews.length, 1)) * 100),
        tone: "rose",
        icon: <CloseIcon className="h-5 w-5" />,
      },
    ];
  }, [reviews]);

  const columns = useMemo<AdminTableColumn<ProductReviewRecord>[]>(
    () => [
      {
        key: "product",
        header: "محصول / نظر",
        cell: (item) => (
          <div className="min-w-[220px] max-w-sm">
            <p className="font-bold text-brand-dark">{item.productName}</p>
            <p className="mt-1 line-clamp-2 text-xs text-text-muted">{item.comment}</p>
            {item.adminReply && (
              <p className="mt-1 text-[11px] font-bold text-brand-primary">
                پاسخ: {item.adminReply}
              </p>
            )}
          </div>
        ),
      },
      {
        key: "rating",
        header: "امتیاز",
        cell: (item) => (
          <span className="inline-flex items-center gap-1 whitespace-nowrap font-bold tabular-nums text-warning-text">
            <StarIcon filled className="h-3.5 w-3.5 text-amber-400" />
            {toPersianDigits(item.rating)} از ۵
          </span>
        ),
      },
      {
        key: "customer",
        header: "مشتری",
        cell: (item) => (
          <div className="whitespace-nowrap">
            <p className="font-bold text-text-primary">{item.authorName}</p>
            <p dir="ltr" className="text-end text-[11px] tabular-nums text-text-muted sm:text-start">
              {toPersianDigits(item.customerMobile)}
            </p>
          </div>
        ),
      },
      {
        key: "date",
        header: "تاریخ",
        cell: (item) => (
          <span className="whitespace-nowrap tabular-nums text-text-muted">
            {formatJalaliDate(item.createdAt)}
          </span>
        ),
      },
      {
        key: "status",
        header: "وضعیت",
        cell: (item) => <StatusBadge status={item.status} size="xs" />,
      },
    ],
    [],
  );

  const handleSaveReply = () => {
    if (!replyTarget) return;
    replyToReview(replyTarget.id, replyText);
    toast.success("پاسخ ادمین ثبت شد.");
    setReplyTarget(null);
    setReplyText("");
  };

  return (
    <>
      <AdminListPage<ProductReviewRecord>
        title="نظرات خریداران"
        subtitle="مدیریت، تأیید، رد، پاسخگویی و حذف نظرات تأییدشده‌ی مشتریان"
        breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "نظرات" }]}
        stats={stats}
        listTitle="فهرست نظرات"
        items={reviews}
        columns={columns}
        getRowKey={(item) => item.id}
        getSearchText={(item) =>
          `${item.productName} ${item.authorName} ${item.customerMobile} ${item.comment}`
        }
        getStatus={(item) => item.status}
        statusOptions={REVIEW_STATUS_OPTIONS}
        searchPlaceholder="جستجو در نظرات..."
        renderActions={(item) => (
          <Can permission="reviews.edit">
            <div className="inline-flex items-center gap-1.5">
              {item.status !== "approved" && (
                <Button
                  type="button"
                  size="xs"
                  onClick={() => {
                    updateReviewStatus(item.id, "approved");
                    toast.success("نظر تأیید و در فروشگاه منتشر شد.");
                  }}
                >
                  تأیید
                </Button>
              )}
              {item.status !== "rejected" && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    updateReviewStatus(item.id, "rejected");
                    toast.info("نظر رد شد.");
                  }}
                >
                  رد
                </Button>
              )}
              <Button
                type="button"
                variant="surface"
                size="xs"
                onClick={() => {
                  setReplyTarget(item);
                  setReplyText(item.adminReply ?? "");
                }}
              >
                پاسخ
              </Button>
              <button
                type="button"
                onClick={() => {
                  deleteReview(item.id);
                  toast.success("نظر حذف شد.");
                }}
                aria-label="حذف نظر"
                className="flex h-8 w-8 items-center justify-center rounded-full text-rose-text hover:bg-rose-soft cursor-pointer"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </Can>
        )}
        pageSize={8}
        emptyTitle="نظری یافت نشد"
      />

      <AdminModal
        open={replyTarget !== null}
        onClose={() => setReplyTarget(null)}
        title={`پاسخ به نظر «${replyTarget?.authorName ?? ""}»`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setReplyTarget(null)}>
              انصراف
            </Button>
            <Button size="sm" onClick={handleSaveReply}>
              ثبت پاسخ
            </Button>
          </>
        }
      >
        <TextAreaField
          id="admin-review-reply"
          label="متن پاسخ فروشگاه"
          rows={4}
          placeholder="پاسخ محترمانه و دقیق فروشگاه الماس اخوان…"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
        />
      </AdminModal>
    </>
  );
}
