"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap error-page">
      <h1>
        Something went wrong<i>.</i>
      </h1>
      <p>Please try loading the page again.</p>
      <button className="button button-gold" onClick={reset}>
        Try again
      </button>{" "}
      <Link className="text-link" href="/">
        Back to home
      </Link>
    </main>
  );
}
