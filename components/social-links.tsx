import type { SiteSettings } from "@/lib/catalog";

export function SocialLinks({
  site,
  className = "",
}: {
  site: Pick<SiteSettings, "facebookUrl" | "instagramUrl" | "name">;
  className?: string;
}) {
  if (!site.facebookUrl && !site.instagramUrl) return null;
  return (
    <div className={"social-links " + className}>
      {site.facebookUrl && (
        <a
          href={site.facebookUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={"Follow " + site.name + " on Facebook"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M14.2 8.5V6.9c0-.75.5-.93.85-.93h2.16V2.7L14.24 2.7c-3.3 0-4.05 2.47-4.05 4.05v1.75H8v3.4h2.19V22h4.01v-10.1h2.89l.38-3.4h-3.27Z"
            />
          </svg>
          <span>Facebook</span>
        </a>
      )}
      {site.instagramUrl && (
        <a
          href={site.instagramUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={"Follow " + site.name + " on Instagram"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle
              cx="12"
              cy="12"
              r="4.1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle cx="17.4" cy="6.6" r="1.15" fill="currentColor" />
          </svg>
          <span>Instagram</span>
        </a>
      )}
    </div>
  );
}
