import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { buildVoucherVerificationUrl } from "@/lib/qr";
import { logger } from "@/lib/logger";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("order_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const order = await prisma.order.findFirst({
      where: { id, deleted: false },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json(
        { message: "Không tìm thấy đơn hàng" },
        { status: 404 }
      );
    }

    const to = order.email?.trim();
    if (!to) {
      return NextResponse.json(
        { message: "Đơn hàng chưa có email khách hàng để gửi e-Voucher" },
        { status: 400 }
      );
    }

    const voucherUrl = buildVoucherVerificationUrl(order.code);
    const result = await sendOrderConfirmationEmail({
      to,
      orderCode: order.code,
      fullName: order.fullName,
      total: order.total,
      paymentStatus: order.paymentStatus,
      voucherUrl,
      items: order.items.map((it) => ({
        name: it.name,
        departureDate: it.departureDate
          ? it.departureDate.toISOString().slice(0, 10)
          : null,
        departureLocation: it.departureLocation,
        quantityAdult: it.quantityAdult,
        quantityChild: it.quantityChild,
        quantityBaby: it.quantityBaby,
      })),
    });

    if (result.error) {
      return NextResponse.json(
        { message: `Gửi e-Voucher thất bại: ${result.error}` },
        { status: 502 }
      );
    }

    if (result.skipped) {
      return NextResponse.json({
        sent: false,
        skipped: true,
        message:
          "Hệ thống chưa cấu hình RESEND_API_KEY nên chưa thể gửi email thực tế.",
      });
    }

    return NextResponse.json({
      sent: true,
      message: `Đã gửi lại e-Voucher đơn ${order.code} tới ${to}!`,
    });
  } catch (error) {
    logger.error("POST /api/admin/orders/[id]/resend-voucher error:", error);
    return NextResponse.json(
      { message: "Lỗi gửi lại e-Voucher" },
      { status: 500 }
    );
  }
}
