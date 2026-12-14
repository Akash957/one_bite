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
  Star,
  ArrowLeft,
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
import {
  Area,
  Field,
  MediaSelect,
  RatingField,
  fieldValue,
  slugify,
} from "./fields";
import {
  EditorCard,
  EditorHeading,
  EditorLayout,
  SaveBar,
  SwitchField,
} from "./editor";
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
const contentHelp: Record<Kind, string> = {
  banners: "The headline, supporting copy and URL for this banner.",
  categories: "The category name, description and URL used on the menu.",
  dishes: "The dish name, description and URL shown on the menu.",
  offers: "The offer headline, label and description shown on the website.",
  gallery: "The photo caption and description shown in the gallery.",
  testimonials: "The review title and text shown on the homepage.",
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
  const hasDetails =
    kind === "testimonials" || kind === "dishes" || kind === "offers";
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
        <EditorHeading
          eyebrow={labels[kind]}
          title={(row ? "Edit " : "New ") + singular[kind]}
          description={
            row
              ? "Update the details below and save when you are ready."
              : "Fill in the details below. You can keep it as a draft until it is ready."
          }
          action={
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setEditor(null)}
            >
              <ArrowLeft size={16} />
              Back to {labels[kind].toLowerCase()}
            </Button>
          }
        />
        <form
          key={row?.id || "new"}
          className="admin-editor form-stack"
          onSubmit={save}
        >
          <fieldset className="editor-fieldset" disabled={busy}>
            <EditorLayout
              aside={
                <>
                  <EditorCard
                    title="Media"
                    description={
                      kind === "gallery"
                        ? "Required. Pick the photo shown in the gallery."
                        : "Pick a photo from the media library."
                    }
                    className="media-card"
                  >
                    <MediaSelect
                      items={media}
                      value={row?.mediaId}
                      required={kind === "gallery" || kind === "banners"}
                    />
                  </EditorCard>
                  <EditorCard
                    step={hasDetails ? "03" : "02"}
                    title="Publishing"
                    description="Control visibility and ordering on the website."
                  >
                    <Field
                      title="Display order"
                      name="position"
                      type="number"
                      min="0"
                      max="99999"
                      hint="Lower numbers appear first."
                      defaultValue={row?.position ?? 0}
                      required
                    />
                    <SwitchField
                      name="published"
                      title="Published"
                      description="Turn off to keep this as a draft."
                      defaultChecked={row?.published ?? true}
                    />
                    {(hasPrice || kind === "testimonials") && (
                      <SwitchField
                        name="sample"
                        title="Sample content"
                        description="Show a small “sample” note on the website."
                        defaultChecked={row?.sample ?? true}
                      />
                    )}
                    {kind === "dishes" && (
                      <SwitchField
                        name="featured"
                        title="House favourite"
                        description="Feature this dish in the highlights."
                        defaultChecked={row?.featured}
                      />
                    )}
                  </EditorCard>
                </>
              }
            >
              <EditorCard
                step="01"
                title="Content"
                description={contentHelp[kind]}
              >
                <Field
                  title={kind === "testimonials" ? "Review title" : "Title"}
                  name="title"
                  required
                  maxLength={140}
                  defaultValue={row?.title}
                />
                {kind === "banners" || kind === "offers" ? (
                  <div className="field-grid">
                    <Field
                      title="URL slug"
                      placeholder="Generated from the title"
                      name="slug"
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      maxLength={120}
                      hint="Leave blank to generate it from the title."
                      defaultValue={row?.slug}
                    />
                    <Field
                      title={
                        kind === "banners" ? "Accent headline" : "Offer label"
                      }
                      name="subtitle"
                      maxLength={100}
                      defaultValue={row?.subtitle}
                    />
                  </div>
                ) : (
                  <Field
                    title="URL slug"
                    placeholder="Generated from the title"
                    name="slug"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    maxLength={120}
                    hint="Leave blank to generate it from the title."
                    defaultValue={row?.slug}
                  />
                )}
                <Area
                  title={
                    kind === "testimonials" ? "Guest review" : "Description"
                  }
                  name="description"
                  required={kind === "testimonials"}
                  maxLength={4000}
                  hint={
                    kind === "testimonials"
                      ? "The review as written by the guest."
                      : "Shown on the public website."
                  }
                  defaultValue={row?.description}
                />
              </EditorCard>
              {hasDetails && (
                <EditorCard
                  step="02"
                  title={
                    kind === "testimonials"
                      ? "Guest review"
                      : kind === "offers"
                        ? "Offer details"
                        : "Menu details"
                  }
                  description={
                    kind === "testimonials"
                      ? "Who wrote the review and how they rated their visit."
                      : kind === "offers"
                        ? "Pricing and the details guests see with this offer."
                        : "Category, dietary label and price."
                  }
                >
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
                      <RatingField value={row?.rating ?? 5} />
                    </>
                  )}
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
                  {hasPrice && (
                    <Field
                      title="Price (₹)"
                      type="number"
                      name="price"
                      min="0"
                      max="1000000"
                      step="0.01"
                      hint="Leave blank to show “Ask for price”."
                      defaultValue={row?.price == null ? "" : row.price / 100}
                    />
                  )}
                </EditorCard>
              )}
            </EditorLayout>
          </fieldset>
          <SaveBar
            note={
              row
                ? "Changes go live as soon as you save."
                : "This " +
                  singular[kind] +
                  " appears on the website once published."
            }
            busy={busy}
            onCancel={() => setEditor(null)}
            saveLabel={"Save " + singular[kind]}
          />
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
