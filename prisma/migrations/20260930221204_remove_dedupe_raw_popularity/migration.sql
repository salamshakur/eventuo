/*
  Warnings:

  - You are about to drop the column `dedupeKey` on the `Event` table. All the data in the column will be lost.
  - You are about to drop the column `popularityScore` on the `Event` table. All the data in the column will be lost.
  - You are about to drop the column `raw` on the `Event` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startAt" DATETIME NOT NULL,
    "endAt" DATETIME,
    "venueName" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "zip" TEXT,
    "isFree" BOOLEAN NOT NULL DEFAULT false,
    "priceMin" REAL,
    "priceMax" REAL,
    "imageUrl" TEXT,
    "url" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Event_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Event" ("address", "city", "createdAt", "description", "endAt", "id", "imageUrl", "isFree", "priceMax", "priceMin", "sourceId", "startAt", "state", "title", "updatedAt", "url", "venueName", "zip") SELECT "address", "city", "createdAt", "description", "endAt", "id", "imageUrl", "isFree", "priceMax", "priceMin", "sourceId", "startAt", "state", "title", "updatedAt", "url", "venueName", "zip" FROM "Event";
DROP TABLE "Event";
ALTER TABLE "new_Event" RENAME TO "Event";
CREATE INDEX "Event_startAt_idx" ON "Event"("startAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
