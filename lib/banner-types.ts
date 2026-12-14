import type { EntryView } from "./catalog";

export type MediaType = "image" | "video";
export type BannerOptions = { mediaType: MediaType; mediaUrl: string; posterUrl: string | null; buttonText: string; buttonUrl: string; autoplay: boolean; loop: boolean; muted: boolean };
export type BannerView = EntryView & { banner: BannerOptions | null; updatedAt: Date | string };
export const bannerMime = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "video/mp4": "mp4", "video/webm": "webm",
} as const;
export const bannerLimits = { image: 10 * 1024 ** 2, video: 250 * 1024 ** 2 };
export const acceptBanner = { image: "image/jpeg,image/png,image/webp", video: "video/mp4,video/webm" };
export const defaultPoster = "/images/interior.webp";
export function videoPoster(b: BannerOptions) {
  return b.posterUrl || b.mediaUrl.replace("/video/upload/", "/video/upload/so_0,c_limit,w_1440,q_auto/").replace(/\.(mp4|webm)$/i, ".jpg");
}
