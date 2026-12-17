import { ImageResponse } from "next/og";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export default function Icon() {
  return new ImageResponse(<svg width="180" height="180" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#075e54"/><path d="M5 39 20 9Q24 1 28 9l3 6-5 10-2-4-9 18Z" fill="white"/><path fill="#25d366" d="M19 39 31 15l12 24H33l-3-6z"/></svg>, size);
}
