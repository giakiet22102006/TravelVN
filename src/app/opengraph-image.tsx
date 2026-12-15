import { ImageResponse } from "next/og";
import {
  BRAND_MARK_PALETTE,
  BRAND_MARK_PATHS,
  BRAND_MARK_VIEWBOX,
} from "@/components/brand/BrandLogo";

export const alt =
  "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước & Quốc Tế Giá Tốt";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #133847 0%, #1E6078 55%, #164A5D 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
          }}
        >
          <div
            style={{
              width: "72px",
              height: "72px",
              borderRadius: "16px",
              background: "#133847",
              border: "1.5px solid rgba(255, 255, 255, 0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="58"
              height="33"
              viewBox={BRAND_MARK_VIEWBOX}
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d={BRAND_MARK_PATHS.leftWing}
                fill={BRAND_MARK_PALETTE.dark.leftWing}
              />
              <path
                d={BRAND_MARK_PATHS.rightWing}
                fill={BRAND_MARK_PALETTE.dark.rightWing}
              />
              <path
                d={BRAND_MARK_PATHS.compassStar}
                fill={BRAND_MARK_PALETTE.dark.compassStar}
              />
            </svg>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                fontSize: "34px",
                fontWeight: 800,
                letterSpacing: "0.02em",
              }}
            >
              <span>VN</span>
              <span style={{ color: "#F4C762" }}>.</span>
              <span style={{ fontWeight: 600, letterSpacing: "0.05em" }}>
                TRAVEL
              </span>
            </div>
            <span
              style={{
                fontSize: "14px",
                fontWeight: 600,
                letterSpacing: "0.28em",
                color: "#EAF2F5",
                opacity: 0.85,
                marginTop: "2px",
              }}
            >
              DU LỊCH VIỆT
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "960px",
          }}
        >
          <div
            style={{
              fontSize: "56px",
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
            }}
          >
            Du lịch Châu Á — Khám phá Mỹ, Úc, Âu
          </div>
          <div
            style={{
              fontSize: "28px",
              color: "#F4C762",
              fontWeight: 700,
            }}
          >
            Lịch khởi hành mỗi ngày · Giá trọn gói minh bạch · Trợ lý AI 24/7
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255, 255, 255, 0.22)",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#EAF2F5",
          }}
        >
          <span>travel-vn-kappa.vercel.app</span>
          <span
            style={{
              padding: "10px 24px",
              borderRadius: "999px",
              background: "#BA4B2D",
              color: "#FFFFFF",
              fontWeight: 700,
              fontSize: "20px",
            }}
          >
            Bảo hiểm du lịch 1 tỷ đồng
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
