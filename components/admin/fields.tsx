import type { ComponentProps } from "react";
import type { MediaView } from "@/lib/catalog";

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
}: {
  items: MediaView[];
  value?: string | null;
  name?: string;
  title?: string;
  required?: boolean;
}) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={value || ""} required={required}>
        <option value="">Select an image</option>
        {items.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
    </label>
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
