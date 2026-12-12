import { ImageResponse } from "next/og";

// Home-screen icon (iOS): the same mark as app/icon.svg, drawn larger.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0B0D10" }}>
        <svg width="132" height="132" viewBox="0 0 32 32">
          <rect x="6.5" y="9.5" width="19" height="14" rx="2" fill="none" stroke="#E6E9EE" strokeWidth="1.6" />
          <path d="M7 11l9 6.25L25 11" fill="none" stroke="#E6E9EE" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="25" cy="9" r="4" fill="#3DDC97" stroke="#0B0D10" strokeWidth="1.5" />
        </svg>
      </div>
    ),
    size,
  );
}
