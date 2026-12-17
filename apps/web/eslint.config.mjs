import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
const config = [{ ignores: [".next/**", "next-env.d.ts", "node_modules/**"] }, ...nextVitals, ...nextTypescript, { rules: { "@next/next/no-html-link-for-pages": "off" } }];
export default config;
