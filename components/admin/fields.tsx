import type { ComponentProps } from "react";
import { Check, ImageOff, Star } from "lucide-react";
import { statuses, type MediaView } from "@/lib/catalog";
import { Picture } from "../picture";

export function Field({
  title,
  hint,
  ...props
}: ComponentProps<"input"> & { title: string; hint?: string }) {
  return (
    <label>
      {title}
      <input {...props} />
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}
export function Area({
  title,
  hint,
  ...props
}: ComponentProps<"textarea"> & { title: string; hint?: string }) {
  return (
    <label>
      {title}
      <textarea rows={4} {...props} />
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}
export function MediaSelect({
  items,
  value,
  name = "mediaId",
  title = "Image",
  required = false,
  variant = "grid",
}: {
  items: MediaView[];
  value?: string | null;
  name?: string;
  title?: string;
  required?: boolean;
  variant?: "grid" | "strip";
}) {
  return (
    <fieldset className="media-field">
      <legend>
        {title}
        {!required && <span className="field-tag">Optional</span>}
      </legend>
      {items.length ? (
        <div
          className={
            "media-choice-grid" + (variant === "strip" ? " is-strip" : "")
          }
        >
          {!required && (
            <label className="media-choice is-empty">
              <input type="radio" name={name} value="" defaultChecked={!value} />
              <span className="media-choice-thumb">
                <ImageOff size={19} aria-hidden="true" />
              </span>
              <span className="media-choice-label">No image</span>
            </label>
          )}
          {items.map((m) => (
            <label key={m.id} className="media-choice">
              <input
                type="radio"
                name={name}
                value={m.id}
                defaultChecked={value === m.id}
                required={required}
              />
              <span className="media-choice-thumb">
                <Picture media={m} sizes="180px" decorative />
                <span className="media-choice-check">
                  <Check size={11} aria-hidden="true" />
                </span>
              </span>
              <span className="media-choice-label" title={m.label}>
                {m.label}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="field-hint">
          No images in the library yet. Upload one in Media library first.
        </p>
      )}
    </fieldset>
  );
}
export function RatingField({ value = 5 }: { value?: number | null }) {
  const selected = value ?? 5;
  return (
    <fieldset className="rating-field">
      <legend>Rating</legend>
      <div className="rating-options">
        {[5, 4, 3, 2, 1].map((rating) => (
          <label key={rating} className="rating-option">
            <input
              type="radio"
              name="rating"
              value={rating}
              defaultChecked={selected === rating}
            />
            <Star size={14} aria-hidden="true" />
            <span>{rating}</span>
          </label>
        ))}
      </div>
      <small className="field-hint">
        Shown as stars in the public reviews section.
      </small>
    </fieldset>
  );
}
export function StatusField({ value = "New" }: { value?: string }) {
  return (
    <fieldset className="status-field">
      <legend>Status</legend>
      <div className="status-options">
        {statuses.map((status) => (
          <label
            key={status}
            className={
              "status-option " +
              status.toLowerCase().replace(/\s+/g, "-")
            }
          >
            <input
              type="radio"
              name="status"
              value={status}
              defaultChecked={value === status}
              required
            />
            <span className="status-dot" aria-hidden="true" />
            <span>{status}</span>
          </label>
        ))}
      </div>
      <small className="field-hint">
        Move the enquiry through your team’s workflow.
      </small>
    </fieldset>
  );
}
export function fieldValue(data: FormData, name: string) {
  return String(data.get(name) ?? "").trim();
}
export function slugify(title: string) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
