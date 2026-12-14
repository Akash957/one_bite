import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { Brand } from "./brand";
import { SocialLinks } from "./social-links";
import type { SiteSettings } from "@/lib/catalog";

export function Footer({ site }: { site: SiteSettings }) {
  const hours = site.openingHoursShort || site.openingHours;
  const mapUrl =
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(site.mapQuery);
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <Brand site={site} variant="footer" />
            <p>
              <MapPin size={16} /> {site.location}
            </p>
            <SocialLinks site={site} />
          </div>
          <div>
            <strong>Explore</strong>
            <Link href="/menu">Food menu</Link>
            <Link href="/offers">Offers & combos</Link>
            <Link href="/gallery">Gallery</Link>
            <Link href="/about">Our story</Link>
          </div>
          <div>
            <strong>Restaurant</strong>
            <Link href="/contact">Contact & directions</Link>
            <Link href="/contact#booking">Need help booking?</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms & Conditions</Link>
          </div>
          <div className="footer-contact">
            <strong>Get in touch</strong>
            {site.phone && (
              <a href={"tel:" + site.phone.replace(/[^\d+]/g, "")}>
                <Phone size={15} /> {site.phone}
              </a>
            )}
            {site.email && (
              <a href={"mailto:" + site.email}>
                <Mail size={15} /> {site.email}
              </a>
            )}
            {hours && (
              <p>
                <Clock size={15} /> {hours}
              </p>
            )}
            {site.whatsapp && (
              <a
                href={"https://wa.me/" + site.whatsapp}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={15} /> WhatsApp us
              </a>
            )}
            <a href={mapUrl} target="_blank" rel="noreferrer">
              <MapPin size={15} /> Google Map <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {site.name}. All rights reserved.
          </span>
          <div className="footer-legal">
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms & Conditions</Link>
            <Link href="/admin">
              Staff login <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
