"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Menu, X, ArrowUpRight } from "lucide-react";
import { Brand } from "./brand";
import { ThemeButton } from "./theme";
import { Button } from "./ui/button";
import type { SiteSettings } from "@/lib/catalog";

export const navigation = [
  ["Home", "/"],
  ["Menu", "/menu"],
  ["Offers", "/offers"],
  ["Gallery", "/gallery"],
  ["About", "/about"],
] as const;
export function Navigation({ site }: { site: SiteSettings }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = navigation.map(([name, href]) => (
    <Link
      key={href}
      href={href}
      onClick={() => setOpen(false)}
      aria-current={
        (href === "/" ? path === "/" : path.startsWith(href))
          ? "page"
          : undefined
      }
    >
      {name}
    </Link>
  ));
  return (
    <header className="site-header">
      <div className="wrap nav-inner">
        <Brand site={site} />
        <nav className="desktop-links" aria-label="Main navigation">
          {links}
        </nav>
        <div className="nav-actions">
          <ThemeButton />
          <Button asChild className="visit-button" size="small">
            <Link href="/contact">
              <MapPin size={16} /> Visit us <ArrowUpRight size={15} />
            </Link>
          </Button>
          <button
            className="mobile-menu theme-switch"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="mobile-links" aria-label="Mobile navigation">
          {links}
          <Link href="/contact" onClick={() => setOpen(false)}>
            Contact
          </Link>
        </nav>
      )}
    </header>
  );
}
