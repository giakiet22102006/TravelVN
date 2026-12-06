import { redirect } from "next/navigation";
import { getCurrentAdmin, hasAdminPermission } from "@/lib/auth";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { OrderEditForm } from "@/components/admin/OrderEditForm";

export const dynamic = "force-dynamic";

export default async function AdminOrderEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/account/login");

  const canView = hasAdminPermission(admin, "order_view");
  const canEdit = hasAdminPermission(admin, "order_edit");
  if (!canView && !canEdit) {
    return (
      <AdminForbiddenCard
        title="Bạn không có quyền xem đơn hàng"
        backHref="/admin/orders"
        backLabel="Quay lại đơn hàng"
      />
    );
  }

  const { id } = await params;
  return <OrderEditForm id={id} canEdit={canEdit} />;
}
