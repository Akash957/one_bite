import { published } from "@/lib/content";
import { Offers, PageHead } from "@/components/sections";
export const metadata = { title: "Offers & combos" };
export default async function Page() {
  const items = await published("offers");
  return (
    <>
      <PageHead label="One Bite kitchen" title="Offers & combos" />
      <section className="wrap sub-section">
        {items.length ? (
          <Offers items={items} />
        ) : (
          <p>Check back for upcoming offers.</p>
        )}
      </section>
    </>
  );
}
