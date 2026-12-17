import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(<div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: 72, background: "#075e54", color: "white" }}><div style={{ fontSize: 36, fontWeight: 700 }}>anra</div><div style={{ display: "flex", fontSize: 68, lineHeight: 1.1, maxWidth: 1000 }}>WhatsApp marketing and AI replies for Indian businesses.</div><div style={{ color: "#a9e9bd", fontSize: 26 }}>Campaigns. Conversations. Leads.</div></div>, size);
}
