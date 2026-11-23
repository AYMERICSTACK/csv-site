-- Donnees de simulation physiquement separees de la tombola reelle.
CREATE TABLE "RaffleTestSettings" (
  "id" TEXT NOT NULL DEFAULT 'noel-2026-test',
  "isOpen" BOOLEAN NOT NULL DEFAULT false,
  "maxPrizes" INTEGER NOT NULL DEFAULT 50,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RaffleTestSettings_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RaffleTestParticipant" (
  "id" TEXT NOT NULL,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT NOT NULL,
  "nameKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RaffleTestParticipant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RaffleTestParticipant_nameKey_key" ON "RaffleTestParticipant"("nameKey");
CREATE INDEX "RaffleTestParticipant_lastName_firstName_idx" ON "RaffleTestParticipant"("lastName", "firstName");
CREATE TABLE "RaffleTestWin" (
  "id" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "prizeNumber" INTEGER NOT NULL,
  "drawNumber" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RaffleTestWin_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RaffleTestWin_drawNumber_key" ON "RaffleTestWin"("drawNumber");
CREATE INDEX "RaffleTestWin_participantId_status_idx" ON "RaffleTestWin"("participantId", "status");
ALTER TABLE "RaffleTestWin" ADD CONSTRAINT "RaffleTestWin_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "RaffleTestParticipant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
