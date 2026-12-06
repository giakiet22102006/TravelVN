import type { Metadata } from "next";
import { OrderLookupClient } from "@/components/client/OrderLookupClient";

export const metadata: Metadata = {
  title: "Tra Cứu Đơn Hàng",
  description:
    "Tra cứu trạng thái đơn đặt tour, mã thanh toán VietQR và e-Voucher điện tử tại VN.TRAVEL.",
};

export default async function OrderLookupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const sp = await searchParams;
  const initialCode = typeof sp.code === "string" ? sp.code.trim().toUpperCase() : "";

  return <OrderLookupClient initialCode={initialCode} />;
}
