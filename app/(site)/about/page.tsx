import { published, settings } from "@/lib/content";
import { PageHead, Reviews, Story } from "@/components/sections";
export const metadata = { title: "About us" };
export default async function Page() {
  const [site, gallery, reviews] = await Promise.all([
    settings(),
    published("gallery"),
    published("testimonials"),
  ]);
  return (
    <>
      <PageHead label={site.location} title="Our story" />
      <Story site={site} image={gallery[0]} full />
      <Reviews items={reviews} heading={site.reviewsHeading} />
    </>
  );
}
