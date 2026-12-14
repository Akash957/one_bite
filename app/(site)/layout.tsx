import type { Metadata } from "next";
import { settings } from "@/lib/content";
import { Navigation } from "@/components/navigation";
import { Footer } from "@/components/footer";
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const site = await settings();
  return {
    title: { default: site.seoTitle, template: "%s | " + site.name },
    description: site.seoDescription,
    openGraph: {
      siteName: site.name,
      title: site.seoTitle,
      description: site.seoDescription,
    },
  };
}
export default async function RestaurantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const site = await settings();
  return (
    <>
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <Navigation site={site} />
      <main id="content">{children}</main>
      <Footer site={site} />
    </>
  );
}
