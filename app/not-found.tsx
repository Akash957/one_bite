import Link from "next/link";
export default function Missing() {
  return (
    <main className="wrap error-page">
      <div className="eyebrow">404</div>
      <h1>
        Page not found<i>.</i>
      </h1>
      <p>This page may have moved or is no longer published.</p>
      <Link className="button button-gold" href="/menu">
        Explore the menu
      </Link>
    </main>
  );
}
