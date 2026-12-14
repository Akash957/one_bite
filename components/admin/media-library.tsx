"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Upload, Replace, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { type MediaView } from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";
import { Button } from "../ui/button";
import { Confirm } from "../ui/confirm";
import { Picture } from "../picture";
import { Field, fieldValue } from "./fields";
export function MediaLibrary({ media }: { media: MediaView[] }) {
  const [edit, setEdit] = useState<MediaView | "new" | null>(null);
  const [remove, setRemove] = useState<MediaView | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const row = edit === "new" ? null : edit;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024) {
      toast.error("Choose an image under 4 MB.");
      return;
    }
    setBusy(true);
    try {
      await request(
        "/api/admin/media" +
          (row ? "/" + row.id : "") +
          "?label=" +
          encodeURIComponent(fieldValue(data, "label")),
        row ? "PUT" : "POST",
        file,
      );
      setEdit(null);
      toast.success(
        row ? "Image replaced across the website" : "Image uploaded",
      );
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
      await request("/api/admin/media/" + remove.id, "DELETE");
      toast.success("Image removed");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRemove(null);
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-heading header-row">
        <div>
          <div className="eyebrow">Cloudinary</div>
          <h1>
            Media library<i>.</i>
          </h1>
        </div>
        {!edit && (
          <Button onClick={() => setEdit("new")}>
            <Upload size={16} /> Upload image
          </Button>
        )}
      </div>
      {edit ? (
        <form className="panel editor form-stack" onSubmit={save}>
          <h2>{row ? "Replace image" : "Upload image"}</h2>
          {row && <p>Replacing this photo updates every place that uses it.</p>}
          <Field
            title="Image description (alt text)"
            name="label"
            defaultValue={row?.label}
            required
            maxLength={160}
          />
          <Field
            title="Image file · up to 4 MB"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            name="file"
            required
          />
          <div className="form-actions">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setEdit(null)}
            >
              Cancel
            </Button>
            <Button disabled={busy}>
              {busy ? "Uploading…" : "Save image"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="media-grid">
          {media.map((m) => (
            <article className="panel media-tile" key={m.id}>
              <div className="library-photo">
                <Picture media={m} sizes="(max-width: 620px) 90vw, 25vw" />
              </div>
              <div>
                <strong>{m.label}</strong>
                <div className="row-actions">
                  <button
                    onClick={() => setEdit(m)}
                    aria-label={"Replace " + m.label}
                  >
                    <Replace size={15} /> Replace
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => setRemove(m)}
                    aria-label={"Delete " + m.label}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
          {!media.length && (
            <p>Upload your first image to use it on the website.</p>
          )}
        </div>
      )}
      <Confirm
        open={!!remove}
        onOpenChange={(o) => {
          if (!o) setRemove(null);
        }}
        title="Delete image?"
        onConfirm={destroy}
      >
        “{remove?.label}” will be removed from the library and Cloudinary.
        Images in use must be unlinked first.
      </Confirm>
    </>
  );
}
