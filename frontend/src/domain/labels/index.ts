import {
  STATUS_MAP,
  STATUS_SEMANTIC_STYLES,
  resolveStatus,
} from "@/lib/admin/status";
import type {
  DomainAdminRole,
  DomainCheckType,
  DomainStockMovementType,
} from "@/domain/enums";

/**
 * Single source of truth for Persian enum labels and Badge semantic variants (`src/domain/labels`).
 * Reuses existing `STATUS_MAP` / `STATUS_SEMANTIC_STYLES` without duplicating colors.
 */
export { STATUS_MAP, STATUS_SEMANTIC_STYLES, resolveStatus };

export const ROLE_LABELS_FA: Record<DomainAdminRole, string> = {
  super_admin: "مدیر کل",
  writer: "نویسنده",
  support: "پشتیبان",
  pos_manager: "مدیر حضوری",
};

export const CHECK_TYPE_LABELS_FA: Record<DomainCheckType, string> = {
  receivable: "دریافتی",
  payable: "پرداختی",
};

export const STOCK_MOVEMENT_LABELS_FA: Record<DomainStockMovementType, string> = {
  online_sale: "فروش آنلاین",
  in_store_sale: "فروش حضوری",
  wholesale_purchase: "خرید عمده",
  manual_adjustment: "تعدیل دستی",
  return_cancel: "لغو/مرجوعی",
};
