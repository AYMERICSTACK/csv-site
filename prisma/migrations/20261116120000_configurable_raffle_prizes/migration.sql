-- Configure the number of gifts explicitly instead of silently defaulting to 50.
ALTER TABLE "RaffleSettings" ALTER COLUMN "maxPrizes" SET DEFAULT 0;
ALTER TABLE "RaffleTestSettings" ALTER COLUMN "maxPrizes" SET DEFAULT 0;
-- Only reset legacy default values if no draw was ever recorded.
UPDATE "RaffleSettings" SET "maxPrizes" = 0 WHERE "maxPrizes" = 50 AND NOT EXISTS (SELECT 1 FROM "RaffleWin");
UPDATE "RaffleTestSettings" SET "maxPrizes" = 0 WHERE "maxPrizes" = 50 AND NOT EXISTS (SELECT 1 FROM "RaffleTestWin");

-- Keep every draw attempt: absent people never consume a prize.
ALTER TABLE "RaffleWin" ADD COLUMN "drawNumber" INTEGER;
WITH numbered AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "id" ASC) AS seq
  FROM "RaffleWin"
)
UPDATE "RaffleWin" AS w SET "drawNumber" = numbered.seq FROM numbered WHERE w."id" = numbered."id";
ALTER TABLE "RaffleWin" ALTER COLUMN "drawNumber" SET NOT NULL;
CREATE UNIQUE INDEX "RaffleWin_drawNumber_key" ON "RaffleWin"("drawNumber");
DROP INDEX IF EXISTS "RaffleWin_prizeNumber_key";
