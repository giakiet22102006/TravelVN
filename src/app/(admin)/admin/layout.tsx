import { Nunito_Sans } from "next/font/google";

const nunitoSans = Nunito_Sans({
  subsets: ["vietnamese", "latin"],
  display: "swap",
  variable: "--font-nunito-sans",
});

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${nunitoSans.variable} font-nunito-sans bg-admin-bg text-admin-text min-h-screen`}
    >
      {children}
    </div>
  );
}
