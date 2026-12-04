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
    default: "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước, Quốc Tế",
    template: "%s | VN.TRAVEL",
  },
  description:
    "Đặt tour du lịch trọn gói trong nước và quốc tế cùng VN.TRAVEL. Lịch khởi hành mỗi ngày, giá minh bạch, trợ lý AI 24/7.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: SITE_URL,
    siteName: "VN.TRAVEL",
    title: "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước, Quốc Tế",
    description:
      "Đặt tour du lịch trọn gói trong nước và quốc tế cùng VN.TRAVEL. Lịch khởi hành mỗi ngày, giá minh bạch, trợ lý AI 24/7.",
  },
  twitter: {
    card: "summary_large_image",
    title: "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước, Quốc Tế",
    description:
      "Đặt tour du lịch trọn gói trong nước và quốc tế cùng VN.TRAVEL. Lịch khởi hành mỗi ngày, giá minh bạch, trợ lý AI 24/7.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={lexendDeca.variable}>
      <head>
        <link
          rel="preconnect"
          href="https://images.unsplash.com"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
      </head>
      <body>{children}</body>
    </html>
  );
}
