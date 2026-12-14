import { cache } from "react";
import { db } from "./db";
import type { Kind } from "./catalog";

export const mediaFields = { id: true, label: true, url: true } as const;
export const withMedia = { media: { select: mediaFields } } as const;
export const order = [
  { position: "asc" },
  { title: "asc" },
  { id: "asc" },
] as const;
export const settings = cache(() =>
  db.settings.findUniqueOrThrow({
    where: { id: "restaurant" },
    include: {
      logo: { select: mediaFields },
      footerLogo: { select: mediaFields },
    },
  }),
);
export const published = cache((kind: Kind) =>
  db.entry.findMany({
    where: {
      kind,
      published: true,
      ...(kind === "dishes" ? { category: { published: true } } : {}),
    },
    include: withMedia,
    orderBy: [...order],
  }),
);
