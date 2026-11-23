import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import Projection from "@/components/tombola/Projection";

export const dynamic = "force-dynamic";
export default async function Screen() {
  await requireRole(["admin", "festivite"]);
  const [settings, pending, confirmed, participants] = await Promise.all([
    prisma.raffleTestSettings.findUnique({ where: { id: "noel-2026-test" } }),
    prisma.raffleTestWin.findFirst({ where: { status: "pending" }, include: { participant: true } }),
    prisma.raffleTestWin.count({ where: { status: "confirmed" } }),
    prisma.raffleTestParticipant.findMany({ select: { firstName: true, lastName: true }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] }),
  ]);
  return <Projection test pending={pending} confirmed={confirmed} total={settings?.maxPrizes ?? 0} candidateNames={participants.map(p => `${p.firstName} ${p.lastName}`)} />;
}
