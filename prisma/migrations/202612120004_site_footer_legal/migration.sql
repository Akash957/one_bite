BEGIN;

-- AlterTable
ALTER TABLE "Entry" ADD COLUMN     "rating" INTEGER,
ADD COLUMN     "authorName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "authorEmail" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "openingHoursShort" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "facebookUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "instagramUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "privacyText" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "termsText" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "footerLogoId" TEXT;

-- AddForeignKey
ALTER TABLE "Settings" ADD CONSTRAINT "Settings_footerLogoId_fkey" FOREIGN KEY ("footerLogoId") REFERENCES "Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Preserve existing testimonial authors and give them a useful default rating.
UPDATE "Entry"
SET "authorName" = "title"
WHERE "kind" = 'testimonials' AND "authorName" = '';

UPDATE "Entry"
SET "rating" = 5
WHERE "kind" = 'testimonials' AND "rating" IS NULL;

UPDATE "Entry"
SET "title" = 'A table worth returning to'
WHERE "kind" = 'testimonials' AND "slug" = 'sample-guest' AND "title" = 'Sample guest';

COMMIT;
