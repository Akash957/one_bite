BEGIN;
-- CreateEnum
CREATE TYPE "BannerMediaType" AS ENUM ('image', 'video');

-- AlterTable
ALTER TABLE "MediaCleanup" ADD COLUMN     "resourceType" "BannerMediaType" NOT NULL DEFAULT 'image';

-- CreateTable
CREATE TABLE "Banner" (
    "entryId" TEXT NOT NULL,
    "mediaType" "BannerMediaType" NOT NULL DEFAULT 'image',
    "mediaUrl" TEXT NOT NULL,
    "publicId" TEXT,
    "posterUrl" TEXT,
    "posterPublicId" TEXT,
    "buttonText" TEXT NOT NULL DEFAULT 'Explore menu',
    "buttonUrl" TEXT NOT NULL DEFAULT '/menu',
    "autoplay" BOOLEAN NOT NULL DEFAULT true,
    "loop" BOOLEAN NOT NULL DEFAULT true,
    "muted" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("entryId")
);

-- CreateTable
CREATE TABLE "BannerUpload" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "mediaType" "BannerMediaType" NOT NULL,
    "format" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "abandoned" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "BannerUpload_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BannerUpload_publicId_key" ON "BannerUpload"("publicId");

-- CreateIndex
CREATE INDEX "BannerUpload_expiresAt_idx" ON "BannerUpload"("expiresAt");

-- AddForeignKey
ALTER TABLE "Banner" ADD CONSTRAINT "Banner_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Banner" ("entryId", "mediaUrl", "publicId")
SELECT e.id, COALESCE(m.url, '/images/interior.webp'), m."publicId"
FROM "Entry" e LEFT JOIN "Media" m ON m.id = e."mediaId"
WHERE e.kind = 'banners';
COMMIT;
