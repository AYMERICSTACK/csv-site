import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { hasCurrentUserRole } from "@/lib/auth-guard";
import { normalizeName, validName } from "@/lib/raffle";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const TEST_ID = "noel-2026-test";

// Les visiteurs peuvent tester les inscriptions uniquement pendant un lancement
// local en developpement, lorsque le proprietaire l'a explicitement autorise.
async function signupAllowed() {
  if (
    process.env.NODE_ENV === "development" &&
    process.env.TOMBOLA_PUBLIC_TEST_SIGNUP === "true"
  ) {
    return true;
  }
  return (await hasCurrentUserRole(["admin", "festivite"])).ok;
}

const noCache = { "Cache-Control": "no-store" };

export async function GET() {
  if (!(await signupAllowed())) {
    return NextResponse.json(
      { error: "Accès réservé aux organisateurs." },
      { status: 403, headers: noCache },
    );
  }

  const settings = await prisma.raffleTestSettings.findUnique({
    where: { id: TEST_ID },
  });
  return NextResponse.json({ open: Boolean(settings?.isOpen) }, { headers: noCache });
}

export async function POST(req: NextRequest) {
  if (!(await signupAllowed())) {
    return NextResponse.json(
      { error: "Accès réservé aux organisateurs." },
      { status: 403, headers: noCache },
    );
  }

  try {
    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Formulaire invalide." }, { status: 400 });
    }

    const data = body as Record<string, unknown>;
    if (typeof data.firstName !== "string" || typeof data.lastName !== "string") {
      return NextResponse.json({ error: "Nom et prénom invalides." }, { status: 400 });
    }

    const firstName = data.firstName.trim().replace(/\s+/g, " ");
    const lastName = data.lastName.trim().replace(/\s+/g, " ");
    if (
      firstName.length > 80 || lastName.length > 80 ||
      !validName(firstName) || !validName(lastName)
    ) {
      return NextResponse.json({ error: "Nom et prénom invalides." }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const settings = await tx.raffleTestSettings.findUnique({
        where: { id: TEST_ID },
      });
      if (!settings?.isOpen) throw new Error("CLOSED");

      return tx.raffleTestParticipant.createMany({
        data: [{
          firstName,
          lastName,
          nameKey: `${normalizeName(firstName)}|${normalizeName(lastName)}`,
        }],
        skipDuplicates: true,
      });
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Ce nom et ce prénom sont déjà inscrits." },
        { status: 409, headers: noCache },
      );
    }
    return NextResponse.json({ ok: true }, { headers: noCache });
  } catch (error) {
    if (error instanceof Error && error.message === "CLOSED") {
      return NextResponse.json({ error: "Les inscriptions TEST sont fermées." }, { status: 403 });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Ce nom et ce prénom sont déjà inscrits." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Impossible de valider l'inscription TEST pour le moment." }, { status: 500 });
  }
}
