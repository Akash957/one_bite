import Link from "next/link";
import { Hamburger } from "lucide-react";
import { Picture } from "./picture";
import type { SiteSettings } from "@/lib/catalog";
export function Brand({
  site,
  variant = "header",
}: {
  site?: Pick<SiteSettings, "logo" | "footerLogo" | "name">;
  variant?: "header" | "footer";
}) {
  const logo =
    variant === "footer" ? site?.footerLogo || site?.logo : site?.logo;
  return (
    <Link
      className={
        "brand" +
        (logo ? " brand-with-logo" : "") +
        (variant === "footer" ? " footer-brand" : "")
      }
      href="/"
      aria-label={(site?.name || "One Bite") + " home"}
    >
      {logo ? (
        <span className="brand-logo">
          <Picture media={logo} sizes={variant === "footer" ? "220px" : "160px"} />
        </span>
      ) : (
        <>
          <span className="brand-icon">
            <Hamburger size={29} strokeWidth={2.4} />
          </span>
          <span>
            {site?.name || "One Bite"}
            <i>.</i>
          </span>
        </>
      )}
    </Link>
  );
}
