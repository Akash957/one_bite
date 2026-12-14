import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cache } from "react";
import { db } from "@/lib/db";
import { withMedia } from "@/lib/content";
import { money } from "@/lib/catalog";
import { Picture } from "@/components/picture";
import { Button } from "@/components/ui/button";
type Props = { params: Promise<{ slug: string }> };
const dish = cache(async (slug: string) => {
  const item = await db.entry.findUnique({
    where: {
      kind_slug: { kind: "dishes", slug },
      published: true,
      category: { published: true },
    },
    include: {
      ...withMedia,
      category: { select: { title: true, slug: true } },
    },
  });
  return item ?? notFound();
});
export async function generateMetadata({ params }: Props) {
  const item = await dish((await params).slug);
  return { title: item.title, description: item.description };
}
export default async function Dish({ params }: Props) {
  const item = await dish((await params).slug);
  return (
    <article className="wrap detail">
      <Link className="text-link" href="/menu">
        <ArrowLeft size={16} /> Back to menu
      </Link>
      <div className="detail-grid">
        <div className="detail-photo">
          <Picture
            media={item.media}
            priority
            sizes="(max-width: 700px) 100vw, 50vw"
          />
        </div>
        <div>
          <div className="eyebrow">{item.category?.title}</div>
          <h1>
            {item.title}
            <i>.</i>
          </h1>
          {item.diet && <span className="pill">{item.diet}</span>}
          <p>{item.description}</p>
          <div className="detail-price">
            {money(item.price)}{" "}
            {item.sample && <small>Sample menu price</small>}
          </div>
          <Button asChild>
            <Link href="/contact">
              Ask about this dish <ArrowRight size={16} />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
