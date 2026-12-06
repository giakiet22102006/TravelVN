import type { Metadata } from "next";
import type React from "react";

export const metadata: Metadata = {
  title: "Đặt Tour & Thanh Toán",
};

export default function CartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
