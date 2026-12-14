"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  LayoutDashboard,
  PanelsTopLeft,
  Tags,
  Utensils,
  Ticket,
  Images,
  Quote,
  Inbox,
  ImagePlus,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Brand } from "../brand";
import { ThemeButton } from "../theme";
import { labels, type SiteSettings } from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";

const links = [
  ["", "Dashboard", LayoutDashboard],
  ["banners", labels.banners, PanelsTopLeft],
  ["categories", labels.categories, Tags],
  ["dishes", labels.dishes, Utensils],
  ["offers", labels.offers, Ticket],
  ["gallery", labels.gallery, Images],
  ["testimonials", labels.testimonials, Quote],
  ["enquiries", "Enquiries", Inbox],
  ["media", "Media library", ImagePlus],
  ["settings", "Website settings", Settings],
  ["security", "Security", ShieldCheck],
] as const;
export function AdminShell({
  children,
  email,
  site,
}: {
  children: React.ReactNode;
  email: string;
  site: SiteSettings;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();
  async function signOut() {
    try {
      await request("/api/session", "DELETE");
      router.replace("/admin/login");
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }
  return (
    <div className="admin-layout">
      <aside className={"sidebar" + (open ? " open" : "")}>
        <div className="side-brand">
          <Brand site={site} />
          <button
            className="mobile-menu theme-switch"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <span className="side-label">Restaurant CMS</span>
        <nav aria-label="CMS navigation">
          {links.map(([key, label, Icon]) => {
            const href = "/admin" + (key ? "/" + key : "");
            return (
              <Link
                key={key}
                href={href}
                aria-current={href === path ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                <Icon size={17} />
                {label}
              </Link>
            );
          })}
        </nav>
        <button className="signout" onClick={signOut}>
          <LogOut size={16} />
          Sign out
        </button>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <button
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
            className="mobile-menu theme-switch"
          >
            <Menu size={19} />
          </button>
          <span>{email}</span>
          <div>
            <Link className="text-link" href="/">
              View website <ArrowUpRight size={15} />
            </Link>
            <ThemeButton />
          </div>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
