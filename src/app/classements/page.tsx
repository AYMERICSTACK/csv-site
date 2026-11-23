export const revalidate = 300;

import Container from "@/components/Container";
import PublicRankingsBoard from "@/components/PublicRankingsBoard";
import { prisma } from "@/lib/prisma";
import { parseParisDateTime } from "@/lib/paris-datetime";
import { buildSharedPhotoMap, playerIdentityKey } from "@/lib/player-photo-sync";
import {
  CURRENT_FOOTBALL_SEASON,
  getFootballSeasonDateRange,
} from "@/lib/football-season";

const FFF_CLUB_URL =
  "https://epreuves.fff.fr/competition/club/504312-c-s-viriat/club";


function getParisWeekendRanges(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );

  // Date calendrier uniquement : UTC évite que le fuseau du serveur ne décale le jour.
  const today = new Date(Date.UTC(values.year, values.month - 1, values.day));
  const dayOfWeek = today.getUTCDay();

  // Pour le club, le "week-end football" va du vendredi au dimanche inclus.
  // Du lundi au jeudi, on vise le vendredi qui arrive ; du vendredi au dimanche,
  // on reste sur le week-end en cours.
  const daysUntilFriday =
    dayOfWeek >= 1 && dayOfWeek <= 4 ? 5 - dayOfWeek : dayOfWeek === 5 ? 0 : dayOfWeek === 6 ? -1 : -2;

  const friday = new Date(today);
  friday.setUTCDate(today.getUTCDate() + daysUntilFriday);

  const resultsFriday = new Date(friday);
  // Du vendredi au dimanche, les résultats affichés sont ceux du week-end
  // en cours. Du lundi au jeudi, on garde le week-end qui vient de finir.
  if (dayOfWeek >= 1 && dayOfWeek <= 4) {
    resultsFriday.setUTCDate(friday.getUTCDate() - 7);
  }

  const formatDate = (date: Date) =>
    `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
      date.getUTCDate(),
    ).padStart(2, "0")}`;

  const range = (startDay: Date) => {
    const monday = new Date(startDay);
    monday.setUTCDate(startDay.getUTCDate() + 3);

    return {
      start: parseParisDateTime(`${formatDate(startDay)}T00:00`),
      end: parseParisDateTime(`${formatDate(monday)}T00:00`),
    };
  };

  return {
    upcomingWeekend: range(friday),
    resultsWeekend: range(resultsFriday),
  };
}

const defaultOfficialTeamRankings = [
  { label: "Seniors 1", category: "Seniors", level: "Équipe fanion" },
  { label: "Seniors 2", category: "Seniors", level: "Réserve" },
  { label: "Seniors 3", category: "Seniors", level: "District" },
  { label: "Seniors 4", category: "Seniors", level: "District" },
  { label: "U20", category: "Formation", level: "Jeunes" },
  { label: "U17", category: "Formation", level: "Jeunes" },
  { label: "U15 1", category: "Formation", level: "Jeunes" },
  { label: "U15 2", category: "Formation", level: "Jeunes" },
  { label: "U13 1", category: "Formation", level: "Jeunes" },
  { label: "U13 2", category: "Formation", level: "Jeunes" },
  { label: "U13 3", category: "Formation", level: "Jeunes" },
];

export default async function ClassementsPage() {
  const season = CURRENT_FOOTBALL_SEASON;
  const { start, end } = getFootballSeasonDateRange(season);
  const now = new Date();
  const { upcomingWeekend, resultsWeekend } = getParisWeekendRanges(now);

  const [players, teamSettings, seasonMatches] = await Promise.all([
    prisma.player.findMany({
      where: {
        isActive: true,
      },
      include: {
        stats: {
          where: { season },
          take: 1,
        },
      },
      orderBy: [{ category: "asc" }, { lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.teamSetting.findMany(),
    prisma.match.findMany({
      where: {
        matchDate: {
          gte: start,
          lt: end,
        },
      },
      orderBy: {
        matchDate: "asc",
      },
    }),
  ]);

  const sharedPhotos = buildSharedPhotoMap(players);

  const formattedPlayers = players.map((player) => ({
    id: player.id,
    firstName: player.firstName,
    lastName: player.lastName,
    team: player.team,
    category: player.category,
    photoUrl: sharedPhotos.get(playerIdentityKey(player.firstName, player.lastName))?.portraitUrl || sharedPhotos.get(playerIdentityKey(player.firstName, player.lastName))?.photoUrl || null,
    photoConsent: player.photoConsent,
    goals: player.stats[0]?.goals || 0,
    assists: player.stats[0]?.assists || 0,
  }));

  const completedMatches = seasonMatches.filter(
    (match) =>
      match.status === "finished" &&
      match.scoreTeam !== null &&
      match.scoreOpponent !== null,
  );

  const wins = completedMatches.filter(
    (match) => (match.scoreTeam ?? 0) > (match.scoreOpponent ?? 0),
  ).length;
  const draws = completedMatches.filter(
    (match) => match.scoreTeam === match.scoreOpponent,
  ).length;
  const losses = completedMatches.filter(
    (match) => (match.scoreTeam ?? 0) < (match.scoreOpponent ?? 0),
  ).length;

  const goalsFor = completedMatches.reduce(
    (total, match) => total + (match.scoreTeam ?? 0),
    0,
  );
  const goalsAgainst = completedMatches.reduce(
    (total, match) => total + (match.scoreOpponent ?? 0),
    0,
  );

  const recentResults = completedMatches
    .filter(
      (match) =>
        match.matchDate >= resultsWeekend.start &&
        match.matchDate < resultsWeekend.end,
    )
    .sort((a, b) => a.matchDate.getTime() - b.matchDate.getTime())
    .map((match) => ({
      id: match.id,
      category: match.category,
      team: match.team,
      opponent: match.opponent,
      matchDate: match.matchDate.toISOString(),
      location: match.location,
      isHome: match.isHome,
      scoreTeam: match.scoreTeam,
      scoreOpponent: match.scoreOpponent,
      penaltyScoreTeam: match.penaltyScoreTeam,
      penaltyScoreOpponent: match.penaltyScoreOpponent,
    }));

  const upcomingMatches = seasonMatches
    .filter(
      (match) =>
        match.matchDate >= upcomingWeekend.start &&
        match.matchDate < upcomingWeekend.end &&
        match.status !== "finished" &&
        match.status !== "cancelled",
    )
    .map((match) => ({
      id: match.id,
      category: match.category,
      team: match.team,
      opponent: match.opponent,
      matchDate: match.matchDate.toISOString(),
      location: match.location,
      isHome: match.isHome,
      status: match.status,
    }));

  const teamSettingsByName = new Map(
    teamSettings.map((setting) => [setting.team, { sync: setting.fffUrl, public: setting.fffPublicUrl }]),
  );

  const officialTeamRankings = defaultOfficialTeamRankings.map((team) => ({
    ...team,
    url: teamSettingsByName.get(team.label)?.sync || undefined,
    publicUrl: teamSettingsByName.get(team.label)?.public || (team.label === "Seniors 1" ? "https://epreuves.fff.fr/competition/engagement/457862-seniors-regional-3/phase/1/8/classement" : undefined),
  }));

  return (
    <Container>
      <div className="py-14">
        <PublicRankingsBoard
          season={season}
          players={formattedPlayers}
          fffClubUrl={FFF_CLUB_URL}
          officialTeamRankings={officialTeamRankings}
          seasonSummary={{
            played: completedMatches.length,
            wins,
            draws,
            losses,
            goalsFor,
            goalsAgainst,
          }}
          recentResults={recentResults}
          upcomingMatches={upcomingMatches}
        />
      </div>
    </Container>
  );
}
