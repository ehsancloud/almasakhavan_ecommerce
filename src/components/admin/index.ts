export { Can, type CanProps } from "@/components/admin/can";
export { AdminRouteGuard, type AdminRouteGuardProps } from "@/components/admin/route-guard";

export { AdminShell, type AdminShellProps } from "@/components/admin/layout/admin-shell";
export { AdminSidebar, type AdminSidebarProps } from "@/components/admin/layout/admin-sidebar";
export { AdminTopbar, type AdminTopbarProps } from "@/components/admin/layout/admin-topbar";

export { AdminIcon, type AdminIconProps } from "@/components/admin/ui/admin-icon";
export {
  AdminCard,
  CheckboxField,
  PasswordField,
  SelectField,
  TextAreaField,
  TextField,
  ToggleField,
  type AdminCardProps,
  type CheckboxFieldProps,
  type PasswordFieldProps,
  type ToggleFieldProps,
} from "@/components/admin/ui/fields";
export {
  AdminFormPage,
  AdminFormSection,
  validateRequiredFields,
  type AdminFormPageProps,
  type RequiredFieldRule,
} from "@/components/admin/ui/form-page";
export {
  AdminListPage,
  type AdminListPageProps,
  type AdminStatusOption,
  type AdminTableColumn,
} from "@/components/admin/ui/list-page";
export {
  AdminImageUploader,
  type AdminImageUploaderProps,
} from "@/components/admin/ui/image-uploader";
export { AdminModal, type AdminModalProps, type AdminModalSize } from "@/components/admin/ui/modal";
export {
  AdminPageHeader,
  type AdminPageHeaderProps,
} from "@/components/admin/ui/page-header";
export {
  AdminPagination,
  type AdminPaginationProps,
} from "@/components/admin/ui/pagination";
export {
  AdminFormPageSkeleton,
  AdminListPageSkeleton,
  AdminPageHeaderSkeleton,
  AdminShellSkeleton,
  AdminStatCardsSkeleton,
  AdminTableSkeleton,
} from "@/components/admin/ui/skeletons";
export {
  AdminStatCard,
  type AdminStatCardProps,
  type AdminStatTone,
} from "@/components/admin/ui/stat-card";
export {
  AdminEmptyState,
  AdminErrorState,
  AdminForbiddenState,
  type AdminEmptyStateProps,
  type AdminErrorStateProps,
  type AdminForbiddenStateProps,
} from "@/components/admin/ui/states";
export { StatusBadge, type StatusBadgeProps } from "@/components/admin/ui/status-badge";
export {
  ToastProvider,
  useToast,
  type ToastInput,
  type ToastTone,
} from "@/components/admin/ui/toast";

export { AdminDashboardView } from "@/components/admin/dashboard/dashboard-view";
export { AdminSalesChart } from "@/components/admin/dashboard/sales-chart";
export { AdminProductsListView } from "@/components/admin/products/products-list-view";
export {
  AdminProductForm,
  type AdminProductFormProps,
} from "@/components/admin/products/product-form";
export { AdminCategoriesListView } from "@/components/admin/categories/categories-list-view";
export {
  AdminCategoryForm,
  type AdminCategoryFormProps,
} from "@/components/admin/categories/category-form";

export { AdminOrdersListView } from "@/components/admin/orders/orders-list-view";
export {
  AdminOrderDetailView,
  type AdminOrderDetailViewProps,
} from "@/components/admin/orders/order-detail-view";
export { AdminCustomersListView } from "@/components/admin/customers/customers-list-view";
export {
  AdminCustomerProfileView,
  type AdminCustomerProfileViewProps,
} from "@/components/admin/customers/customer-profile-view";
export {
  AdminCustomerForm,
  type AdminCustomerFormProps,
} from "@/components/admin/customers/customer-form";

export { AdminBlogListView } from "@/components/admin/blog/blog-list-view";
export {
  AdminBlogForm,
  type AdminBlogFormProps,
} from "@/components/admin/blog/blog-form";
export { AdminDiscountsListView } from "@/components/admin/discounts/discounts-list-view";
export {
  AdminDiscountForm,
  type AdminDiscountFormProps,
} from "@/components/admin/discounts/discount-form";
export { AdminReportsView } from "@/components/admin/reports/reports-view";
export { AdminTicketsListView } from "@/components/admin/support/tickets-list-view";
export {
  AdminTicketDetailView,
  type AdminTicketDetailViewProps,
} from "@/components/admin/support/ticket-detail-view";
export { AdminTicketCreateForm } from "@/components/admin/support/ticket-create-form";

export { AdminSettingsShell } from "@/components/admin/settings/settings-shell";
export { AdminSettingsIndexRedirect } from "@/components/admin/settings/settings-index-redirect";
export { AdminGeneralSettingsView } from "@/components/admin/settings/general-settings-view";
export { AdminHomeSettingsView } from "@/components/admin/settings/home-settings-view";
export { AdminPaymentShippingView } from "@/components/admin/settings/payment-shipping-view";
export { AdminSocialSettingsView } from "@/components/admin/settings/social-settings-view";
export { AdminUsersSettingsView } from "@/components/admin/settings/admins-settings-view";
export { AdminSeoSettingsView } from "@/components/admin/settings/seo-settings-view";
export { AdminBannersListView } from "@/components/admin/settings/banners-list-view";
export {
  AdminBannerForm,
  type AdminBannerFormProps,
} from "@/components/admin/settings/banner-form";
export { AdminLocationSettingsView } from "@/components/admin/settings/location-settings-view";
export { AdminPagesEditorView } from "@/components/admin/settings/pages-editor-view";
