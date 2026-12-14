import { published } from "@/lib/content";
import { MenuGrid } from "@/components/menu";
import { PageHead } from "@/components/sections";
export const metadata = { title: "Food menu" };
export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const [dishes, categories, query] = await Promise.all([
    published("dishes"),
    published("categories"),
    searchParams,
  ]);
  const selected =
    categories.find((c) => c.slug === query.category)?.slug || "";
  return (
    <>
      <PageHead label="One Bite kitchen" title="The menu">
        Browse our dishes by category, ingredient or dietary preference.
      </PageHead>
      <MenuGrid
        key={selected}
        dishes={dishes}
        categories={categories}
        initialCategory={selected}
      />
    </>
  );
}
