-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "menuHeading" TEXT NOT NULL DEFAULT 'House favourites',
ADD COLUMN     "offersHeading" TEXT NOT NULL DEFAULT 'Better together',
ADD COLUMN     "reviewsHeading" TEXT NOT NULL DEFAULT 'At the table';
