import FormSubmitButton from "@/components/ui/FormSubmitButton";
import { OWN_GOAL_VALUE, parseGoalPlayerIds, buildGoalEvents, buildScorersText } from "@/lib/own-goals";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ArrowLeft, CheckCircle2, MapPin, Trophy } from "lucide-react";
import Container from "@/components/Container";
import MatchGoalsFields from "@/components/MatchGoalsFields";
import PenaltyFields from "@/components/PenaltyFields";
import ManOfMatchField from "@/components/ManOfMatchField";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-guard";
import { refreshPlayerStats } from "@/lib/player-stats";
import {
  competitionAllowsPenalties,
  getCompetitionLabel,
  isKnockoutCompetition,
} from "@/lib/competitions";

type PageProps = {
  params: Promise<{ id: string }>;
};

function formatMatchDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  }).format(date);
}

export default async function QuickResultPage({ params }: PageProps) {
  await requireRole(["admin", "educateurs"]);
  const { id } = await params;

  const match = await prisma.match.findUnique({ where: { id } });
  if (!match) redirect("/admin/matchs");
  const competitionKey = match.competitionKey;
  const matchTeam = match.team;

  const [players, goalEvents, assistEvents] = await Promise.all([
    prisma.player.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.matchEvent.findMany({ where: { matchId: id, type: { in: ["GOAL", "OWN_GOAL"] } } }),
    prisma.matchEvent.findMany({ where: { matchId: id, type: "ASSIST" } }),
  ]);

  async function saveResult(formData: FormData) {
    "use server";
    await requireRole(["admin", "educateurs"]);

    const scoreTeamValue = String(formData.get("scoreTeam") || "").trim();
    const scoreOpponentValue = String(formData.get("scoreOpponent") || "").trim();
    const penaltyScoreTeamValue = String(formData.get("penaltyScoreTeam") || "").trim();
    const penaltyScoreOpponentValue = String(formData.get("penaltyScoreOpponent") || "").trim();
    const manOfMatchPlayerIdValue = String(formData.get("manOfMatchPlayerId") || "").trim();

    const stopped = formData.get("status") === "stopped";
    const reason = String(formData.get("interruptionReason") || "").trim().slice(0, 200);
    const minuteText = String(formData.get("interruptionMinute") || "").trim();
    const minute = minuteText ? Number(minuteText) : null;
    if (stopped && minute !== null && (!Number.isInteger(minute) || minute < 0 || minute > 150)) throw new Error("Minute invalide.");
    if ((!stopped || scoreTeamValue !== "" || scoreOpponentValue !== "") && (scoreTeamValue === "" || scoreOpponentValue === "")) {
      throw new Error("Renseigne les deux scores.");
    }

    const scoreTeam = Number(scoreTeamValue);
    const scoreOpponent = Number(scoreOpponentValue);

    if (
      !Number.isInteger(scoreTeam) ||
      !Number.isInteger(scoreOpponent) ||
      scoreTeam < 0 ||
      scoreOpponent < 0
    ) {
      throw new Error("Le score doit contenir deux nombres entiers positifs.");
    }

    const allowsPenalties = competitionAllowsPenalties(competitionKey);
    const isKnockout = isKnockoutCompetition(competitionKey);
    const hasPenaltyTeam = penaltyScoreTeamValue !== "";
    const hasPenaltyOpponent = penaltyScoreOpponentValue !== "";

    if (!stopped && hasPenaltyTeam !== hasPenaltyOpponent) {
      throw new Error("Renseigne les deux scores de la séance de tirs au but.");
    }

    let penaltyScoreTeam: number | null = null;
    let penaltyScoreOpponent: number | null = null;

    if (!stopped && hasPenaltyTeam && hasPenaltyOpponent) {
      penaltyScoreTeam = Number(penaltyScoreTeamValue);
      penaltyScoreOpponent = Number(penaltyScoreOpponentValue);

      if (
        !allowsPenalties ||
        !Number.isInteger(penaltyScoreTeam) ||
        !Number.isInteger(penaltyScoreOpponent) ||
        penaltyScoreTeam < 0 ||
        penaltyScoreOpponent < 0 ||
        penaltyScoreTeam === penaltyScoreOpponent
      ) {
        throw new Error("La séance de tirs au but n’est pas valide.");
      }

      if (scoreTeam !== scoreOpponent) {
        throw new Error("Les tirs au but ne peuvent être saisis que si le score du match est à égalité.");
      }
    }

    if (!stopped && isKnockout && scoreTeam === scoreOpponent && penaltyScoreTeam === null) {
      throw new Error("Ce match de coupe est à égalité : renseigne la séance de tirs au but pour déterminer le qualifié.");
    }

    const isManOfMatchTeam = matchTeam === "Seniors 1" || matchTeam === "Seniors 2";
    const isVictory =
      scoreTeam > scoreOpponent ||
      (scoreTeam === scoreOpponent &&
        penaltyScoreTeam !== null &&
        penaltyScoreOpponent !== null &&
        penaltyScoreTeam > penaltyScoreOpponent);

    let manOfMatchPlayerId: string | null = null;
    if (!stopped && isManOfMatchTeam && isVictory && manOfMatchPlayerIdValue) {
      const selectedManOfMatch = await prisma.player.findUnique({
        where: { id: manOfMatchPlayerIdValue },
        select: { id: true, team: true, isActive: true },
      });

      if (!selectedManOfMatch || !selectedManOfMatch.isActive || selectedManOfMatch.team !== matchTeam) {
        throw new Error("L’homme du match sélectionné doit être un joueur actif de cette équipe.");
      }
      manOfMatchPlayerId = selectedManOfMatch.id;
    }

    const goalPlayerIds = parseGoalPlayerIds(formData);
    const realGoalPlayerIds = goalPlayerIds.filter((id) => id !== OWN_GOAL_VALUE);

    const assistPlayerIds = formData
      .getAll("assistPlayerId")
      .map((value) => String(value || "").trim())
      .filter(Boolean);

    const selectedGoalPlayers = await prisma.player.findMany({
      where: { id: { in: realGoalPlayerIds } },
      select: { id: true, firstName: true, lastName: true },
    });

    const selectedAssistPlayers = await prisma.player.findMany({
      where: { id: { in: assistPlayerIds } }, select: { id: true },
    });
    if (new Set(realGoalPlayerIds).size !== selectedGoalPlayers.length ||
        new Set(assistPlayerIds).size !== selectedAssistPlayers.length) {
      throw new Error("Un joueur sélectionné est introuvable.");
    }

    const scorersText = buildScorersText(goalPlayerIds, selectedGoalPlayers);

    const previousEvents = await prisma.matchEvent.findMany({
      where: { matchId: id },
      select: { playerId: true },
    });

    const eventsData = buildGoalEvents(id, goalPlayerIds, assistPlayerIds);

    await prisma.$transaction(async (tx) => {
      await tx.match.update({
        where: { id },
        data: {
          scoreTeam: scoreTeamValue === "" ? null : scoreTeam,
          scoreOpponent: scoreOpponentValue === "" ? null : scoreOpponent,
          penaltyScoreTeam,
          penaltyScoreOpponent,
          status: stopped ? "stopped" : "finished",
          interruptionReason: stopped ? reason || null : null,
          interruptionMinute: stopped ? minute : null,
          scorers: scorersText || null,
          manOfMatchPlayerId,
        },
      });

      await tx.matchEvent.deleteMany({ where: { matchId: id } });

      if (eventsData.length > 0) {
        await tx.matchEvent.createMany({ data: eventsData });
      }
    });

    const affectedPlayerIds = Array.from(
      new Set([
        ...previousEvents.map((event) => event.playerId).filter((id): id is string => id !== null),
        ...realGoalPlayerIds,
        ...assistPlayerIds,
      ]),
    );

    await refreshPlayerStats(affectedPlayerIds);

    revalidatePath("/");
    revalidatePath("/calendrier");
    revalidatePath("/classements");
    revalidatePath("/espace-educateurs");
    revalidatePath("/admin/matchs");
    revalidatePath(`/admin/matchs/${id}/edit`);
    revalidatePath(`/admin/matchs/${id}/resultat`);

    redirect("/admin/matchs");
  }

  return (
    <Container>
      <div className="pb-24 pt-6 md:py-14">
        <section className="relative overflow-hidden rounded-[2rem] bg-neutral-950 p-6 text-white shadow-sm md:p-8">
          <div className="absolute -right-10 top-0 h-40 w-40 rounded-full bg-orange-500/20 blur-3xl" />
          <div className="relative">
            <Link
              href="/admin/matchs"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-2 text-xs font-bold transition hover:bg-white/15"
            >
              <ArrowLeft size={14} /> Retour aux matchs
            </Link>

            <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="text-xs font-black uppercase tracking-[0.18em] text-orange-400">
                  Saisie express · Après-match
                </div>
                <h1 className="mt-2 text-3xl font-black tracking-tight md:text-5xl">
                  Saisir le résultat
                </h1>
                <p className="mt-3 text-sm text-white/65 md:text-base">
                  Score, buteurs, passeurs. C’est tout.
                </p>
              </div>

              <Link
                href={`/admin/matchs/${id}/edit`}
                className="text-sm font-bold text-white/70 underline decoration-white/30 underline-offset-4 hover:text-white"
              >
                Ouvrir la fiche complète
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-[2rem] border border-orange-200 bg-orange-50 p-5 shadow-sm md:p-6">
          <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
            <div>
              <div className="text-xs font-black uppercase tracking-wide text-neutral-400">CS Viriat</div>
              <div className="mt-1 text-2xl font-black text-neutral-950">{match.team}</div>
            </div>
            <Trophy className="hidden text-orange-500 md:block" size={26} />
            <div className="md:text-right">
              <div className="text-xs font-black uppercase tracking-wide text-neutral-400">Adversaire</div>
              <div className="mt-1 text-2xl font-black text-neutral-950">{match.opponent}</div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-orange-200/70 pt-4 text-sm font-semibold text-neutral-600">
            <span>{formatMatchDate(match.matchDate)}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={14} /> {match.location}</span>
            <span>{match.isHome ? "Domicile" : "Extérieur"}</span>
            <span className="font-black text-orange-700">{getCompetitionLabel(match.competitionKey, match.competitionLabel)}{match.roundLabel ? ` · ${match.roundLabel}` : ""}</span>
          </div>
        </section>

        <form action={saveResult} className="mt-6 grid gap-6 xl:grid-cols-[360px_1fr] xl:items-start">
          <section className="rounded-[2rem] border border-neutral-200 bg-white p-5 shadow-sm xl:sticky xl:top-24 md:p-6">
            <div className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">Étape 1</div>
            <h2 className="mt-1 text-2xl font-black text-neutral-950">Le score</h2>

            <div className="mt-4 space-y-3 rounded-2xl border border-orange-200 bg-orange-50 p-4">
              <label className="block text-sm font-bold">Statut du match<select name="status" defaultValue={match.status === "stopped" ? "stopped" : "finished"} className="input mt-1 w-full"><option value="finished">Terminé</option><option value="stopped">Arrêté</option></select></label>
              <label className="block text-sm font-bold">Motif (si arrêté)<input name="interruptionReason" maxLength={200} defaultValue={match.interruptionReason ?? ""} placeholder="Ex. : Brouillard" className="input mt-1 w-full" /></label>
              <label className="block text-sm font-bold">Minute de l’arrêt (facultatif)<input name="interruptionMinute" type="number" min={0} max={150} defaultValue={match.interruptionMinute ?? ""} className="input mt-1 w-full" /></label>
            </div>
            <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
              <label className="min-w-0">
                <span className="mb-2 block text-center text-xs font-black uppercase text-neutral-500">CSV</span>
                <input
                  name="scoreTeam"
                  type="number"
                  min="0"
                  inputMode="numeric"
                  defaultValue={match.scoreTeam ?? ""}
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-3 py-4 text-center text-4xl font-black outline-none transition focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100"
                  placeholder="0"
                />
              </label>

              <div className="pb-4 text-2xl font-black text-neutral-300">–</div>

              <label className="min-w-0">
                <span className="mb-2 block text-center text-xs font-black uppercase text-neutral-500">ADV.</span>
                <input
                  name="scoreOpponent"
                  type="number"
                  min="0"
                  inputMode="numeric"
                  defaultValue={match.scoreOpponent ?? ""}
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-3 py-4 text-center text-4xl font-black outline-none transition focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100"
                  placeholder="0"
                />
              </label>
            </div>

            {competitionAllowsPenalties(match.competitionKey) ? (
              <PenaltyFields
                initialTeam={match.penaltyScoreTeam}
                initialOpponent={match.penaltyScoreOpponent}
              />
            ) : null}

            <ManOfMatchField
              team={match.team}
              players={players.map((player) => ({
                id: player.id,
                firstName: player.firstName,
                lastName: player.lastName,
                team: player.team,
                photoUrl: player.photoUrl,
                photoConsent: player.photoConsent,
              }))}
              initialPlayerId={match.manOfMatchPlayerId}
            />

            <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800">
              <div className="flex gap-2"><CheckCircle2 className="mt-0.5 shrink-0" size={17} /><span>Le statut sélectionné sera enregistré. Un match arrêté conserve ses événements et son score provisoire, sans compter dans les statistiques. Laisse les deux scores vides si inconnus.</span></div>
            </div>

            <FormSubmitButton idleLabel="Enregistrer le résultat" className="mt-5 w-full rounded-2xl bg-orange-500 px-5 py-4 text-sm font-black text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 disabled:cursor-wait disabled:opacity-70" />
          </section>

          <section className="rounded-[2rem] border border-neutral-200 bg-white p-5 shadow-sm md:p-6">
            <div className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">Étape 2</div>
            <h2 className="mt-1 text-2xl font-black text-neutral-950">Buteurs & passeurs</h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Sélectionne seulement les joueurs concernés. Les statistiques 2026/2027 seront recalculées automatiquement.
            </p>

            <div className="mt-6">
              <MatchGoalsFields
                players={players}
                matchCategory={match.category}
                matchTeam={match.team}
                initialGoals={goalEvents.map((event) => ({
                      playerId: event.playerId,
                      type: event.type,
                    }))}
                    initialAssists={assistEvents.filter((event): event is typeof event & { playerId: string } => event.playerId !== null).map((event) => ({ playerId: event.playerId }))}
              />
            </div>

            <FormSubmitButton idleLabel="Enregistrer le résultat" className="mt-6 w-full rounded-2xl bg-orange-500 px-5 py-4 text-sm font-black text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400 disabled:cursor-wait disabled:opacity-70 xl:hidden" />
          </section>
        </form>
      </div>
    </Container>
  );
}
