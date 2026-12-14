import type { SiteSettings } from "@/lib/catalog";

export function PolicyBody({ text }: { text: string }) {
  if (!text.trim()) return null;
  return (
    <div className="legal-prose">
      {text
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
    </div>
  );
}

export function LegalContact({ site }: { site: SiteSettings }) {
  return (
    <div className="legal-contact">
      <h2>
        Questions?<i>.</i>
      </h2>
      <p>
        Contact {site.name} at {site.location}
        {site.phone && (
          <>
            {" "}
            · <a href={"tel:" + site.phone.replace(/[^\d+]/g, "")}>{site.phone}</a>
          </>
        )}
        {site.email && (
          <>
            {" "}
            · <a href={"mailto:" + site.email}>{site.email}</a>
          </>
        )}
        .
      </p>
    </div>
  );
}
