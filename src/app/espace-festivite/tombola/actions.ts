"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-guard";
import { RAFFLE_ID, isEventDay } from "@/lib/raffle";

const path = "/espace-festivite/tombola";
async function gate() { await requireRole(["admin", "festivite"]); }

export async function setRaffleMaxPrizes(form: FormData) {
  await gate();
  const raw = String(form.get("maxPrizes") ?? "");
  if (!/^[1-9]\d*$/.test(raw)) throw new Error("Indiquez un nombre entier de lots (1 à 1000).");
  const maxPrizes = Number(raw);
  if (!Number.isSafeInteger(maxPrizes) || maxPrizes > 1000) throw new Error("Le nombre de lots doit être compris entre 1 et 1000.");
  await prisma.$transaction(async (tx) => {
    const confirmed = await tx.raffleWin.count({ where: { status: "confirmed" } });
    const pending = await tx.raffleWin.count({ where: { status: "pending" } });
    if (maxPrizes < confirmed + pending) throw new Error(`Il faut au moins ${confirmed + pending} lots pour conserver les attributions et le tirage en attente.`);
    await tx.raffleSettings.upsert({ where: { id: RAFFLE_ID }, create: { id: RAFFLE_ID, maxPrizes }, update: { maxPrizes } });
  }, { isolationLevel: "Serializable" });
  revalidatePath(path);
  revalidatePath(`${path}/ecran`);
}

export async function toggleRaffle(form: FormData) {
  await gate();
  const isOpen = form.get("open") === "true";
  if (isOpen && !isEventDay()) throw new Error("Les inscriptions ne peuvent ouvrir que le 23 décembre 2026 (heure de Paris).");
  await prisma.raffleSettings.upsert({ where: { id: RAFFLE_ID }, create: { id: RAFFLE_ID, isOpen }, update: { isOpen } });
  revalidatePath(path);
}

export async function drawWinner() {
  await gate();
  await prisma.$transaction(async (tx) => {
    if (await tx.raffleWin.count({ where: { status: "pending" } })) throw new Error("Validez ou refusez le gagnant actuel avant le prochain tirage.");
    const settings = await tx.raffleSettings.findUnique({ where: { id: RAFFLE_ID } });
    if (!settings || settings.isOpen || !isEventDay()) throw new Error("Fermez les inscriptions le jour de la soirée avant de tirer.");
    if (settings.maxPrizes < 1) throw new Error("Indiquez d'abord le nombre de lots disponibles.");
    const confirmed = await tx.raffleWin.count({ where: { status: "confirmed" } });
    if (confirmed >= settings.maxPrizes) throw new Error("Tous les lots sont attribués.");
    const previous = await tx.raffleWin.findMany({ select: { participantId: true } });
    const candidates = await tx.raffleParticipant.findMany({ where: { id: { notIn: previous.map(x => x.participantId) } }, select: { id: true } });
    if (!candidates.length) throw new Error("Plus de participants éligibles.");
    const participant = candidates[Math.floor(Math.random() * candidates.length)];
    await tx.raffleWin.create({ data: { participantId: participant.id, prizeNumber: confirmed + 1, drawNumber: previous.length + 1 } });
  }, { isolationLevel: "Serializable" });
  revalidatePath(path);
}

export async function resolveWin(form: FormData) {
  await gate();
  const id = String(form.get("id") || "");
  const status = String(form.get("status") || "");
  if (status !== "confirmed" && status !== "absent") throw new Error("Statut invalide.");
  await prisma.raffleWin.updateMany({ where: { id, status: "pending" }, data: { status } });
  revalidatePath(path);
}
