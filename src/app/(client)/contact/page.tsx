import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getClientShellData } from "@/lib/client-data";
import { ContactInquiryForm } from "@/components/client/ContactInquiryForm";

const CONTACT_TITLE = "Liên Hệ & Tư Vấn Tour";
const CONTACT_DESCRIPTION =
  "Liên hệ đội ngũ tư vấn VN.TRAVEL để nhận báo giá tour đoàn, lịch khởi hành và hỗ trợ đặt tour 24/7.";

export const metadata: Metadata = {
  title: CONTACT_TITLE,
  description: CONTACT_DESCRIPTION,
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "VN.TRAVEL",
    url: "/contact",
    title: `${CONTACT_TITLE} | VN.TRAVEL`,
    description: CONTACT_DESCRIPTION,
  },
};

export default async function ContactPage() {
  const { websiteInfo } = await getClientShellData();
  const phone = websiteInfo.phone || "1900 6868";
  const email = websiteInfo.email || "contact@vn.travel.com";
  const address = websiteInfo.address || "285 Cách Mạng Tháng Tám, Quận 10, TP.HCM";
  const cleanPhone = phone.replace(/[^\d+]/g, "");

  return (
    <div className="max-w-[1184px] mx-auto px-4 py-8 sm:py-12 space-y-8">
      <div className="text-center max-w-[640px] mx-auto space-y-2">
        <h1 className="text-[28px] sm:text-[34px] font-extrabold text-ink">
          Liên Hệ &amp; Tư Vấn Hành Trình
        </h1>
        <p className="text-[14.5px] text-ink-muted">
          Đội ngũ chuyên viên VN.TRAVEL sẵn sàng tư vấn lịch khởi hành, báo giá nhóm gia đình và
          thiết kế tour đoàn theo yêu cầu.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-[16px] border border-border-subtle p-6 shadow-sm space-y-4">
            <h2 className="text-[18px] font-bold text-ink">Thông Tin Văn Phòng</h2>

            <div className="space-y-3.5 text-[14px]">
              <a
                href={`tel:${cleanPhone}`}
                className="flex items-start gap-3 p-3 rounded-[10px] bg-client-soft border border-client-border hover:border-client-primary transition-colors"
              >
                <Phone className="w-5 h-5 text-client-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12px] text-ink-muted font-medium">
                    Hotline tư vấn (nhấn để gọi)
                  </p>
                  <p className="font-bold text-client-primary text-[16px] tabular-nums">{phone}</p>
                </div>
              </a>

              <a
                href={`https://zalo.me/${cleanPhone.replace(/^\+/, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 p-3 rounded-[10px] bg-surface-page border border-border-subtle hover:border-client-primary transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-client-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12px] text-ink-muted font-medium">Chat nhanh qua Zalo OA</p>
                  <p className="font-semibold text-ink">Nhắn tin Zalo VN.TRAVEL</p>
                </div>
              </a>

              <a
                href={`mailto:${email}`}
                className="flex items-start gap-3 p-3 rounded-[10px] bg-surface-page border border-border-subtle hover:border-client-primary transition-colors"
              >
                <Mail className="w-5 h-5 text-client-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12px] text-ink-muted font-medium">
                    Email hỗ trợ &amp; đoàn doanh nghiệp
                  </p>
                  <p className="font-semibold text-ink break-all">{email}</p>
                </div>
              </a>

              <div className="flex items-start gap-3 p-3 rounded-[10px] bg-surface-page border border-border-subtle">
                <MapPin className="w-5 h-5 text-client-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12px] text-ink-muted font-medium">Trụ sở chính</p>
                  <p className="font-medium text-ink">{address}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-[10px] bg-surface-page border border-border-subtle">
                <Clock className="w-5 h-5 text-client-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12px] text-ink-muted font-medium">Giờ làm việc</p>
                  <p className="font-medium text-ink">
                    08:00 – 21:00 (Thứ 2 – Chủ Nhật, kể cả ngày lễ)
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-[16px] border border-border-subtle p-6 sm:p-7 shadow-sm">
          <h2 className="text-[18px] font-bold text-ink mb-4">Gửi Yêu Cầu Tư Vấn / Báo Giá Đoàn</h2>
          <ContactInquiryForm />
        </div>
      </div>
    </div>
  );
}
