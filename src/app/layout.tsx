import type { Metadata } from "next";
import { Lexend_Deca } from "next/font/google";
import "./globals.css";

// Variable font: loads a single optimized font face covering weights 400-800
const lexendDeca = Lexend_Deca({
  subsets: ["vietnamese", "latin"],
  display: "swap",
  variable: "--font-lexend-deca",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://travel-vn-kappa.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước & Quốc Tế Giá Tốt",
    template: "%s | VN.TRAVEL",
  },
  description:
    "Đặt tour du lịch trọn gói trong nước và quốc tế cùng VN.TRAVEL. Lịch khởi hành mỗi ngày, giá minh bạch, bảo hiểm 1 tỷ đồng và trợ lý AI tư vấn 24/7.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: SITE_URL,
    siteName: "VN.TRAVEL",
    title: "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước & Quốc Tế Giá Tốt",
    description:
      "Đặt tour du lịch trọn gói trong nước và quốc tế cùng VN.TRAVEL. Lịch khởi hành mỗi ngày, giá minh bạch, bảo hiểm 1 tỷ đồng và trợ lý AI tư vấn 24/7.",
  },
  twitter: {
    card: "summary_large_image",
    title: "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước & Quốc Tế Giá Tốt",
    description:
      "Đặt tour du lịch trọn gói trong nước và quốc tế cùng VN.TRAVEL. Lịch khởi hành mỗi ngày, giá minh bạch và trợ lý AI tư vấn 24/7.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={lexendDeca.variable}>
      <body>{children}</body>
    </html>
  );
}
