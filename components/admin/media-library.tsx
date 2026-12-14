"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Upload,
  Replace,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { type MediaView } from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";
import { Button } from "../ui/button";
import { Confirm } from "../ui/confirm";
import { Picture } from "../picture";
import { Field, fieldValue } from "./fields";
import {
  EditorCard,
  EditorHeading,
  EditorLayout,
  SaveBar,
} from "./editor";

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MediaLibrary({ media }: { media: MediaView[] }) {
  const [edit, setEdit] = useState<MediaView | "new" | null>(null);
  const [remove, setRemove] = useState<MediaView | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const previewRef = useRef("");
  const router = useRouter();
  const row = edit === "new" ? null : edit;

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  function clearFile() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPreview("");
    setFile(null);
    setError("");
  }
  function open(next: MediaView | "new") {
    clearFile();
    setEdit(next);
  }
  function close() {
    clearFile();
    setEdit(null);
  }
  function choose(next: File | null | undefined) {
    if (!next) return;
    clearFile();
    const problem = !next.type.startsWith("image/")
      ? "Choose a JPG, PNG, WebP or AVIF image."
      : next.size > 4 * 1024 * 1024
        ? "Choose an image under 4 MB."
        : "";
    if (problem) {
      setError(problem);
      toast.error(problem);
      return;
    }
    const url = URL.createObjectURL(next);
    previewRef.current = url;
    setPreview(url);
    setFile(next);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Choose an image to upload.");
      toast.error("Choose an image to upload.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("Choose an image under 4 MB.");
      toast.error("Choose an image under 4 MB.");
      return;
    }
    const data = new FormData(e.currentTarget);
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
      clearFile();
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
  if (edit) {
    const source = preview || row?.url || "";
    const zoneClass =
      "upload-zone" +
      (file ? " has-file" : "") +
      (dragging ? " is-dragging" : "");
    return (
      <>
        <EditorHeading
          eyebrow="Media library"
          title={row ? "Replace image" : "Upload image"}
          description={
            row
              ? "Replacing this photo updates every place that uses it."
              : "Add a new photo to the library so it can be used across the website."
          }
          action={
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={close}
            >
              <ArrowLeft size={16} />
              Back to media library
            </Button>
          }
        />
        <form className="admin-editor form-stack" onSubmit={save}>
          <fieldset className="editor-fieldset" disabled={busy}>
            <EditorLayout
              sideFirst
              aside={
                <EditorCard
                  title="Preview"
                  description="The image that will appear on the website."
                  className="media-card"
                >
                  <div
                    className={"media-preview" + (source ? "" : " is-empty")}
                  >
                    {source ? (
                      // Local uploads and Cloudinary URLs are both served as plain files.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={source}
                        alt={
                          preview
                            ? "Selected image preview"
                            : row?.label || "Current image"
                        }
                      />
                    ) : (
                      <div className="media-empty">
                        <ImagePlus size={26} />
                        <strong>No image selected yet</strong>
                        <span>
                          Drop a photo in the upload area or browse your files.
                        </span>
                      </div>
                    )}
                    {source && (
                      <div className="media-badges">
                        <span className="media-badge">
                          {preview ? "New upload" : "Current"}
                        </span>
                      </div>
                    )}
                  </div>
                  <p className="field-hint">
                    JPG, PNG, WebP or AVIF · up to 4 MB. A square photo works
                    best for logo slots.
                  </p>
                </EditorCard>
              }
            >
              <EditorCard
                step="01"
                title="Image details"
                description="Describe the photo so it can be found and used confidently."
              >
                <Field
                  title="Image description (alt text)"
                  name="label"
                  defaultValue={row?.label}
                  required
                  maxLength={160}
                  hint="Used by screen readers and search engines."
                />
              </EditorCard>
              <EditorCard
                step="02"
                title="Image file"
                description={
                  row
                    ? "Choose a new file to replace the current image."
                    : "Choose the photo you want to add to the library."
                }
              >
                <label
                  className={zoneClass}
                  onDragEnter={() => setDragging(true)}
                  onDragLeave={() => setDragging(false)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    choose(event.dataTransfer.files?.[0]);
                  }}
                >
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(event) => choose(event.target.files?.[0])}
                  />
                  <span className="upload-zone-icon">
                    {file ? <Check size={17} /> : <Upload size={17} />}
                  </span>
                  <span className="upload-zone-text">
                    {file ? (
                      <>
                        <strong>{file.name}</strong>
                        <small>
                          {formatSize(file.size)} · Click or drop to replace
                        </small>
                      </>
                    ) : (
                      <>
                        <strong>
                          Drop an image here or <em>browse</em>
                        </strong>
                        <small>JPG, PNG, WebP or AVIF · up to 4 MB</small>
                      </>
                    )}
                  </span>
                </label>
                {error && (
                  <p role="alert" className="form-alert">
                    {error}
                  </p>
                )}
              </EditorCard>
            </EditorLayout>
          </fieldset>
          <SaveBar
            note={
              row
                ? "This replaces the image everywhere it is used."
                : "The image becomes available in every media picker."
            }
            busy={busy}
            onCancel={close}
            saveLabel={row ? "Replace image" : "Upload image"}
            savingLabel={row ? "Replacing…" : "Uploading…"}
          />
        </form>
      </>
    );
  }
  return (
    <>
      <EditorHeading
        eyebrow="Website content"
        title="Media library"
        description="Every photo used on the website, ready to pick from any form."
        action={
          <Button onClick={() => open("new")}>
            <Upload size={16} /> Upload image
          </Button>
        }
      />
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
                  onClick={() => open(m)}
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
