import { ImageResponse } from "next/og";
import {
  BRAND_MARK_PALETTE,
  BRAND_MARK_PATHS,
  BRAND_MARK_VIEWBOX,
} from "@/components/brand/BrandLogo";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  const colors = BRAND_MARK_PALETTE.dark;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#133847",
        }}
      >
        <svg
          width="154"
          height="87"
          viewBox={BRAND_MARK_VIEWBOX}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d={BRAND_MARK_PATHS.leftWing} fill={colors.leftWing} />
          <path d={BRAND_MARK_PATHS.rightWing} fill={colors.rightWing} />
          <path d={BRAND_MARK_PATHS.compassStar} fill={colors.compassStar} />
        </svg>
      </div>
    ),
    { ...size }
  );
}
