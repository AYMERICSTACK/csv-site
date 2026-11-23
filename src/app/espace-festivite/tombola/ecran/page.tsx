import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { RAFFLE_ID } from "@/lib/raffle";
import Projection from "@/components/tombola/Projection";

export const dynamic = "force-dynamic";
export default async function Screen() {
  await requireRole(["admin", "festivite"]);
  const [settings, pending, confirmed, participants] = await Promise.all([
    prisma.raffleSettings.findUnique({ where: { id: RAFFLE_ID } }),
    prisma.raffleWin.findFirst({ where: { status: "pending" }, include: { participant: true } }),
    prisma.raffleWin.count({ where: { status: "confirmed" } }),
    prisma.raffleParticipant.findMany({ select: { firstName: true, lastName: true }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
  ]);
  return <Projection test={false} pending={pending} confirmed={confirmed} total={settings?.maxPrizes ?? 0} candidateNames={participants.map(p => `${p.firstName} ${p.lastName}`)} />;
}
