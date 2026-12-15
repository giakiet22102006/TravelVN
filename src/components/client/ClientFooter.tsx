"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  CreditCard,
  Facebook,
  Instagram,
  Mail,
  Phone,
  ShieldCheck,
  Youtube,
} from "lucide-react";
import type { WebsiteInfoData } from "./ClientHeader";
import { BrandLogo } from "@/components/brand/BrandLogo";

export function ClientFooter({ websiteInfo }: { websiteInfo: WebsiteInfoData }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setFeedback({
        type: "error",
        text: "Vui lòng nhập email của bạn",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/client/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.message || "Đăng ký thất bại, vui lòng thử lại",
        });
      } else {
        setFeedback({
          type: "success",
          text: data.message || "Đăng ký nhận bản tin thành công!",
        });
        setEmail("");
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Không thể kết nối máy chủ, vui lòng thử lại",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer
      id="footer-newsletter"
      className="bg-surface-muted border-t border-border-subtle rounded-t-[32px] sm:rounded-t-[40px] pt-10 sm:pt-14 pb-24 sm:pb-20 lg:pb-12 mt-14 font-lexend-deca"
    >
      <div className="max-w-[1184px] mx-auto px-4">
        {/* Newsletter Banner Box (Misty Woodland Sage) */}
        <div className="bg-client-soft border border-client-border rounded-[16px] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
          <div className="lg:max-w-[420px]">
            <h3 className="text-ink text-[18px] sm:text-[20px] font-bold leading-snug">
              Đăng ký ngay để không bỏ lỡ các hành trình & ưu đãi mới nhất
            </h3>
          </div>

          <div className="flex-1 lg:max-w-[640px]">
            <form
              onSubmit={handleSubscribe}
              className="bg-white border border-border-subtle rounded-[14px] p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shadow-sm"
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Nhập email của bạn..."
                aria-label="Nhập email của bạn"
                className="w-full sm:flex-1 h-[44px] min-h-[44px] shrink-0 px-4 rounded-[8px] border border-border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-[44px] px-6 rounded-[8px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-60 text-white text-[14px] font-semibold transition-colors whitespace-nowrap"
              >
                {submitting ? "Đang gửi..." : "Đăng Ký Ngay"}
              </button>
            </form>

            {feedback && (
              <p
                className={`mt-2 text-[13px] flex items-center gap-1.5 font-medium ${
                  feedback.type === "success" ? "text-status-success" : "text-status-danger"
                }`}
              >
                {feedback.type === "success" && (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </p>
            )}
          </div>
        </div>

        {/* Middle Links & Social Icons */}
        <div className="py-8 border-b border-border-strong flex flex-col md:flex-row items-center justify-between gap-6">
          <nav className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[14px] font-medium text-ink">
            <Link href="/" className="hover:text-client-primary transition-colors">
              Trang Chủ
            </Link>
            <Link
              href="/tours?category=tour-trong-nuoc"
              className="hover:text-client-primary transition-colors"
            >
              Tour Trong Nước
            </Link>
            <Link
              href="/tours?category=tour-nuoc-ngoai"
              className="hover:text-client-primary transition-colors"
            >
              Tour Nước Ngoài
            </Link>
            <Link
              href="/news"
              className="hover:text-client-primary transition-colors"
            >
              Tin Tức
            </Link>
            <Link
              href="/orders/lookup"
              className="hover:text-client-primary transition-colors"
            >
              Tra Cứu Đơn
            </Link>
            <Link
              href="/contact"
              className="hover:text-client-primary transition-colors"
            >
              Liên Hệ
            </Link>
          </nav>

          <div className="flex flex-wrap items-center justify-center gap-3 text-[13px] text-ink">
            {websiteInfo.phone && (
              <a
                href={`tel:${websiteInfo.phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-border-subtle hover:border-client-primary hover:text-client-primary font-semibold tabular-nums transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-client-primary shrink-0" />
                <span>{websiteInfo.phone}</span>
              </a>
            )}
            {websiteInfo.email && (
              <a
                href={`mailto:${websiteInfo.email}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-border-subtle hover:border-client-primary hover:text-client-primary font-medium transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-client-primary shrink-0" />
                <span>{websiteInfo.email}</span>
              </a>
            )}
            <div className="flex items-center gap-1 text-ink">
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook VN.TRAVEL"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-client-primary/10 hover:text-client-primary transition-colors"
              >
                <Facebook className="w-5 h-5" />
              </a>
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram VN.TRAVEL"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-client-primary/10 hover:text-client-primary transition-colors"
              >
                <Instagram className="w-5 h-5" />
              </a>
              <a
                href="https://www.youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube VN.TRAVEL"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-client-primary/10 hover:text-client-primary transition-colors"
              >
                <Youtube className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>

        {/* Trust, Licensing & Payment Bar */}
        <div className="py-5 border-b border-border-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-status-success-bg text-status-success border border-status-success-border font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Đã thông báo Bộ Công Thương</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-client-soft text-client-primary border border-client-border font-semibold">
              <Award className="w-4 h-4 shrink-0" />
              <span>Bảo hiểm Du lịch 1 tỷ đồng</span>
            </span>
            <span className="text-ink-muted font-medium">
              Giấy phép Kinh doanh Lữ hành Quốc tế số:{" "}
              <strong className="text-ink tabular-nums">79-2026/TCDL-GP LHQT</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-ink">
            <span className="inline-flex items-center gap-1 text-ink-muted mr-1">
              <CreditCard className="w-3.5 h-3.5 text-client-primary" />
              Thanh toán:
            </span>
            {["VietQR Chuyển khoản 24/7", "Tiền mặt"].map((method) => (
              <span
                key={method}
                className="inline-flex items-center h-7 px-2.5 rounded-[6px] bg-white border border-border-subtle text-ink shadow-[0_1px_2px_rgba(22,34,41,0.04)]"
              >
                {method}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="pt-7 flex flex-col md:flex-row items-center justify-between gap-4 text-[13px] text-ink-muted">
          <p className="order-3 md:order-1">
            © 2026 VN.TRAVEL. All rights reserved.
          </p>

          <Link
            href="/"
            className="order-1 md:order-2 inline-flex items-center"
          >
            <BrandLogo
              variant="light"
              size="md"
              websiteName={websiteInfo.websiteName}
            />
          </Link>

          <div className="order-2 md:order-3 flex items-center gap-6">
            <Link href="/terms" className="hover:text-client-primary transition-colors">
              Điều khoản dịch vụ
            </Link>
            <Link href="/privacy" className="hover:text-client-primary transition-colors">
              Chính sách bảo mật
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
