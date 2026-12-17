"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="status-page"><p>ANRA / SOMETHING WENT WRONG</p><h1>We could not load this page.</h1><p>Please try again. If the problem continues, return to your workspace later.</p><div><button onClick={reset}>Try again</button><Link href="/">Back to home</Link></div></main>;
}
