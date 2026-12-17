import Link from "next/link";
export default function NotFound() {
  return <main className="status-page"><p>ANRA / 404</p><h1>We could not find that page.</h1><p>Check the address or return to Anra.</p><Link href="/">Back to home</Link></main>;
}
