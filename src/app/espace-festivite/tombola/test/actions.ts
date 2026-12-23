"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { normalizeName, validName } from "@/lib/raffle";
import { prisma } from "@/lib/prisma";

const path = "/espace-festivite/tombola/test";
const id = "noel-2026-test";
async function gate() { await requireRole(["admin", "festivite"]); }

export async function setTestMaxPrizes(form: FormData) {
  await gate();
  const raw = String(form.get("maxPrizes") ?? "");
  if (!/^[1-9]\d*$/.test(raw)) throw new Error("Indiquez un nombre entier de lots (1 à 1000).");
  const maxPrizes = Number(raw);
  if (!Number.isSafeInteger(maxPrizes) || maxPrizes > 1000) throw new Error("Le nombre de lots doit être compris entre 1 et 1000.");
  await prisma.$transaction(async (tx) => {
    const confirmed = await tx.raffleTestWin.count({ where: { status: "confirmed" } });
    const pending = await tx.raffleTestWin.count({ where: { status: "pending" } });
    if (maxPrizes < confirmed + pending) throw new Error(`Il faut au moins ${confirmed + pending} lots pour conserver les attributions et le tirage en attente.`);
    await tx.raffleTestSettings.upsert({ where: { id }, create: { id, maxPrizes }, update: { maxPrizes } });
  }, { isolationLevel: "Serializable" });
  revalidatePath(path);
  revalidatePath(`${path}/ecran`);
}

export async function toggleTest(form: FormData) {
  await gate();
  const isOpen = form.get("open") === "true";
  await prisma.raffleTestSettings.upsert({where:{id}, create:{id,isOpen}, update:{isOpen}});
  revalidatePath(path);
}

export type TestEntryState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function addTestParticipant(
  _previous: TestEntryState,
  form: FormData,
): Promise<TestEntryState> {
  await gate();
  const firstName = String(form.get("firstName") || "").trim().replace(/\s+/g, " ");
  const lastName = String(form.get("lastName") || "").trim().replace(/\s+/g, " ");
  if (!validName(firstName) || !validName(lastName)) {
    return { status: "error", message: "Saisissez un prénom et un nom valides." };
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const settings = await tx.raffleTestSettings.findUnique({ where: { id } });
      if (!settings?.isOpen) return null;
      return tx.raffleTestParticipant.createMany({
        data: [{ firstName, lastName, nameKey: `${normalizeName(firstName)}|${normalizeName(lastName)}` }],
        skipDuplicates: true,
      });
    });
    if (!result) return { status: "error", message: "Ouvrez les inscriptions TEST d'abord." };
    if (result.count === 0) return { status: "error", message: "Ce participant est déjà inscrit." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error", message: "Ce participant est déjà inscrit." };
    }
    console.error("Erreur ajout participant TEST", error);
    return { status: "error", message: "Impossible de valider l'inscription TEST pour le moment." };
  }
  revalidatePath(path);
  return { status: "success", message: "Participant TEST ajouté." };
}

export async function addTestExamples(
  _previous: TestEntryState,
  _form: FormData,
): Promise<TestEntryState> {
  await gate();
  const people = [["Camille","Martin"],["Alex","Bernard"],["Jules","Petit"],["Sarah","Durand"],["Nina","Moreau"],["Hugo","Laurent"],["Emma","Lefebvre"],["Louis","Michel"]];
  try {
    const result = await prisma.$transaction(async (tx) => {
      const settings = await tx.raffleTestSettings.findUnique({ where: { id } });
      if (!settings?.isOpen) return null;
      return tx.raffleTestParticipant.createMany({
        data: people.map(([firstName,lastName]) => ({
          firstName, lastName, nameKey: `${normalizeName(firstName)}|${normalizeName(lastName)}`,
        })),
        skipDuplicates: true,
      });
    });
    if (!result) return { status: "error", message: "Ouvrez les inscriptions TEST d'abord." };
    revalidatePath(path);
    return {
      status: "success",
      message: result.count === 0 ? "Les 8 participants fictifs sont déjà inscrits." : `${result.count} participant${result.count > 1 ? "s fictifs ajoutés" : " fictif ajouté"}.`,
    };
  } catch (error) {
    console.error("Erreur ajout exemples TEST", error);
    return { status: "error", message: "Impossible d'ajouter les participants fictifs pour le moment." };
  }
}

export async function drawTestWinner() {
  await gate();
  await prisma.$transaction(async(tx)=>{
    const settings = await tx.raffleTestSettings.findUnique({where:{id}});
    if (!settings || settings.isOpen) throw new Error("Fermez les inscriptions TEST pour tirer.");
    if (await tx.raffleTestWin.count({where:{status:"pending"}})) throw new Error("Un gagnant attend une decision.");
    const confirmed = await tx.raffleTestWin.count({where:{status:"confirmed"}});
    if (settings.maxPrizes < 1) throw new Error("Indiquez le nombre de lots avant le tirage.");
    if (confirmed >= settings.maxPrizes) throw new Error("Tous les lots sont attribues.");
    const previous = await tx.raffleTestWin.findMany({select:{participantId:true}});
    const candidates = await tx.raffleTestParticipant.findMany({where:{id:{notIn:previous.map(p=>p.participantId)}},select:{id:true}});
    if (!candidates.length) throw new Error("Plus de personnes eligibles.");
    const drawNumber = previous.length + 1;
    const participant = candidates[Math.floor(Math.random()*candidates.length)];
    await tx.raffleTestWin.create({data:{participantId:participant.id,prizeNumber:confirmed+1,drawNumber}});
  },{isolationLevel:"Serializable"});
  revalidatePath(path);
}

export async function resolveTestWinner(form:FormData) {
  await gate();
  const winId = String(form.get("id")||"");
  const status = String(form.get("status")||"");
  if (!(["confirmed","absent"].includes(status))) throw new Error("Statut incorrect");
  await prisma.raffleTestWin.updateMany({where:{id:winId,status:"pending"},data:{status}});
  revalidatePath(path);
}

export async function resetTest(form:FormData) {
  await gate();
  if (form.get("confirmation") !== "EFFACER TEST") throw new Error("Confirmation incorrecte.");
  await prisma.$transaction(async(tx)=>{
    await tx.raffleTestWin.deleteMany();
    await tx.raffleTestParticipant.deleteMany();
    await tx.raffleTestSettings.upsert({where:{id},create:{id,isOpen:false},update:{isOpen:false}});
  });
  revalidatePath(path);
}
