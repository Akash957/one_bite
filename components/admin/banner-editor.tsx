"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  Film,
  ImageIcon,
  ImagePlus,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  acceptBanner,
  defaultPoster,
  videoPoster,
  type BannerView,
  type MediaType,
} from "@/lib/banner-types";
import type { MediaView } from "@/lib/catalog";
import { directUpload, fileError } from "@/lib/banner-browser-upload";
import { errorMessage, request } from "@/lib/request";
import { Button } from "../ui/button";
import { Area, Field, fieldValue, slugify } from "./fields";
import { EditorHeading } from "./editor";

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function BannerEditor({
  row,
  media,
  position,
  done,
}: {
  row: BannerView | null;
  media: MediaView[];
  position: number;
  done: () => void;
}) {
  const old = row?.banner;
  const [type, setType] = useState<MediaType>(old?.mediaType ?? "image");
  const [primary, setPrimary] = useState<File | null>(null);
  const [poster, setPoster] = useState<File | null>(null);
  const [library, setLibrary] = useState(row?.mediaId ?? "");
  const [clear, setClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState<"primary" | "poster" | null>(null);
  const [previews, setPreviews] = useState({ primary: "", poster: "" });
  const controller = useRef<AbortController | null>(null);
  const previewUrls = useRef<string[]>([]);
  const libraryMedia =
    type === "image" ? media.find((m) => m.id === library) : undefined;
  const source =
    previews.primary ||
    libraryMedia?.url ||
    (old?.mediaType === type ? old.mediaUrl : "");
  const posterUrl = previews.poster || (!clear && old?.posterUrl) || undefined;
  const sourceBadge = previews.primary
    ? "New upload"
    : libraryMedia
      ? "Library"
      : source
        ? "Current"
        : "";
  useEffect(
    () => () => {
      controller.current?.abort();
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );
  function showPreview(target: "primary" | "poster", file: File | null) {
    const previous = previews[target];
    if (previous) {
      URL.revokeObjectURL(previous);
      previewUrls.current = previewUrls.current.filter(
        (url) => url !== previous,
      );
    }
    const url = file ? URL.createObjectURL(file) : "";
    if (url) previewUrls.current.push(url);
    setPreviews({ ...previews, [target]: url });
  }
  function choose(
    file: File | null | undefined,
    target: "primary" | "poster",
    input: HTMLInputElement,
  ) {
    // Reset the native input so the same file can be picked again later.
    input.value = "";
    if (!file) return;
    const problem = fileError(file, target === "poster" ? "image" : type);
    setError(problem);
    if (problem) return;
    if (target === "primary") {
      setPrimary(file);
      setLibrary("");
    } else {
      setPoster(file);
      setClear(false);
    }
    showPreview(target, file);
  }
  function switchType(next: MediaType) {
    if (next === type) return;
    setType(next);
    setPrimary(null);
    setLibrary("");
    showPreview("primary", null);
    setError("");
  }
  function selectLibrary(id: string) {
    setLibrary(id);
    setPrimary(null);
    showPreview("primary", null);
    setError("");
  }
  function removePoster() {
    setPoster(null);
    setClear(true);
    showPreview("poster", null);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (controller.current) return;
    const f = new FormData(e.currentTarget),
      get = (key: string) => fieldValue(f, key);
    if (!primary && !library && (!old || old.mediaType !== type)) {
      setError("Choose banner media before saving.");
      return;
    }
    const abort = new AbortController();
    controller.current = abort;
    const tickets: string[] = [];
    setError("");
    setBusy(true);
    async function send(file: File, mediaType: MediaType, label: string) {
      setStage(label);
      setProgress(0);
      return directUpload(
        file,
        mediaType,
        setProgress,
        abort.signal,
        (id) => tickets.push(id),
      );
    }
    try {
      const uploadId = primary
        ? await send(primary, type, "Uploading " + type)
        : undefined;
      const posterUploadId = poster
        ? await send(poster, "image", "Uploading poster")
        : undefined;
      abort.signal.throwIfAborted();
      setStage("Saving banner");
      await request("/api/admin/banners" + (row ? "/" + row.id : ""), row ? "PUT" : "POST", {
        title: get("title"),
        subtitle: get("subtitle"),
        description: get("description"),
        slug:
          get("slug") ||
          slugify(get("title")) ||
          "banner-" + crypto.randomUUID(),
        position: Number(get("position")),
        published: f.has("published"),
        buttonText: get("buttonText"),
        buttonUrl: get("buttonUrl"),
        mediaType: type,
        mediaId: type === "image" && !primary ? library || null : null,
        uploadId,
        posterUploadId,
        clearPoster: clear,
        autoplay: type === "video" ? f.has("autoplay") : (old?.autoplay ?? true),
        loop: type === "video" ? f.has("loop") : (old?.loop ?? true),
        muted: type === "video" ? f.has("muted") : (old?.muted ?? true),
        expectedUpdatedAt: row
          ? new Date(row.updatedAt).toISOString()
          : undefined,
      });
      tickets.length = 0;
      toast.success("Banner saved");
      done();
    } catch (err) {
      const message = abort.signal.aborted
        ? "Upload cancelled."
        : errorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      await Promise.allSettled(
        tickets.map((id) => request("/api/admin/banner-uploads", "DELETE", { id })),
      );
      controller.current = null;
      setBusy(false);
      setStage("");
    }
  }
  const uploadZoneClass = (target: "primary" | "poster") =>
    "upload-zone" +
    (target === "primary" && primary
      ? " has-file"
      : target === "poster" && poster
        ? " has-file"
        : "") +
    (dragging === target ? " is-dragging" : "");
  return (
    <>
      <EditorHeading
        eyebrow="Hero banners"
        title={row ? "Edit banner" : "New banner"}
        description={
          row
            ? "Update the content, media and publishing settings."
            : "Create a new hero slide for the homepage."
        }
        action={
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={done}
          >
            <ArrowLeft size={16} />
            Back to banners
          </Button>
        }
      />
      <form className="form-stack banner-editor" onSubmit={submit}>
        <fieldset disabled={busy} className="banner-editor-grid">
          <div className="banner-editor-main">
            <section className="panel editor-card">
              <header className="editor-card-head">
                <span className="editor-step" aria-hidden="true">
                  01
                </span>
                <div className="editor-card-title">
                  <h2>Content</h2>
                  <p>The headline and copy visitors see on the homepage.</p>
                </div>
              </header>
              <div className="editor-card-body">
                <Field
                  name="title"
                  title="Title"
                  hint="The main headline shown over the media."
                  required
                  maxLength={140}
                  defaultValue={row?.title}
                />
                <Field
                  name="subtitle"
                  title="Subtitle"
                  hint="A short accent phrase appended to the title."
                  maxLength={100}
                  defaultValue={row?.subtitle}
                />
                <Area
                  name="description"
                  title="Description"
                  hint="Supporting copy under the headline."
                  maxLength={4000}
                  defaultValue={row?.description}
                />
              </div>
            </section>
            <section className="panel editor-card">
              <header className="editor-card-head">
                <span className="editor-step" aria-hidden="true">
                  02
                </span>
                <div className="editor-card-title">
                  <h2>Call to action</h2>
                  <p>The button that turns a visit into an order.</p>
                </div>
              </header>
              <div className="editor-card-body">
                <div className="field-grid">
                  <Field
                    title="Button text"
                    name="buttonText"
                    hint="Keep it short, for example “Explore menu”."
                    defaultValue={old?.buttonText ?? "Explore menu"}
                    required
                    maxLength={80}
                  />
                  <Field
                    title="Button URL"
                    name="buttonUrl"
                    hint="Start with / for a page on this site."
                    defaultValue={old?.buttonUrl ?? "/menu"}
                    required
                    maxLength={2048}
                  />
                </div>
              </div>
            </section>
            <section className="panel editor-card">
              <header className="editor-card-head">
                <span className="editor-step" aria-hidden="true">
                  03
                </span>
                <div className="editor-card-title">
                  <h2>Publishing</h2>
                  <p>Control the URL, slide order and visibility.</p>
                </div>
              </header>
              <div className="editor-card-body">
                <div className="field-grid">
                  <Field
                    title="URL slug"
                    name="slug"
                    hint="Leave blank to generate it from the title."
                    defaultValue={row?.slug}
                    placeholder="Generated from title"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    maxLength={120}
                  />
                  <Field
                    title="Display order"
                    name="position"
                    hint="Lower numbers appear first in the rotation."
                    type="number"
                    min={0}
                    max={99999}
                    required
                    defaultValue={row?.position ?? position}
                  />
                </div>
                <label className="switch-row">
                  <span className="switch-copy">
                    <strong>Active on homepage</strong>
                    <small>Turn off to keep this banner as a draft.</small>
                  </span>
                  <span className="switch">
                    <input
                      type="checkbox"
                      name="published"
                      defaultChecked={row?.published ?? true}
                    />
                    <span aria-hidden="true" />
                  </span>
                </label>
              </div>
            </section>
          </div>
          <aside className="banner-editor-side">
            <section className="panel editor-card media-card">
              <header className="editor-card-head">
                <div className="editor-card-title">
                  <h2>Media</h2>
                  <p>The photo or video behind the headline.</p>
                </div>
                <div className="segmented" role="group" aria-label="Media type">
                  <button
                    type="button"
                    aria-pressed={type === "image"}
                    onClick={() => switchType("image")}
                  >
                    <ImageIcon size={14} />
                    Image
                  </button>
                  <button
                    type="button"
                    aria-pressed={type === "video"}
                    onClick={() => switchType("video")}
                  >
                    <Film size={14} />
                    Video
                  </button>
                </div>
              </header>
              <div className="editor-card-body">
                <div
                  className={"media-preview" + (source ? "" : " is-empty")}
                >
                  {source ? (
                    type === "video" ? (
                      <video
                        key={source}
                        controls
                        playsInline
                        preload="metadata"
                        poster={posterUrl}
                        src={source}
                      />
                    ) : (
                      <PreviewImage src={source} alt="Banner image preview" />
                    )
                  ) : (
                    <div className="media-empty">
                      {type === "video" ? (
                        <Film size={26} />
                      ) : (
                        <ImagePlus size={26} />
                      )}
                      <strong>No {type} selected yet</strong>
                      <span>
                        {type === "video"
                          ? "Upload an MP4 or WebM clip below."
                          : "Upload a photo or pick one from the library."}
                      </span>
                    </div>
                  )}
                  {source && (
                    <div className="media-badges">
                      <span className="media-badge">
                        {type === "video" ? (
                          <Film size={11} />
                        ) : (
                          <ImageIcon size={11} />
                        )}
                        {type}
                      </span>
                      {sourceBadge && (
                        <span className="media-badge">{sourceBadge}</span>
                      )}
                    </div>
                  )}
                </div>
                <label
                  className={uploadZoneClass("primary")}
                  onDragEnter={() => setDragging("primary")}
                  onDragLeave={() =>
                    setDragging((current) =>
                      current === "primary" ? null : current,
                    )
                  }
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => setDragging(null)}
                >
                  <input
                    key={type + "-" + library}
                    type="file"
                    accept={acceptBanner[type]}
                    onChange={(event) =>
                      choose(event.target.files?.[0], "primary", event.target)
                    }
                  />
                  <span className="upload-zone-icon">
                    {primary ? (
                      <Check size={17} />
                    ) : type === "video" ? (
                      <Film size={17} />
                    ) : (
                      <ImagePlus size={17} />
                    )}
                  </span>
                  <span className="upload-zone-text">
                    {primary ? (
                      <>
                        <strong>{primary.name}</strong>
                        <small>{formatSize(primary.size)} · Click to replace</small>
                      </>
                    ) : (
                      <>
                        <strong>
                          Drop {type === "video" ? "a video" : "an image"} here
                          or <em>browse</em>
                        </strong>
                        <small>
                          {type === "video"
                            ? "MP4 or WebM · up to 250 MB"
                            : "JPG, PNG or WebP · up to 10 MB"}
                        </small>
                      </>
                    )}
                  </span>
                </label>
                {type === "image" && (
                  <div className="library-block">
                    <div className="library-head">
                      <span>
                        {library
                          ? "Library image selected"
                          : "Or pick from the media library"}
                      </span>
                    </div>
                    {media.length ? (
                      <div
                        className="library-picker"
                        role="group"
                        aria-label="Media library"
                      >
                        {media.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="library-option"
                            aria-pressed={library === item.id}
                            title={item.label}
                            onClick={() => selectLibrary(item.id)}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.url}
                              alt={item.label}
                              loading="lazy"
                            />
                            {library === item.id && (
                              <span className="library-check">
                                <Check size={11} />
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="field-hint">
                        No images in the library yet. Upload one from Media
                        library.
                      </p>
                    )}
                  </div>
                )}
                {type === "video" && (
                  <>
                    <div className="editor-divider">Fallback poster</div>
                    {posterUrl && (
                      <div className="poster-row">
                        <div className="poster-thumb">
                          <PreviewImage
                            src={posterUrl}
                            alt="Fallback poster preview"
                          />
                        </div>
                        <div className="poster-meta">
                          <strong>{poster ? poster.name : "Current poster"}</strong>
                          <small>
                            {poster
                              ? formatSize(poster.size)
                              : "Shown while the video loads."}
                          </small>
                          <button
                            type="button"
                            className="text-link"
                            onClick={removePoster}
                          >
                            <X size={13} />
                            Remove poster
                          </button>
                        </div>
                      </div>
                    )}
                    <label
                      className={uploadZoneClass("poster")}
                      onDragEnter={() => setDragging("poster")}
                      onDragLeave={() =>
                        setDragging((current) =>
                          current === "poster" ? null : current,
                        )
                      }
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => setDragging(null)}
                    >
                      <input
                        type="file"
                        accept={acceptBanner.image}
                        key={clear ? "clear" : "keep"}
                        onChange={(event) =>
                          choose(
                            event.target.files?.[0],
                            "poster",
                            event.target,
                          )
                        }
                      />
                      <span className="upload-zone-icon">
                        <ImagePlus size={16} />
                      </span>
                      <span className="upload-zone-text">
                        <strong>
                          {posterUrl ? "Replace poster" : "Upload a poster image"}
                        </strong>
                        <small>
                          Optional · without one the first video frame is used.
                        </small>
                      </span>
                    </label>
                    <div className="option-chips">
                      {(["autoplay", "loop", "muted"] as const).map((key) => (
                        <label key={key} className="option-chip">
                          <input
                            type="checkbox"
                            name={key}
                            defaultChecked={old?.[key] ?? true}
                          />
                          {key === "autoplay"
                            ? "Autoplay"
                            : key === "loop"
                              ? "Loop"
                              : "Muted"}
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </section>
          </aside>
        </fieldset>
        {error && (
          <p role="alert" className="form-alert">
            {error}
          </p>
        )}
        <div className="banner-savebar">
          <div className="savebar-status" role="status" aria-live="polite">
            {busy ? (
              <div className="upload-progress">
                {stage}
                {stage.startsWith("Uploading") && (
                  <>
                    <span>{progress}%</span>
                    <progress aria-label={stage} value={progress} max={100} />
                  </>
                )}
              </div>
            ) : (
              <span className="savebar-note">
                {row
                  ? "Changes go live as soon as you save."
                  : "This banner joins the homepage rotation once saved."}
              </span>
            )}
          </div>
          <div className="savebar-actions">
            <Button
              type="button"
              variant="outline"
              disabled={busy && stage === "Saving banner"}
              onClick={() => (busy ? controller.current?.abort() : done())}
            >
              {busy ? "Cancel upload" : "Cancel"}
            </Button>
            <Button disabled={busy}>
              <Save size={16} />
              {busy ? "Saving…" : "Save banner"}
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}

export function PreviewImage({ src, alt }: { src: string; alt: string }) {
  // File previews use object URLs before upload.
  // eslint-disable-next-line @next/next/no-img-element
  return <img
      src={src}
      alt={alt}
      onError={(e) => {
        if (e.currentTarget.getAttribute("src") !== defaultPoster)
          e.currentTarget.src = defaultPoster;
      }}
    />;
}
export function bannerThumbnail(row: BannerView) {
  return row.banner?.mediaType === "video"
    ? videoPoster(row.banner)
    : (row.banner?.mediaUrl ?? row.media?.url ?? defaultPoster);
}
