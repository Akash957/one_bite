import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Quote,
  Star,
  Tag,
} from "lucide-react";
import { Picture } from "./picture";
import { Button } from "./ui/button";
import { money, type EntryView, type SiteSettings } from "@/lib/catalog";

export function PageHead({
  title,
  label,
  children,
}: {
  title: string;
  label?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      <div className="wrap">
        {label && (
          <div className="eyebrow">
            <span className="dash" />
            {label}
          </div>
        )}
        <h1>
          {title}
          <i>.</i>
        </h1>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
export function Story({
  site,
  image,
  full = false,
}: {
  site: SiteSettings;
  image?: EntryView;
  full?: boolean;
}) {
  return (
    <section className="story wrap">
      <div className="story-photo">
        <Picture media={image?.media} sizes="(max-width: 700px) 100vw, 55vw" />
      </div>
      <div className="story-copy">
        <div className="eyebrow">
          <MapPin size={15} />
          {site.location}
        </div>
        <h2>{site.aboutTitle}</h2>
        <p>{site.aboutText}</p>
        <Button asChild variant="outline">
          <Link href={full ? "/contact" : "/about"}>
            {full ? "Visit the restaurant" : "About " + site.name}{" "}
            <ArrowUpRight size={16} />
          </Link>
        </Button>
      </div>
    </section>
  );
}
export function Offers({ items }: { items: EntryView[] }) {
  return (
    <div className="offer-grid">
      {items.map((offer) => (
        <article className="offer" key={offer.id}>
          <div className="offer-photo">
            <Picture
              media={offer.media}
              sizes="(max-width: 720px) 100vw, 33vw"
            />
          </div>
          <div className="offer-copy">
            <div className="eyebrow">
              <Tag size={14} />
              {offer.sample
                ? "Sample offer"
                : offer.subtitle || "Special offer"}
            </div>
            <h3>{offer.title}</h3>
            <p>{offer.description}</p>
            <strong>{money(offer.price)}</strong>
            <Link className="text-link" href="/contact">
              Enquire <ArrowRight size={14} />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}
export function Reviews({
  items,
  heading,
}: {
  items: EntryView[];
  heading: string;
}) {
  if (!items.length) return null;
  return (
    <section className="reviews">
      <div className="wrap">
        <div className="eyebrow">
          <Quote size={15} /> Guest book
        </div>
        <h2>
          {heading}
          <i>.</i>
        </h2>
        <div className="review-grid">
          {items.map((t) => {
            const name = t.authorName || t.title;
            const rating = t.rating ?? 5;
            return (
              <figure key={t.id}>
                <div
                  className="review-stars"
                  aria-label={rating + " out of 5 stars"}
                >
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star
                      key={index}
                      size={15}
                      aria-hidden="true"
                      className={index < rating ? "filled" : ""}
                    />
                  ))}
                </div>
                {t.title && t.title !== name && (
                  <h3 className="review-title">{t.title}</h3>
                )}
                <blockquote>“{t.description}”</blockquote>
                <figcaption>
                  <span>{name}</span>
                  {t.sample && <small>Sample testimonial</small>}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
