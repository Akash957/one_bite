import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isSection } from "@/lib/catalog";
import { settings, order, withMedia, mediaFields } from "@/lib/content";
import { Collection } from "@/components/admin/collections";
import { MediaLibrary } from "@/components/admin/media-library";
import { SettingsForm } from "@/components/admin/settings";
import { Inbox } from "@/components/admin/inbox";
import { Banners } from "@/components/admin/banners";
import { SecurityPanel } from "@/components/admin/security";
import { listBanners } from "@/lib/banners";
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  await requireAdmin();
  const { section } = await params;
  if (!isSection(section)) notFound();
  if (section === "enquiries") {
    const rows = await db.enquiry.findMany({ orderBy: { createdAt: "desc" } });
    return (
      <Inbox
        messages={rows.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    );
  }
  const media = await db.media.findMany({
    select: mediaFields,
    orderBy: { createdAt: "desc" },
  });
  if (section === "settings")
    return <SettingsForm site={await settings()} media={media} />;
  if (section === "security") return <SecurityPanel />;
  if (section === "media") return <MediaLibrary media={media} />;
  if (section === "banners") return <Banners rows={await listBanners()} media={media}/>;
  const [records, categories] = await Promise.all([
    db.entry.findMany({
      where: { kind: section },
      include: withMedia,
      orderBy: [...order],
    }),
    db.entry.findMany({
      where: { kind: "categories" },
      include: withMedia,
      orderBy: [...order],
    }),
  ]);
  return (
    <Collection
      key={section}
      kind={section}
      records={records}
      categories={categories}
      media={media}
    />
  );
}
