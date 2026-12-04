"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";

interface CartEmptyStateProps {
  hydrated: boolean;
}

export function CartEmptyState({ hydrated }: CartEmptyStateProps) {
  if (!hydrated) {
    return (
      <section className="bg-white rounded-[16px] border border-subtle p-10 text-center text-[14px] text-ink-muted">
        Đang tải giỏ hàng...
      </section>
    );
  }

  return (
    <section className="bg-white rounded-[16px] border border-subtle p-10 text-center shadow-sm">
      <ShoppingBag className="w-12 h-12 mx-auto text-ink-muted mb-3" />
      <p className="text-[16px] font-bold text-ink">
        Giỏ hàng của bạn đang trống
      </p>
      <p className="text-[13px] text-ink-muted mt-1">
        Hãy chọn ngay một hành trình du lịch hấp dẫn để bắt đầu đặt tour!
      </p>
      <Link
        href="/tours"
        className="mt-5 inline-flex items-center justify-center px-6 py-2.5 rounded-[8px] bg-client-primary text-white text-[14px] font-semibold hover:bg-client-primary-hover transition-colors"
      >
        Khám Phá Tour Ngay
      </Link>
    </section>
  );
}
