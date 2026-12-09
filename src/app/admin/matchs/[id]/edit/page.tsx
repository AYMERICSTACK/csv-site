import FormSubmitButton from "@/components/ui/FormSubmitButton";
import {
  OWN_GOAL_VALUE,
  parseGoalPlayerIds,
  buildGoalEvents,
  buildScorersText,
} from "@/lib/own-goals";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Container from "@/components/Container";
import { prisma } from "@/lib/prisma";
import { refreshPlayerStats } from "@/lib/player-stats";
import MatchGoalsFields from "@/components/MatchGoalsFields";
import CompetitionFields from "@/components/CompetitionFields";
import PenaltyFields from "@/components/PenaltyFields";
import { CLUB_CATEGORIES } from "@/lib/categories";
import { MATCH_TEAMS } from "@/lib/teams";
import { hasOnlyOneScoreFilled } from "@/lib/match-status";
import { parseParisDateTime } from "@/lib/paris-datetime";
import { requireRole } from "@/lib/auth-guard";
import {
  competitionAllowsPenalties,
  getCompetitionDefinition,
  getCompetitionLabel,
  isKnockoutCompetition,
} from "@/lib/competitions";

type PageProps = {
  params: Promise<{ id: string }>;
};

/* ================= PAGE ================= */

export default async function EditMatchPage({ params }: PageProps) {
  await requireRole(["admin", "educateurs"]);

  const { id } = await params;

  const match = await prisma.match.findUnique({
    where: { id },
  });

  if (!match) redirect("/admin/matchs");

  const players = await prisma.player.findMany({
    where: {
      isActive: true,
    },
    orderBy: [{ category: "asc" }, { lastName: "asc" }, { firstName: "asc" }],
  });

  const goalEvents = await prisma.matchEvent.findMany({
    where: {
      matchId: match.id,
      type: { in: ["GOAL", "OWN_GOAL"] },
    },
  });

  const assistEvents = await prisma.matchEvent.findMany({
    where: {
      matchId: match.id,
      type: "ASSIST",
    },
  });

  const safeCategory = CLUB_CATEGORIES.includes(
    match.category as (typeof CLUB_CATEGORIES)[number],
  )
    ? match.category
    : "";

  const safeTeam = MATCH_TEAMS.includes(
    match.team as (typeof MATCH_TEAMS)[number],
  )
    ? match.team
    : "";

  /* ================= ACTION ================= */

  async function updateMatch(formData: FormData) {
    "use server";

    await requireRole(["admin", "educateurs"]);

    const id = String(formData.get("id") || "").trim();
    const category = String(formData.get("category") || "").trim();
    const team = String(formData.get("team") || "").trim();
    const opponent = String(formData.get("opponent") || "").trim();
    const matchDate = String(formData.get("matchDate") || "").trim();
    const location = String(formData.get("location") || "").trim();
    const isHomeValue = String(formData.get("isHome") || "true");
    const status = String(formData.get("status") || "scheduled");
    const scoreTeamValue = String(formData.get("scoreTeam") || "").trim();
    const scoreOpponentValue = String(
      formData.get("scoreOpponent") || "",
    ).trim();
    const competitionKey = String(
      formData.get("competitionKey") || "championship",
    ).trim();
    const competitionCustomLabel = String(
      formData.get("competitionCustomLabel") || "",
    ).trim();
    const roundLabel = String(formData.get("roundLabel") || "").trim();
    const penaltyScoreTeamValue = String(
      formData.get("penaltyScoreTeam") || "",
    ).trim();
    const penaltyScoreOpponentValue = String(
      formData.get("penaltyScoreOpponent") || "",
    ).trim();

    const goalPlayerIds = parseGoalPlayerIds(formData);
    const realGoalPlayerIds = goalPlayerIds.filter(
      (id) => id !== OWN_GOAL_VALUE,
    );

    const assistPlayerIds = formData
      .getAll("assistPlayerId")
      .map((v) => String(v || "").trim())
      .filter(Boolean);

    if (!id || !category || !team || !opponent || !matchDate || !location) {
      throw new Error("Champs manquants.");
    }

    if (hasOnlyOneScoreFilled(scoreTeamValue, scoreOpponentValue)) {
      throw new Error("Les deux scores doivent être remplis.");
    }

    const competition = getCompetitionDefinition(competitionKey);
    if (!competition) throw new Error("Compétition invalide.");

    const eligible =
      competition.teams === "all" || competition.teams.includes(team);
    if (!eligible)
      throw new Error(
        "Cette compétition n’est pas disponible pour cette équipe.",
      );

    const allowedStatuses = [
      "scheduled",
      "finished",
      "postponed",
      "cancelled",
      "stopped",
    ] as const;
    const selectedStatus = allowedStatuses.includes(
      status as (typeof allowedStatuses)[number],
    )
      ? status
      : "scheduled";

    const hasPenaltyTeam = penaltyScoreTeamValue !== "";
    const hasPenaltyOpponent = penaltyScoreOpponentValue !== "";
    if (hasPenaltyTeam !== hasPenaltyOpponent) {
      throw new Error("Renseigne les deux scores de la séance de tirs au but.");
    }

    let penaltyScoreTeam: number | null = null;
    let penaltyScoreOpponent: number | null = null;
    if (hasPenaltyTeam && hasPenaltyOpponent) {
      penaltyScoreTeam = Number(penaltyScoreTeamValue);
      penaltyScoreOpponent = Number(penaltyScoreOpponentValue);
      if (
        !competitionAllowsPenalties(competitionKey) ||
        !Number.isInteger(penaltyScoreTeam) ||
        !Number.isInteger(penaltyScoreOpponent) ||
        penaltyScoreTeam < 0 ||
        penaltyScoreOpponent < 0 ||
        penaltyScoreTeam === penaltyScoreOpponent
      ) {
        throw new Error("La séance de tirs au but n’est pas valide.");
      }
      if (scoreTeamValue !== scoreOpponentValue) {
        throw new Error(
          "Les tirs au but ne peuvent être saisis que si le score du match est à égalité.",
        );
      }
    }

    if (
      selectedStatus === "finished" &&
      isKnockoutCompetition(competitionKey) &&
      scoreTeamValue !== "" &&
      scoreTeamValue === scoreOpponentValue &&
      penaltyScoreTeam === null
    ) {
      throw new Error(
        "Ce match de coupe est à égalité : renseigne les tirs au but.",
      );
    }

    const selectedGoalPlayers = await prisma.player.findMany({
      where: {
        id: {
          in: realGoalPlayerIds,
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    });

    const selectedAssistPlayers = await prisma.player.findMany({
      where: { id: { in: assistPlayerIds } },
      select: { id: true },
    });
    if (
      new Set(realGoalPlayerIds).size !== selectedGoalPlayers.length ||
      new Set(assistPlayerIds).size !== selectedAssistPlayers.length
    ) {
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
          category,
          team,
          opponent,
          matchDate: parseParisDateTime(matchDate),
          location,
          isHome: isHomeValue === "true",
          status: selectedStatus,
          interruptionReason:
            selectedStatus === "stopped"
              ? String(formData.get("interruptionReason") || "")
                  .trim()
                  .slice(0, 200) || null
              : null,
          interruptionMinute:
            selectedStatus === "stopped"
              ? (match?.interruptionMinute ?? null)
              : null,
          ...(selectedStatus === "stopped" ? { manOfMatchPlayerId: null } : {}),
          competitionKey,
          competitionLabel: getCompetitionLabel(
            competitionKey,
            competitionCustomLabel,
          ),
          competitionType: competition.type,
          roundLabel: roundLabel || null,
          penaltyScoreTeam,
          penaltyScoreOpponent,
          scoreTeam: scoreTeamValue ? Number(scoreTeamValue) : null,
          scoreOpponent: scoreOpponentValue ? Number(scoreOpponentValue) : null,
          scorers: scorersText || null,
        },
      });

      await tx.matchEvent.deleteMany({
        where: { matchId: id },
      });

      if (eventsData.length > 0) {
        await tx.matchEvent.createMany({
          data: eventsData,
        });
      }
    });

    const affectedPlayerIds = Array.from(
      new Set([
        ...previousEvents
          .map((event) => event.playerId)
          .filter((id): id is string => id !== null),
        ...realGoalPlayerIds,
        ...assistPlayerIds,
      ]),
    );

    await refreshPlayerStats(affectedPlayerIds);

    revalidatePath("/");
    revalidatePath("/calendrier");
    revalidatePath("/admin/matchs");
    revalidatePath(`/admin/matchs/${id}/edit`);
    revalidatePath("/admin/equipes");
    revalidatePath(
      `/admin/equipes/${team
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")}`,
    );
    revalidatePath("/classements");

    redirect("/admin/matchs");
  }

  const backHref = safeTeam
    ? `/admin/equipes/${safeTeam
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")}`
    : "/admin/matchs";

  return (
    <Container>
      <div className="py-14">
        <section className="overflow-hidden rounded-[2rem] border border-neutral-200 bg-neutral-950 shadow-[0_24px_80px_-45px_rgba(0,0,0,0.55)]">
          <div className="relative p-6 text-white md:p-8">
            <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-csv-orange/20 blur-3xl" />

            <div className="relative flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-neutral-900">
                    Match
                  </span>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white">
                    {safeTeam || match.team}
                  </span>
                </div>

                <h1 className="mt-4 text-4xl font-black tracking-tight md:text-5xl">
                  Modifier le match
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75 md:text-base">
                  Mettez à jour les informations du match, le score, les buteurs
                  et les passeurs.
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href={backHref}
                    className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/15"
                  >
                    ← Retour à l’équipe
                  </a>

                  <a
                    href="/admin/matchs"
                    className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/15"
                  >
                    Tous les matchs
                  </a>

                  <a
                    href="/espace-educateurs"
                    className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/15"
                  >
                    Tableau de bord sportif
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/10 px-5 py-4 text-center">
                <div className="text-xs font-bold uppercase text-white/60">
                  Score actuel
                </div>
                <div className="mt-1 text-3xl font-black">
                  {match.scoreTeam ?? "-"} - {match.scoreOpponent ?? "-"}
                </div>
                {match.penaltyScoreTeam !== null &&
                match.penaltyScoreOpponent !== null ? (
                  <div className="mt-1 text-xs font-black text-orange-300">
                    TAB {match.penaltyScoreTeam} - {match.penaltyScoreOpponent}
                  </div>
                ) : null}
                <div className="mt-2 text-xs font-bold text-white/60">
                  {getCompetitionLabel(
                    match.competitionKey,
                    match.competitionLabel,
                  )}
                  {match.roundLabel ? ` · ${match.roundLabel}` : ""}
                </div>
              </div>
            </div>
          </div>
        </section>

        <form action={updateMatch} className="mt-8">
          <input type="hidden" name="id" value={match.id} />

          <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
            <div className="space-y-6">
              <section className="rounded-[2rem] border border-neutral-200 bg-white p-6 shadow-sm">
                <div>
                  <div className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">
                    Informations
                  </div>
                  <h2 className="mt-1 text-2xl font-black text-neutral-950">
                    Détails du match
                  </h2>
                </div>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <select
                    name="category"
                    defaultValue={safeCategory}
                    className="input"
                  >
                    <option value="">Sélectionner une catégorie</option>

                    {CLUB_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>

                  <select name="team" defaultValue={safeTeam} className="input">
                    <option value="">Sélectionner une équipe</option>

                    {MATCH_TEAMS.map((team) => (
                      <option key={team} value={team}>
                        {team}
                      </option>
                    ))}
                  </select>

                  <input
                    name="opponent"
                    defaultValue={match.opponent}
                    className="input"
                    placeholder="Adversaire"
                  />

                  <input
                    name="matchDate"
                    type="datetime-local"
                    defaultValue={new Date(match.matchDate)
                      .toLocaleString("sv-SE", {
                        timeZone: "Europe/Paris",
                      })
                      .replace(" ", "T")
                      .slice(0, 16)}
                    className="input"
                  />

                  <input
                    name="location"
                    defaultValue={match.location}
                    className="input md:col-span-2"
                    placeholder="Lieu"
                  />
                </div>

                <div className="mt-5 border-t border-neutral-100 pt-5">
                  <CompetitionFields
                    initialTeam={match.team}
                    initialCompetitionKey={match.competitionKey}
                    initialCompetitionLabel={match.competitionLabel}
                    initialRoundLabel={match.roundLabel}
                  />
                </div>
              </section>

              <section className="rounded-[2rem] border border-neutral-200 bg-white p-6 shadow-sm">
                <div>
                  <div className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">
                    Buteurs / Passeurs
                  </div>
                  <h2 className="mt-1 text-2xl font-black text-neutral-950">
                    Actions CS Viriat
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                    Ajoutez les buteurs et les passeurs. Les classements seront
                    mis à jour automatiquement.
                  </p>
                </div>

                <div className="mt-6">
                  <MatchGoalsFields
                    players={players}
                    matchCategory={safeCategory}
                    matchTeam={match.team}
                    initialGoals={goalEvents.map((event) => ({
                      playerId: event.playerId,
                      type: event.type,
                    }))}
                    initialAssists={assistEvents
                      .filter(
                        (event): event is typeof event & { playerId: string } =>
                          event.playerId !== null,
                      )
                      .map((event) => ({
                        playerId: event.playerId,
                      }))}
                  />
                </div>
              </section>
            </div>

            <aside className="xl:sticky xl:top-24 xl:self-start">
              <section className="rounded-[2rem] border border-neutral-200 bg-white p-6 shadow-sm">
                <div>
                  <div className="text-xs font-black uppercase tracking-[0.18em] text-orange-600">
                    Résultat
                  </div>
                  <h2 className="mt-1 text-2xl font-black text-neutral-950">
                    Score & statut
                  </h2>
                </div>

                <div className="mt-6 space-y-4">
                  <select
                    name="status"
                    defaultValue={match.status}
                    className="input"
                  >
                    <option value="scheduled">Programmé</option>
                    <option value="finished">Terminé</option>
                    <option value="postponed">Reporté</option>
                    <option value="stopped">Arrêté</option>
                    <option value="cancelled">Annulé</option>
                  </select>

                  <input
                    name="interruptionReason"
                    defaultValue={match.interruptionReason ?? ""}
                    placeholder="Motif si arrêté"
                    maxLength={200}
                    className="input"
                  />
                  <select
                    name="isHome"
                    defaultValue={match.isHome ? "true" : "false"}
                    className="input"
                  >
                    <option value="true">Domicile</option>
                    <option value="false">Extérieur</option>
                  </select>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      name="scoreTeam"
                      type="number"
                      min="0"
                      defaultValue={match.scoreTeam ?? ""}
                      className="input"
                      placeholder="CSV"
                    />

                    <input
                      name="scoreOpponent"
                      type="number"
                      min="0"
                      defaultValue={match.scoreOpponent ?? ""}
                      className="input"
                      placeholder="Adv."
                    />
                  </div>

                  {competitionAllowsPenalties(match.competitionKey) ? (
                    <PenaltyFields
                      initialTeam={match.penaltyScoreTeam}
                      initialOpponent={match.penaltyScoreOpponent}
                    />
                  ) : null}
                </div>

                <div className="mt-6 grid gap-3">
                  <FormSubmitButton
                    idleLabel="Enregistrer"
                    className="rounded-xl bg-csv-orange px-5 py-3 text-sm font-black text-white transition hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
                  />

                  <a
                    href={backHref}
                    className="inline-flex items-center justify-center rounded-xl border border-neutral-200 bg-white px-5 py-3 text-sm font-bold text-neutral-700 transition hover:bg-neutral-50"
                  >
                    Annuler
                  </a>
                </div>
              </section>
            </aside>
          </div>
        </form>
      </div>
    </Container>
  );
}
