CREATE TABLE "RaffleSettings" ("id" TEXT NOT NULL DEFAULT 'noel-2026', "isOpen" BOOLEAN NOT NULL DEFAULT false, "maxPrizes" INTEGER NOT NULL DEFAULT 50, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "RaffleSettings_pkey" PRIMARY KEY ("id"));
CREATE TABLE "RaffleParticipant" ("id" TEXT NOT NULL, "firstName" TEXT NOT NULL, "lastName" TEXT NOT NULL, "nameKey" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "RaffleParticipant_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "RaffleParticipant_nameKey_key" ON "RaffleParticipant"("nameKey");
CREATE INDEX "RaffleParticipant_lastName_firstName_idx" ON "RaffleParticipant"("lastName","firstName");
CREATE TABLE "RaffleWin" ("id" TEXT NOT NULL, "participantId" TEXT NOT NULL, "prizeNumber" INTEGER NOT NULL, "status" TEXT NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "RaffleWin_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "RaffleWin_prizeNumber_key" ON "RaffleWin"("prizeNumber");
CREATE INDEX "RaffleWin_participantId_status_idx" ON "RaffleWin"("participantId","status");
ALTER TABLE "RaffleWin" ADD CONSTRAINT "RaffleWin_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "RaffleParticipant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
