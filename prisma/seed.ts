import { config } from "dotenv";
import type { Prisma } from "../generated/prisma/client";
import { cloud } from "../lib/cloud";
config({ path: [".env.local", ".env"], quiet: true });

const photos: Record<string, string> = {
  logo: "One Bite logo",
  burger: "A stacked burger with lettuce and cheese",
  pizza: "A pizza topped with cheese and fresh herbs",
  fries: "Golden French fries",
  pasta: "Pasta with pesto and cherry tomatoes",
  crispy: "A burger in a toasted bun",
  interior: "Yellow seating and the One Bite wall in Amnour",
  dining: "The dining room at One Bite",
  shakes: "Cookie shakes at One Bite",
  coolers: "Colourful coolers and a snack tray",
  combo: "Pizza and fries on a One Bite tray",
};
const categories = ["Burgers", "Pizzas", "Fries & sides", "Pasta", "Shakes"];
const categorySlug = ["burgers", "pizzas", "fries-sides", "pasta", "shakes"];
const dishes = [
  [
    "Classic Cheese Stack",
    "classic-cheese-stack",
    "A toasted bun, a crisp patty, melted cheese and a bright layer of lettuce.",
    "burger",
    0,
    14900,
    "",
  ],
  [
    "Garden Margherita",
    "garden-margherita",
    "Tomato sauce, mozzarella and herbs on a golden crust.",
    "pizza",
    1,
    18900,
    "Vegetarian",
  ],
  [
    "Golden Fries",
    "golden-fries",
    "A shareable basket of crisp, lightly salted fries.",
    "fries",
    2,
    8900,
    "Vegetarian",
  ],
  [
    "Cookies & Cream Shake",
    "cookies-cream-shake",
    "A chilled vanilla shake with chocolate cookie crumble.",
    "shakes",
    4,
    12900,
    "Vegetarian",
  ],
  [
    "Basil Pesto Pasta",
    "basil-pesto-pasta",
    "Herby pesto, cherry tomatoes and a finishing sprinkle of cheese.",
    "pasta",
    3,
    16900,
    "Vegetarian",
  ],
  [
    "Grilled House Burger",
    "grilled-house-burger",
    "A toasted bun layered with a grilled patty and house-style sauce.",
    "crispy",
    0,
    15900,
    "",
  ],
] as const;

async function main() {
  const { db } = await import("../lib/db");
  try {
    if (await db.settings.findUnique({ where: { id: "restaurant" } })) {
      console.log("Site already initialized. Existing edits preserved.");
      return;
    }
    const assets = await Promise.all(
      Object.entries(photos).map(async ([id, label]) => {
        const local = "/images/" + id + ".webp";
        if (!process.env.CLOUDINARY_URL)
          return { id, label, url: local, publicId: null };
        const image = await cloud().uploader.upload("public" + local, {
          public_id: "onebite/starter-v1/" + id,
          overwrite: false,
          resource_type: "image",
        });
        return { id, label, url: image.secure_url, publicId: image.public_id };
      }),
    );
    const entries: Prisma.EntryCreateManyInput[] = [
      ...categories.map((title, i) => ({
        id: "cat-" + i,
        kind: "categories" as const,
        slug: categorySlug[i],
        title,
        position: i,
      })),
      ...dishes.map(
        ([title, slug, description, mediaId, cat, price, diet], i) => ({
          kind: "dishes" as const,
          slug,
          title,
          description,
          mediaId,
          categoryId: "cat-" + cat,
          price,
          diet,
          featured: true,
          sample: true,
          position: i,
        }),
      ),
      {
        kind: "banners",
        slug: "big-bites",
        title: "Big bites.",
        subtitle: "Bold flavour.",
        description:
          "Stacked burgers, loaded pizzas and thick shakes. Find your next favourite at One Bite in Amnour.",
        mediaId: "burger",
        position: 0,
      },
      {
        kind: "banners",
        slug: "slice",
        title: "Grab a slice.",
        subtitle: "Stay a while.",
        description:
          "Pull up a chair and explore pizzas, sides and something chilled to share.",
        mediaId: "pizza",
        position: 1,
      },
      {
        kind: "banners",
        slug: "our-place",
        title: "Your table.",
        subtitle: "Our place.",
        description:
          "Step inside our yellow-and-black dining room in Amnour, Chapra.",
        mediaId: "interior",
        position: 2,
      },
      {
        kind: "offers",
        slug: "slice-side",
        title: "The Slice & Side",
        subtitle: "Pizza combo",
        description:
          "A personal pizza with golden fries. Ask the restaurant about current combo availability.",
        price: 21900,
        mediaId: "combo",
        sample: true,
      },
      {
        kind: "offers",
        slug: "shake-break",
        title: "The Shake Break",
        subtitle: "Shake combo",
        description: "A creamy cookie shake and fries to share.",
        price: 17900,
        mediaId: "shakes",
        sample: true,
        position: 1,
      },
      ...(["interior", "shakes", "coolers", "dining", "combo"] as const).map(
        (id, i) => ({
          kind: "gallery" as const,
          slug: id,
          title: photos[id],
          mediaId: id,
          position: i,
        }),
      ),
      {
        kind: "testimonials",
        slug: "sample-guest",
        title: "A table worth returning to",
        authorName: "Sample guest",
        description:
          "The cookie shake and a basket of fries would be my pick for a catch-up with friends.",
        rating: 5,
        sample: true,
      },
    ];
    await db.$transaction(async (tx) => {
      await tx.media.createMany({ data: assets });
      await tx.entry.createMany({
        data: entries.filter((e) => e.kind === "categories"),
      });
      await tx.entry.createMany({
        data: entries.filter((e) => e.kind !== "categories"),
      });
      const banners = await tx.entry.findMany({ where: {kind: "banners"}, include: {media: true} });
      await tx.banner.createMany({ data: banners.map(b => ({
        entryId: b.id, mediaUrl: b.media?.url ?? "/images/interior.webp", publicId: b.media?.publicId,
      })) });
      await tx.settings.create({
        data: {
          id: "restaurant",
          name: "One Bite",
          location: "Amnour, Chapra, Bihar",
          aboutTitle: "A table in Amnour.",
          aboutText:
            "Yellow chairs, a wall full of colour and a table for your favourite people. Take a look inside One Bite in Amnour, Chapra, and explore the dishes on our menu.",
          mapQuery: "Amnour, Chapra, Bihar",
          seoTitle: "One Bite | Restaurant in Amnour, Chapra",
          seoDescription:
            "Explore the One Bite menu, gallery and combos, and get in touch with our restaurant in Amnour, Chapra, Bihar.",
          logoId: "logo",
          footerLogoId: "logo",
        },
      });
    });
    console.log("Restaurant content initialized.");
  } finally {
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error("Seed failed. Check database and image-provider connectivity.");
  process.exitCode = 1;
});
