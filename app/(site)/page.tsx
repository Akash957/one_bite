import Link from "next/link";
import { Asterisk, ArrowRight, Ticket } from "lucide-react";
import { published, settings } from "@/lib/content";
import { listBanners } from "@/lib/banners";
import { Hero } from "@/components/hero";
import { MenuGrid } from "@/components/menu";
import { Offers, Reviews, Story } from "@/components/sections";
import { BookingHelp } from "@/components/booking";

export default async function Home() {
  const [banners, categories, dishes, offers, gallery, testimonials, site] =
    await Promise.all([
      listBanners(true),
      published("categories"),
      published("dishes"),
      published("offers"),
      published("gallery"),
      published("testimonials"),
      settings(),
    ]);
  return (
    <>
      <Hero banners={banners} location={site.location} />
      {!!categories.length && (
        <nav aria-label="Food categories" className="food-strip">
          <div className="wrap">
            {categories.map((c) => (
              <Link key={c.id} href={"/menu?category=" + c.slug}>
                <Asterisk size={19} />
                {c.title}
              </Link>
            ))}
          </div>
        </nav>
      )}
      <MenuGrid
        home
        heading={site.menuHeading}
        dishes={dishes.filter((d) => d.featured)}
        categories={categories}
      />
      {!!offers.length && (
        <section className="offer-section">
          <div className="wrap">
            <div className="section-heading">
              <div>
                <div className="eyebrow">
                  <Ticket size={15} /> Offers & combos
                </div>
                <h2>
                  {site.offersHeading}
                  <i>.</i>
                </h2>
              </div>
              <Link className="text-link" href="/offers">
                All offers <ArrowRight size={16} />
              </Link>
            </div>
            <Offers items={offers.slice(0, 2)} />
          </div>
        </section>
      )}
      <Story site={site} image={gallery[0]} />
      <Reviews items={testimonials} heading={site.reviewsHeading} />
      <BookingHelp site={site} />
    </>
  );
}
