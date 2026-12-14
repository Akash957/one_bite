import Link from "next/link";
import { ArrowRight, Utensils, Ticket, Inbox, Image } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
export default async function Dashboard() {
  await requireAdmin();
  const [dishes, offers, enquiries, media, recent] = await Promise.all([
    db.entry.count({ where: { kind: "dishes" } }),
    db.entry.count({ where: { kind: "offers" } }),
    db.enquiry.count({ where: { status: "New" } }),
    db.media.count(),
    db.enquiry.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const cards = [
    ["Menu items", dishes, "dishes", Utensils],
    ["Offers & combos", offers, "offers", Ticket],
    ["New enquiries", enquiries, "enquiries", Inbox],
    ["Library images", media, "media", Image],
  ] as const;
  return (
    <>
      <div className="admin-heading">
        <div className="eyebrow">Restaurant CMS</div>
        <h1>
          Dashboard<i>.</i>
        </h1>
      </div>
      <div className="stat-grid">
        {cards.map(([label, count, url, Icon]) => (
          <Link key={url} className="panel stat-card" href={"/admin/" + url}>
            <Icon size={21} />
            <strong>{count}</strong>
            <span>
              {label}
              <ArrowRight size={15} />
            </span>
          </Link>
        ))}
      </div>
      <section className="panel admin-block">
        <h2>Latest enquiries</h2>
        {recent.length ? (
          recent.map((r) => (
            <Link className="inbox-line" key={r.id} href="/admin/enquiries">
              <strong>{r.name}</strong>
              <span>{r.message}</span>
              <small>{r.status}</small>
            </Link>
          ))
        ) : (
          <p>New customer messages will appear here.</p>
        )}
      </section>
    </>
  );
}
