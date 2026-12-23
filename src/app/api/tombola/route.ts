import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { RAFFLE_ID, isEventDay, normalizeName, validName } from "@/lib/raffle";
export const dynamic = "force-dynamic";
export async function GET() {
  const settings = await prisma.raffleSettings.findUnique({where:{id:RAFFLE_ID}});
  return NextResponse.json({open:Boolean(settings?.isOpen && isEventDay())}, {headers:{"Cache-Control":"no-store"}});
}
export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({error:"Formulaire invalide."},{status:400});
    }
    const data = body as Record<string, unknown>;
    if (data.website) return NextResponse.json({ok:true});
    if (typeof data.firstName !== "string" || typeof data.lastName !== "string") {
      return NextResponse.json({error:"Saisissez un prénom et un nom valides."},{status:400});
    }
    const firstName = data.firstName.trim().replace(/\s+/g," ");
    const lastName = data.lastName.trim().replace(/\s+/g," ");
    if (!validName(firstName) || !validName(lastName)) return NextResponse.json({error:"Saisissez un prénom et un nom valides."},{status:400});
    // Transactional check keeps the manual gate authoritative during submission.
    const nameKey = `${normalizeName(firstName)}|${normalizeName(lastName)}`;
    const result = await prisma.$transaction(async tx => {
      const settings = await tx.raffleSettings.findUnique({where:{id:RAFFLE_ID}});
      if (!settings?.isOpen || !isEventDay()) throw new Error("CLOSED");
      return tx.raffleParticipant.createMany({data:[{firstName,lastName,nameKey}],skipDuplicates:true});
    });
    if (result.count === 0) return NextResponse.json({error:"Ce nom et ce prénom sont déjà inscrits. Adressez-vous à l'organisation en cas d'homonymie."},{status:409});
    return NextResponse.json({ok:true});
  } catch(e) {
    if (e instanceof Error && e.message === "CLOSED") return NextResponse.json({error:"Les inscriptions sont fermées."},{status:403});
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return NextResponse.json({error:"Ce nom et ce prénom sont déjà inscrits. Adressez-vous à l'organisation en cas d'homonymie."},{status:409});
    return NextResponse.json({error:"Impossible de valider l'inscription pour le moment."},{status:500});
  }
}
