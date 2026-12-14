import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  MessageCircle,
  Phone,
} from "lucide-react";
import type { SiteSettings } from "@/lib/catalog";

export function BookingHelp({ site }: { site: SiteSettings }) {
  const hours = site.openingHoursShort || site.openingHours;
  return (
    <section id="booking" className="booking-help">
      <div className="wrap booking-help-inner">
        <div className="booking-copy">
          <div className="eyebrow">
            <CalendarCheck size={15} /> Need help booking?
          </div>
          <h2>
            Let&apos;s save you a seat<i>.</i>
          </h2>
          <p>
            Planning a family dinner, a birthday or a table for two? Call or
            message the restaurant and we&apos;ll help you find the right table.
            Walk-ins are always welcome.
          </p>
          {hours && (
            <p className="booking-hours">
              <Clock size={16} /> {hours}
            </p>
          )}
        </div>
        <div className="booking-actions">
          {site.phone && (
            <a
              className="button button-gold"
              href={"tel:" + site.phone.replace(/[^\d+]/g, "")}
            >
              <Phone size={16} /> Call the restaurant
            </a>
          )}
          {site.whatsapp && (
            <a
              className="button button-outline"
              href={"https://wa.me/" + site.whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} /> WhatsApp us
            </a>
          )}
          <Link className="text-link" href="/contact">
            Get in touch <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
