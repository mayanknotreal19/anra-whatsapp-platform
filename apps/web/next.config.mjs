const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1").replace(/\/$/, "");
const nextConfig = {
  devIndicators: false,
  async rewrites() { return [{ source: "/api/v1/:path*", destination: `${apiBase}/:path*` }]; },
  async headers() {
    const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline' https://connect.facebook.net", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: https://*.facebook.com https://*.fbcdn.net", "font-src 'self'", "connect-src 'self' http://localhost:4000 http://127.0.0.1:4000 https://connect.facebook.net https://*.facebook.com", "frame-src https://www.facebook.com https://web.facebook.com https://business.facebook.com", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'"].join("; ");
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: csp }, { key: "X-Frame-Options", value: "DENY" }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : [])] }];
  }
};

export default nextConfig;
