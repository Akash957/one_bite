import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const singleton = globalThis as typeof globalThis & {
  restaurantDb?: PrismaClient;
};
export const db = (singleton.restaurantDb ??= new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 6000,
  }),
}));
