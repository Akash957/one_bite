import {
  ArrowUpRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { settings } from "@/lib/content";
import { PageHead } from "@/components/sections";
import { EnquiryForm } from "@/components/enquiry";
import { SocialLinks } from "@/components/social-links";
import { BookingHelp } from "@/components/booking";
export const metadata = { title: "Contact & directions" };
export default async function Contact() {
  const site = await settings();
  const query = encodeURIComponent(site.mapQuery);
  return (
    <>
      <PageHead title="Visit us" label={site.name} />
      <div className="wrap contact-grid sub-section">
        <div className="contact-info">
          <h2>
            Get in touch<i>.</i>
          </h2>
          <p>
            <MapPin size={19} />
            {site.location}
          </p>
          {site.openingHours && (
            <p>
              <Clock size={18} />
              {site.openingHours}
            </p>
          )}
          {site.phone && (
            <p>
              <Phone size={18} />
              <a href={"tel:" + site.phone.replace(/[^\d+]/g, "")}>
                {site.phone}
              </a>
            </p>
          )}
          {site.email && (
            <p>
              <Mail size={18} />
              <a href={"mailto:" + site.email}>{site.email}</a>
            </p>
          )}
          {site.whatsapp && (
            <a
              className="button button-outline"
              href={"https://wa.me/" + site.whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={17} /> Chat on WhatsApp
            </a>
          )}
          <SocialLinks site={site} className="contact-socials" />
          <iframe
            className="map"
            title={"Google Maps area for " + site.location}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={"https://maps.google.com/maps?q=" + query + "&output=embed"}
          />
          <a
            className="text-link"
            href={"https://www.google.com/maps/search/?api=1&query=" + query}
            target="_blank"
            rel="noreferrer"
          >
            Open area in Google Maps <ArrowUpRight size={15} />
          </a>
        </div>
        <div id="enquiry">
          <EnquiryForm />
        </div>
      </div>
      <BookingHelp site={site} />
    </>
  );
}
