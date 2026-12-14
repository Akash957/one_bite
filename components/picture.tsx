import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";
import type { MediaView } from "@/lib/catalog";

export function Picture({
  media,
  sizes = "100vw",
  priority = false,
  decorative = false,
}: {
  media?: MediaView | null;
  sizes?: string;
  priority?: boolean;
  decorative?: boolean;
}) {
  if (!media)
    return (
      <span className="empty-photo" aria-label="Image pending">
        <UtensilsCrossed size={32} />
      </span>
    );
  // Cloudinary handles responsive delivery at its CDN. Local files use Next's optimizer.
  if (media.url.startsWith("https://res.cloudinary.com/")) {
    const resize = (width: number) =>
      media.url.replace(
        "/image/upload/",
        "/image/upload/f_auto,q_auto,c_limit,w_" + width + "/",
      );
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Cloudinary supplies responsive formats and widths.
      <img
        className="cover-img"
        alt={decorative ? "" : media.label}
        src={resize(priority ? 1400 : 640)}
        srcSet={[320, 480, 640, 960, 1400, 1920]
          .map((w) => resize(w) + " " + w + "w")
          .join(", ")}
        sizes={sizes}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
      />
    );
  }
  return (
    <Image
      src={media.url}
      alt={decorative ? "" : media.label}
      fill
      className="cover-img"
      sizes={sizes}
      priority={priority}
    />
  );
}
