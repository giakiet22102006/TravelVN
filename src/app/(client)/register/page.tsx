"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Lock, Mail, Phone, Sparkles, User } from "lucide-react";
import { useClientMeta } from "@/components/client/ClientLayoutShell";
import { SocialOAuthButtons } from "@/components/client/SocialOAuthButtons";
import { markSplashPending, preloadSplashBackdrop } from "@/lib/client-splash";

const DUMMY_ORIGIN = "http://localhost";
const SENTINEL_ORIGIN = "http://sentinel.invalid";

function hasAsciiControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function isUnsafePathString(value: string): boolean {
  return (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\") ||
    value.includes("\\") ||
    hasAsciiControlChar(value)
  );
}

function isAllowedUrlForOrigin(
  parsed: URL,
  expectedOrigin: string,
  expectedHost: string
): boolean {
  return (
    parsed.origin === expectedOrigin &&
    parsed.host === expectedHost &&
    parsed.username === "" &&
    parsed.password === "" &&
    parsed.pathname.startsWith("/") &&
    !parsed.pathname.startsWith("//") &&
    !parsed.pathname.startsWith("/\\")
  );
}

function sanitizeNextPath(raw: string | null | undefined): string | null {
  const rawNext = (raw || "").trim();
  if (isUnsafePathString(rawNext)) {
    return null;
  }

  try {
    const parsed = new URL(rawNext, DUMMY_ORIGIN);
    if (
      !isAllowedUrlForOrigin(parsed, DUMMY_ORIGIN, "localhost") ||
      /%5c/i.test(parsed.pathname)
    ) {
      return null;
    }

    const candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (
      isUnsafePathString(candidate) ||
      /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(candidate)
    ) {
      return null;
    }

    const reparsed = new URL(candidate, SENTINEL_ORIGIN);
    if (
      !isAllowedUrlForOrigin(reparsed, SENTINEL_ORIGIN, "sentinel.invalid")
    ) {
      return null;
    }

    return candidate;
  } catch {
    return null;
  }
}

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setCurrentUser } = useClientMeta();

  const safeNext = sanitizeNextPath(searchParams.get("next"));
  const redirectTo = safeNext || "/account/orders";
  const claimToken = searchParams.get("claimToken")?.trim() || null;

  const loginParams = new URLSearchParams();
  if (safeNext) loginParams.set("next", safeNext);
  if (claimToken) loginParams.set("claimToken", claimToken);
  const loginQuery = loginParams.toString();
  const loginHref = loginQuery ? `/login?${loginQuery}` : "/login";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Preload decoded Ha Long backdrop and target route while the user types.
  useEffect(() => {
    void preloadSplashBackdrop();
    router.prefetch(redirectTo);
  }, [router, redirectTo]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!fullName.trim()) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    if (!email.trim()) {
      setError("Vui lòng nhập email.");
      return;
    }
    if (password.length < 6) {
      setError("Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/client/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          ...(claimToken ? { claimToken } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Đăng ký thất bại");
        return;
      }
      markSplashPending();
      setCurrentUser(data.user);
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-[480px] mx-auto px-4 py-10 sm:py-14">
      <div className="bg-white rounded-[16px] border border-subtle p-6 sm:p-8 shadow-md">
        <div className="text-center mb-6">
          <h1 className="text-[24px] font-bold text-ink">
            Tạo Tài Khoản Khách Hàng
          </h1>
          <p className="text-[13px] text-ink-muted mt-1.5">
            Đặt tour nhanh hơn và lưu toàn bộ lịch sử chuyến đi của bạn tại
            VN.TRAVEL.
          </p>
        </div>

        {claimToken && (
          <div
            role="status"
            className="mb-5 rounded-[12px] bg-client-soft border border-client-border px-4 py-3 flex items-start gap-2.5 text-[13px] text-ink"
          >
            <Sparkles className="w-4 h-4 text-client-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-client-primary">
                Lưu đơn đặt tour &amp; nhận +100 điểm thưởng
              </p>
              <p className="text-ink-muted text-[12.5px] mt-0.5">
                Đơn đặt tour vừa tạo sẽ được tự động liên kết vào tài khoản mới
                cùng quà chào mừng thành viên VN.TRAVEL.
              </p>
            </div>
          </div>
        )}

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-status-danger-bg border border-status-danger-border text-status-danger text-[13px] px-4 py-3 font-medium"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="register-fullName"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Họ và tên <span className="text-status-danger">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn An"
                className="w-full h-[44px] pl-10 pr-3.5 rounded-[10px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Email <span className="text-status-danger">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tenban@gmail.com"
                autoComplete="email"
                className="w-full h-[44px] pl-10 pr-3.5 rounded-[10px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-phone"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Số điện thoại
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912345678"
                className="w-full h-[44px] pl-10 pr-3.5 rounded-[10px] border border-strong text-[14px] text-ink tabular-nums placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Mật khẩu <span className="text-status-danger">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ít nhất 6 ký tự"
                autoComplete="new-password"
                className="w-full h-[44px] pl-10 pr-3.5 rounded-[10px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-[46px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Đăng Ký Tài Khoản
          </button>
        </form>

        <div className="mt-5">
          <SocialOAuthButtons redirectTo={redirectTo} />
        </div>

        <p className="text-center text-[13px] text-ink-muted mt-6">
          Đã có tài khoản?{" "}
          <Link
            href={loginHref}
            className="text-client-primary font-bold hover:underline inline-flex items-center min-h-[44px] px-1.5"
          >
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ClientRegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[480px] mx-auto px-4 py-14">
          <div className="h-[480px] rounded-[16px] bg-surface-muted border border-subtle animate-pulse" />
        </div>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
