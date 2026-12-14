export const kinds = [
  "banners",
  "categories",
  "dishes",
  "offers",
  "gallery",
  "testimonials",
] as const;
export type Kind = (typeof kinds)[number];
export const labels: Record<Kind, string> = {
  banners: "Hero banners",
  categories: "Categories",
  dishes: "Menu items",
  offers: "Offers & combos",
  gallery: "Gallery",
  testimonials: "Testimonials",
};
export const sections = [
  ...kinds,
  "enquiries",
  "media",
  "settings",
  "security",
] as const;
export type Section = (typeof sections)[number];
export function isKind(value: string): value is Kind {
  return kinds.some((kind) => kind === value);
}
export function isSection(value: string): value is Section {
  return sections.some((section) => section === value);
}
export const diets = ["Vegetarian", "Non-vegetarian", "Vegan"] as const;
export const statuses = ["New", "In progress", "Closed"] as const;
export function money(paise: number | null) {
  return paise === null
    ? "Ask for price"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
      }).format(paise / 100);
}
export type MediaView = { id: string; label: string; url: string };
export type EntryView = {
  id: string;
  kind: Kind;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  mediaId: string | null;
  media: MediaView | null;
  categoryId: string | null;
  price: number | null;
  rating: number | null;
  authorName: string;
  authorEmail: string;
  published: boolean;
  sample: boolean;
  featured: boolean;
  diet: string;
  position: number;
};
export type SiteSettings = {
  name: string;
  location: string;
  aboutTitle: string;
  aboutText: string;
  menuHeading: string;
  offersHeading: string;
  reviewsHeading: string;
  phone: string;
  whatsapp: string;
  email: string;
  openingHours: string;
  openingHoursShort: string;
  facebookUrl: string;
  instagramUrl: string;
  privacyText: string;
  termsText: string;
  mapQuery: string;
  seoTitle: string;
  seoDescription: string;
  logoId: string | null;
  logo: MediaView | null;
  footerLogoId: string | null;
  footerLogo: MediaView | null;
};
export type EnquiryView = {
  id: string;
  name: string;
  email: string;
  message: string;
  status: string;
  createdAt: string;
};
