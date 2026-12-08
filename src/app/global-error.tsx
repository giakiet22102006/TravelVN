"use client";

import { useEffect } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()) {
      return;
    }
    void import("@sentry/nextjs").then((Sentry) => {
      Sentry.captureException(error);
    });
  }, [error]);

  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f8fafc",
          color: "#0f172a",
          fontFamily:
            "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          padding: "24px",
        }}
      >
        <main
          style={{
            width: "100%",
            maxWidth: "460px",
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "16px",
            padding: "32px",
            boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
            textAlign: "center",
          }}
        >
          <p
            style={{
              margin: "0 0 8px",
              fontSize: "13px",
              fontWeight: 600,
              color: "#0284c7",
            }}
          >
            VN.TRAVEL
          </p>
          <h1
            style={{
              margin: "0 0 12px",
              fontSize: "22px",
              lineHeight: 1.3,
              fontWeight: 700,
              color: "#0f172a",
            }}
          >
            Đã xảy ra sự cố ngoài ý muốn
          </h1>
          <p
            style={{
              margin: "0 0 20px",
              fontSize: "15px",
              lineHeight: 1.6,
              color: "#475569",
            }}
          >
            Hệ thống đang gặp gián đoạn tạm thời. Vui lòng thử tải lại trang
            hoặc quay về trang chủ để tiếp tục hành trình.
          </p>
          {error.digest ? (
            <p
              style={{
                margin: "0 0 20px",
                fontSize: "12px",
                color: "#64748b",
                backgroundColor: "#f1f5f9",
                borderRadius: "8px",
                padding: "8px 12px",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              Mã tham chiếu: {error.digest}
            </p>
          ) : null}
          <div
            style={{
              display: "flex",
              gap: "12px",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                appearance: "none",
                border: "none",
                borderRadius: "10px",
                backgroundColor: "#0284c7",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 600,
                padding: "10px 20px",
                cursor: "pointer",
              }}
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.assign("/");
              }}
              style={{
                appearance: "none",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                backgroundColor: "#ffffff",
                color: "#0f172a",
                fontSize: "14px",
                fontWeight: 600,
                padding: "10px 20px",
                cursor: "pointer",
              }}
            >
              Về trang chủ
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
