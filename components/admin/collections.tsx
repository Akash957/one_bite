"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Eye,
  EyeOff,
  Save,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import {
  type Kind,
  type EntryView,
  type MediaView,
  labels,
  diets,
  money,
} from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";
import { Area, Field, MediaSelect, fieldValue, slugify } from "./fields";
import { Button } from "../ui/button";
import { Confirm } from "../ui/confirm";
import { Picture } from "../picture";

const singular: Record<Kind, string> = {
  banners: "banner",
  categories: "category",
  dishes: "menu item",
  offers: "offer",
  gallery: "gallery photo",
  testimonials: "testimonial",
};
type Props = {
  kind: Kind;
  records: EntryView[];
  categories: EntryView[];
  media: MediaView[];
};
export function Collection({ kind, records, categories, media }: Props) {
  const router = useRouter();
  const [editor, setEditor] = useState<EntryView | "new" | null>(null);
  const [remove, setRemove] = useState<EntryView | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const row = editor === "new" ? null : editor;
  const hasPrice = kind === "dishes" || kind === "offers";
  const visible = records.filter((r) =>
    r.title.toLowerCase().includes(search.toLowerCase()),
  );
  const api = "/api/admin/" + kind;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const get = (n: string) => fieldValue(data, n);
    const title = get("title");
    const payload = {
      title,
      slug: get("slug") || slugify(title),
      subtitle: get("subtitle"),
      description: get("description"),
      mediaId: get("mediaId") || null,
      categoryId: get("categoryId") || null,
      price: get("price") ? Math.round(Number(get("price")) * 100) : null,
      diet: get("diet"),
      featured: data.has("featured"),
      published: data.has("published"),
      sample: data.has("sample"),
      position: Number(get("position")),
      ...(kind === "testimonials"
        ? {
            rating: Number(get("rating") || 5),
            authorName: get("authorName"),
            authorEmail: get("authorEmail"),
          }
        : {}),
    };
    setBusy(true);
    try {
      await request(
        api + (row ? "/" + row.id : ""),
        row ? "PUT" : "POST",
        payload,
      );
      toast.success("Changes saved");
      setEditor(null);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  async function destroy() {
    if (!remove) return;
    setBusy(true);
    try {
      await request(api + "/" + remove.id, "DELETE");
      toast.success("Record deleted");
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRemove(null);
      setBusy(false);
    }
  }
  if (editor)
    return (
      <>
        <div className="admin-heading">
          <div className="eyebrow">{labels[kind]}</div>
          <h1>
            {row ? "Edit" : "New"} {singular[kind]}
            <i>.</i>
          </h1>
        </div>
        <form
          key={row?.id || "new"}
          className="panel editor form-stack"
          onSubmit={save}
        >
          <Field
            title={kind === "testimonials" ? "Review title" : "Title"}
            name="title"
            required
            maxLength={140}
            defaultValue={row?.title}
          />
          {kind === "testimonials" && (
            <>
              <div className="field-grid">
                <Field
                  title="Guest name"
                  name="authorName"
                  required
                  maxLength={100}
                  defaultValue={row?.authorName}
                />
                <Field
                  title="Email address"
                  name="authorEmail"
                  type="email"
                  maxLength={254}
                  defaultValue={row?.authorEmail}
                />
              </div>
              <label>
                Rating
                <select
                  name="rating"
                  defaultValue={String(row?.rating ?? 5)}
                >
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating} {rating === 1 ? "star" : "stars"}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <Field
            title="URL slug"
            placeholder="Generated from the title when empty"
            name="slug"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={120}
            defaultValue={row?.slug}
          />
          {(kind === "banners" || kind === "offers") && (
            <Field
              title={kind === "banners" ? "Accent headline" : "Offer label"}
              name="subtitle"
              maxLength={100}
              defaultValue={row?.subtitle}
            />
          )}
          <Area
            title={kind === "testimonials" ? "Guest review" : "Description"}
            name="description"
            required={kind === "testimonials"}
            maxLength={4000}
            defaultValue={row?.description}
          />
          <MediaSelect
            items={media}
            value={row?.mediaId}
            required={kind === "gallery" || kind === "banners"}
          />
          {kind === "dishes" && (
            <div className="field-grid">
              <label>
                Category
                <select
                  name="categoryId"
                  defaultValue={row?.categoryId || ""}
                  required
                >
                  <option value="">Choose category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Dietary label
                <select name="diet" defaultValue={row?.diet || ""}>
                  <option value="">Unspecified</option>
                  {diets.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <div className="field-grid">
            {hasPrice && (
              <Field
                title="Price (₹)"
                type="number"
                name="price"
                min="0"
                max="1000000"
                step="0.01"
                defaultValue={row?.price == null ? "" : row.price / 100}
              />
            )}
            <Field
              title="Display order"
              name="position"
              type="number"
              min="0"
              max="99999"
              defaultValue={row?.position ?? 0}
              required
            />
          </div>
          <div className="check-row">
            <label>
              <input
                type="checkbox"
                name="published"
                defaultChecked={row?.published ?? true}
              />{" "}
              Published
            </label>
            {(hasPrice || kind === "testimonials") && (
              <label>
                <input
                  type="checkbox"
                  name="sample"
                  defaultChecked={row?.sample ?? true}
                />{" "}
                Sample content
              </label>
            )}
            {kind === "dishes" && (
              <label>
                <input
                  type="checkbox"
                  name="featured"
                  defaultChecked={row?.featured}
                />{" "}
                House favourite
              </label>
            )}
          </div>
          <div className="form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditor(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button disabled={busy}>
              <Save size={16} />
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </>
    );
  return (
    <>
      <div className="admin-heading header-row">
        <div>
          <div className="eyebrow">Website content</div>
          <h1>
            {labels[kind]}
            <i>.</i>
          </h1>
        </div>
        <Button onClick={() => setEditor("new")}>
          <Plus size={16} /> Add {singular[kind]}
        </Button>
      </div>
      <div className="panel records">
        <label className="search-field">
          <Search size={17} />
          <input
            aria-label="Search records"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={"Search " + labels[kind].toLowerCase()}
          />
        </label>
        {kind === "testimonials" ? (
          visible.length ? (
            <div className="table-scroll">
              <table className="admin-table testimonial-table">
                <thead>
                  <tr>
                    <th>SL</th>
                    <th>Title</th>
                    <th>Name</th>
                    <th>Review Text</th>
                    <th>Rating</th>
                    <th>Email Address</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item, index) => (
                    <tr key={item.id}>
                      <td className="table-index">{index + 1}</td>
                      <td>
                        <strong>{item.title}</strong>
                        <small className="table-status">
                          {item.published ? "Published" : "Draft"}
                        </small>
                      </td>
                      <td>{item.authorName || "—"}</td>
                      <td className="table-review">{item.description}</td>
                      <td>
                        <span className="table-rating">
                          <Star size={14} aria-hidden="true" />
                          {item.rating ?? 5}/5
                        </span>
                      </td>
                      <td>
                        {item.authorEmail ? (
                          <a href={"mailto:" + item.authorEmail}>
                            {item.authorEmail}
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            disabled={busy}
                            aria-label={"Edit " + item.title}
                            onClick={() => setEditor(item)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            disabled={busy}
                            aria-label={"Delete " + item.title}
                            onClick={() => setRemove(item)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-list">No matching testimonials.</p>
          )
        ) : (
          <>
            {visible.map((item) => (
              <div className="record" key={item.id}>
                {item.media && (
                  <div className="record-thumb">
                    <Picture media={item.media} sizes="60px" />
                  </div>
                )}
                <div className="record-title">
                  <strong>{item.title}</strong>
                  <small>
                    {hasPrice ? money(item.price) + " · " : ""}
                    {item.slug}
                  </small>
                </div>
                <span className="record-status">
                  {item.published ? <Eye size={14} /> : <EyeOff size={14} />}{" "}
                  {item.published ? "Published" : "Draft"}
                </span>
                <div className="row-actions">
                  <button
                    disabled={busy}
                    aria-label={"Edit " + item.title}
                    onClick={() => setEditor(item)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    disabled={busy}
                    aria-label={"Delete " + item.title}
                    onClick={() => setRemove(item)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            {!visible.length && (
              <p className="empty-list">No matching records.</p>
            )}
          </>
        )}
      </div>
      <Confirm
        open={!!remove}
        onOpenChange={(open) => {
          if (!open) setRemove(null);
        }}
        title={"Delete " + singular[kind] + "?"}
        onConfirm={destroy}
      >
        “{remove?.title}” will be removed from the website.
      </Confirm>
    </>
  );
}
