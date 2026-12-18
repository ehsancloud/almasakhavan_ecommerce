import {
  BarChartIcon,
  BookOpenIcon,
  BoxIcon,
  CreditCardIcon,
  FileTextIcon,
  FolderIcon,
  GlobeIcon,
  GridIcon,
  HeadsetIcon,
  HomeIcon,
  ImageIcon,
  MailIcon,
  MapPinIcon,
  ReceiptIcon,
  SettingsIcon,
  ShareIcon,
  ShieldCheckIcon,
  SlidersIcon,
  StarIcon,
  TagIcon,
  UsersIcon,
} from "@/components/icons";
import type { AdminIconKey } from "@/lib/admin/types";

export interface AdminIconProps {
  name: AdminIconKey;
  className?: string;
}

/**
 * Resolves a serializable `AdminIconKey` from `permissions.ts` to the project SVG icon.
 */
export function AdminIcon({ name, className = "h-4 w-4" }: AdminIconProps) {
  switch (name) {
    case "dashboard":
      return <GridIcon className={className} />;
    case "products":
      return <BoxIcon className={className} />;
    case "reviews":
      return <StarIcon className={className} />;
    case "categories":
      return <FolderIcon className={className} />;
    case "orders":
      return <ReceiptIcon className={className} />;
    case "customers":
      return <UsersIcon className={className} />;
    case "blog":
      return <BookOpenIcon className={className} />;
    case "discounts":
      return <TagIcon className={className} />;
    case "settings":
      return <SettingsIcon className={className} />;
    case "reports":
      return <BarChartIcon className={className} />;
    case "support":
      return <HeadsetIcon className={className} />;
    case "general":
      return <SlidersIcon className={className} />;
    case "paymentShipping":
      return <CreditCardIcon className={className} />;
    case "sms":
      return <MailIcon className={className} />;
    case "social":
      return <ShareIcon className={className} />;
    case "admins":
      return <ShieldCheckIcon className={className} />;
    case "seo":
      return <GlobeIcon className={className} />;
    case "location":
      return <MapPinIcon className={className} />;
    case "banners":
      return <ImageIcon className={className} />;
    case "home":
      return <HomeIcon className={className} />;
    case "pages":
      return <FileTextIcon className={className} />;
  }
}
