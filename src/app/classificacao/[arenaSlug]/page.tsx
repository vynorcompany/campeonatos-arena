import { resolvePortalSection } from "@/lib/portal/menu";
import { getPortalReservations } from "@/lib/services/portal-reservations";
import { arenaBookingPath } from "@/lib/arena-booking-path";
import { notFound, redirect } from "next/navigation";
import { PublicClientAuthForm } from "@/components/public-client-auth-form";
import { getPublicPlayerContext } from "@/lib/auth/player-session";
import { getPublicLeaguePortal } from "@/lib/services/public-league-portal";
import { getPublicClientComandas, getPublicClientFinance, getPublicClientHome } from "@/lib/services/public-client-home";
import { getPublicDoublesRadar } from "@/lib/services/public-doubles-radar";
import { getPublicSuper12 } from "@/lib/services/public-super12";
import { getAthletePortalNotifications } from "@/lib/services/public-player-notifications";
import { PublicStandings } from "@/components/tournaments/public-standings";
import { getArenaPublicStandings, getPublicArenaShell } from "@/lib/services/public-standings";
import {getPortalAlias} from "@/lib/portal/support-query";

export const dynamic = "force-dynamic";

export default async function PublicStandingsPage(
  props: {
    params: Promise<{ arenaSlug: string }>;
    searchParams?: Promise<{
      view?: string;
      tab?: string;
      league?: string;
      status?: string;
      data?: string;
      match?: string;
      section?: string;
      leagueTab?: string;
      leagueCategory?: string;
      weekday?: string;
      financeTab?: string;
      radarGender?: string;
      radarCategory?: string;
      athlete?: string;
      eventTab?: string;
      eventRadarView?: string;
      super12?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const directBooking = searchParams?.section === "booking-direct";
  const requestedSection = directBooking ? "booking" : searchParams?.section === "schedule" || searchParams?.section === "home" || searchParams?.section === "announcements" || searchParams?.section === "finance" || searchParams?.section === "comandas" || searchParams?.section === "leagues" || searchParams?.section === "booking" || searchParams?.section === "reservations" || searchParams?.section === "lessons" || searchParams?.section === "classes" || searchParams?.section === "profile" || searchParams?.section === "teacher" || searchParams?.section === "radar" ? searchParams.section : "home";
  const isSuper12 = requestedSection === "leagues" && searchParams?.eventTab === "super12";
  // Begin independent reads together, without delaying canonical-link redirects.
  // Settlement also handles failures if an alias redirects before these reads finish.
  const bootstrap = Promise.all([
    requestedSection === "leagues" && !isSuper12 ? getArenaPublicStandings(params.arenaSlug, { ...searchParams, league: searchParams?.leagueCategory ?? searchParams?.league }) : null,
    getPublicPlayerContext(params.arenaSlug),
    requestedSection === "leagues" && !isSuper12 ? null : getPublicArenaShell(params.arenaSlug),
  ] as const).then(value => ({ ok: true as const, value }), error => ({ ok: false as const, error }));
  const alias = await getPortalAlias(params.arenaSlug);
  if (alias && alias !== params.arenaSlug) redirect(searchParams?.section === "booking" || directBooking ? arenaBookingPath(alias) : `/classificacao/${alias}`);
  const initial = await bootstrap;
  if (!initial.ok) throw initial.error;
  const [data, { currentClient, athleteIdentity }, arenaShell] = initial.value;
  const arena = data?.arena ?? arenaShell;
  if (!arena) {
    notFound();
  }

  const section = resolvePortalSection(requestedSection, arena);
  const needsPortalData = section === "leagues" || section === "lessons" || section === "classes" || section === "teacher";
  const [portal, home, finance, comandas, radar, super12, notifications, reservations] = currentClient ? await Promise.all([
    needsPortalData && !isSuper12 ? getPublicLeaguePortal(params.arenaSlug, currentClient.playerId, searchParams?.leagueCategory, section === "teacher" ? "teacher" : undefined) : null,
    section === "home" || section === "announcements" ? getPublicClientHome(params.arenaSlug, currentClient.playerId) : null,
    section === "finance" || section === "profile" ? getPublicClientFinance(params.arenaSlug, currentClient.playerId) : null,
    (section === "comandas" || section === "finance") ? getPublicClientComandas(params.arenaSlug, currentClient.playerId, { catalog: section === "comandas" }) : null,
    section === "radar" ? getPublicDoublesRadar(params.arenaSlug, currentClient.playerId, { gender: searchParams?.radarGender, category: searchParams?.radarCategory, athleteId: searchParams?.athlete }) : null,
    section === "leagues" && isSuper12 ? getPublicSuper12(params.arenaSlug, currentClient.playerId, searchParams?.super12) : null,
    getAthletePortalNotifications(params.arenaSlug, currentClient.playerId),
    section === "reservations" ? getPortalReservations(params.arenaSlug) : [],
  ]) : [null, null, null, null, null, null, [], []];
  const leagueTab = searchParams?.leagueTab === "pairs" || searchParams?.leagueTab === "ranking" || searchParams?.leagueTab === "rules" || searchParams?.leagueTab === "prizes" ? searchParams.leagueTab : "games";
  const authReturnTo = section === "booking" ? `${arenaBookingPath(params.arenaSlug)}${searchParams?.data ? `?data=${encodeURIComponent(searchParams.data)}` : ""}` : `/classificacao/${encodeURIComponent(params.arenaSlug)}?section=${section}${searchParams?.data ? `&data=${encodeURIComponent(searchParams.data)}` : ""}`;
  const bookingAuthReturnTo = section === "booking" && searchParams?.match ? `${authReturnTo}${authReturnTo.includes("?") ? "&" : "?"}match=${encodeURIComponent(searchParams.match)}` : authReturnTo;
  return <PublicStandings data={data} arena={arena} currentClient={currentClient} athleteArenas={athleteIdentity?.arenas ?? []} portal={portal} reservations={reservations} home={home} finance={finance} comandas={comandas} radar={radar} radarGender={searchParams?.radarGender} radarCategory={searchParams?.radarCategory} super12={super12} notifications={notifications} eventTab={searchParams?.eventTab === "super12" ? "super12" : searchParams?.eventTab === "radar" ? "radar" : "leagues"} eventRadarView={searchParams?.eventRadarView === "all" ? "all" : "region"} super12Id={searchParams?.super12} financeTab={searchParams?.financeTab === "history" ? "history" : "upcoming"} section={section} directBooking={directBooking} leagueTab={leagueTab} leagueCategoryId={searchParams?.leagueCategory} bookingDate={searchParams?.data} bookingMatchId={searchParams?.match} weekday={searchParams?.weekday} authForm={<PublicClientAuthForm arenaSlug={params.arenaSlug} returnTo={bookingAuthReturnTo} />} />;
}
