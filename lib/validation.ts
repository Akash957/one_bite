import { z } from "zod";
import { diets, statuses, type Kind } from "./catalog";

const short = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).default("");
const ref = z.string().min(1).max(100).nullable().default(null);
const email = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
const social = (hosts: string[]) =>
  z.union([
    z.literal(""),
    z
      .url()
      .max(2048)
      .refine((value) => {
        const url = new URL(value);
        return (
          url.protocol === "https:" &&
          !url.username &&
          !url.password &&
          hosts.some(
            (host) =>
              url.hostname === host || url.hostname.endsWith("." + host),
          )
        );
      }, "Use the full HTTPS profile link."),
  ]);
export const enquiryInput = z
  .object({
    name: short(100),
    email,
    message: z.string().trim().min(8).max(3000),
  })
  .strict();
export const inboxInput = enquiryInput.extend({
  status: z.enum(statuses).default("New"),
});
export const loginInput = z
  .object({ email, password: z.string().min(1).max(128) })
  .strict();
export const totpCodeInput = z
  .object({ code: z.string().trim().min(6).max(32) })
  .strict();
export const securityInput = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("password"),
      current: z.string().min(1).max(128),
      next: z.string().min(12).max(128),
    })
    .strict(),
  z.object({ action: z.literal("totp_setup") }).strict(),
  z
    .object({
      action: z.literal("totp_enable"),
      code: z.string().trim().min(6).max(32),
    })
    .strict(),
  z
    .object({
      action: z.literal("totp_disable"),
      password: z.string().min(1).max(128),
      code: z.string().trim().min(6).max(32),
    })
    .strict(),
  z
    .object({
      action: z.literal("recovery_regenerate"),
      password: z.string().min(1).max(128),
      code: z.string().trim().min(6).max(32),
    })
    .strict(),
]);
export const settingsInput = z
  .object({
    name: short(70),
    location: short(150),
    aboutTitle: short(100),
    aboutText: short(4000),
    menuHeading: short(80),
    offersHeading: short(80),
    reviewsHeading: short(80),
    mapQuery: short(200),
    seoTitle: short(100),
    seoDescription: short(300),
    openingHours: optionalText(180),
    openingHoursShort: optionalText(120),
    facebookUrl: social(["facebook.com", "fb.com"]),
    instagramUrl: social(["instagram.com"]),
    privacyText: optionalText(8000),
    termsText: optionalText(8000),
    logoId: ref,
    footerLogoId: ref,
    phone: z.union([
      z.literal(""),
      z
        .string()
        .regex(/^\+?[\d ()-]{7,22}$/)
        .refine((v) => v.replace(/\D/g, "").length >= 7),
    ]),
    whatsapp: z.union([
      z.literal(""),
      z
        .string()
        .regex(/^[1-9]\d{6,14}$/, "Use the country code and digits only."),
    ]),
    email: z.union([z.literal(""), email]),
  })
  .strict();
export const entryInput = (kind: Kind) =>
  z
    .object({
      title: short(140),
      slug: short(120).regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Use lowercase letters, numbers and hyphens for the URL.",
      ),
      subtitle: optionalText(100),
      description: optionalText(4000),
      mediaId: ref,
      categoryId: ref,
      price: z.number().int().min(0).max(100000000).nullable().default(null),
      diet: z.union([z.literal(""), z.enum(diets)]).default(""),
      rating: z.number().int().min(1).max(5).nullable().default(null),
      authorName: optionalText(100),
      authorEmail: z.union([z.literal(""), email]).default(""),
      featured: z.boolean().default(false),
      published: z.boolean().default(true),
      sample: z.boolean().default(false),
      position: z.number().int().min(0).max(99999).default(0),
    })
    .strict()
    .superRefine((value, ctx) => {
      if (kind === "dishes" && !value.categoryId)
        ctx.addIssue({
          code: "custom",
          message: "Choose a food category.",
          path: ["categoryId"],
        });
      if (kind !== "dishes" && value.categoryId)
        ctx.addIssue({
          code: "custom",
          message: "Only dishes can belong to a category.",
          path: ["categoryId"],
        });
      if (kind === "gallery" && !value.mediaId)
        ctx.addIssue({
          code: "custom",
          message: "Choose an image.",
          path: ["mediaId"],
        });
      if (kind === "testimonials" && !value.description)
        ctx.addIssue({
          code: "custom",
          message: "Enter the guest's review.",
          path: ["description"],
        });
    });
export const mediaLabel = short(160);
