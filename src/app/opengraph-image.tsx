import { ImageResponse } from "next/og";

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
              width: "64px",
              height: "64px",
              borderRadius: "16px",
              background: "#F4C762",
              color: "#133847",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
            }}
          >
            VN
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span
              style={{
                fontSize: "34px",
                fontWeight: 800,
                letterSpacing: "-0.02em",
              }}
            >
              VN.TRAVEL
            </span>
            <span
              style={{
                fontSize: "18px",
                color: "#EAF2F5",
                opacity: 0.9,
              }}
            >
              TravelVN — Hành trình trọn gói chuẩn 5 sao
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
