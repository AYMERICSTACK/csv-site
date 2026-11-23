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
    const body = await req.json();
    if (body.website) return NextResponse.json({ok:true});
    const firstName = String(body.firstName ?? "").trim().replace(/\s+/g," ");
    const lastName = String(body.lastName ?? "").trim().replace(/\s+/g," ");
    if (!validName(firstName) || !validName(lastName)) return NextResponse.json({error:"Saisissez un prénom et un nom valides."},{status:400});
    // Transactional check keeps the manual gate authoritative during submission.
    const nameKey = `${normalizeName(firstName)}|${normalizeName(lastName)}`;
    await prisma.$transaction(async tx => {
      const settings = await tx.raffleSettings.findUnique({where:{id:RAFFLE_ID}});
      if (!settings?.isOpen || !isEventDay()) throw new Error("CLOSED");
      await tx.raffleParticipant.create({data:{firstName,lastName,nameKey}});
    });
    return NextResponse.json({ok:true});
  } catch(e) {
    if (e instanceof Error && e.message === "CLOSED") return NextResponse.json({error:"Les inscriptions sont fermées."},{status:403});
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return NextResponse.json({error:"Ce nom et ce prénom sont déjà inscrits. Adressez-vous à l'organisation en cas d'homonymie."},{status:409});
    return NextResponse.json({error:"Impossible de valider l'inscription pour le moment."},{status:500});
  }
}
