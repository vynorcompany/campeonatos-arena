import { readPortalSources } from "./helpers/portal-source";
import { styleRules, utilityClasses } from "./helpers/utility-styles";
import { readStyledFileSync as readFileSync } from "./helpers/domain-source";
import assert from "node:assert/strict";

import { resolve } from "node:path";
import test from "node:test";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

test("client portal opens on Home with arena notices, client summary and featured events", () => {
  const page = read("src/app/classificacao/[arenaSlug]/page.tsx");
  const portal = readPortalSources();
  const home = read("src/lib/services/public-client-home.ts");
  const schema = read("prisma/schema.prisma");

  assert.match(page, /getPublicClientHome/);
  assert.match(page, /: "home"/);
  assert.match(portal, /Início/);
  assert.match(portal, /PortalHome/);
  assert.match(portal, /Resumo financeiro/);
  assert.match(portal, /ClientPortalEventCarousel/);
  assert.match(home, /portalAnnouncement\.findMany/);
  assert.match(home, /featuredInPortal: true/);
  assert.match(schema, /model PortalAnnouncement \{/);
  assert.match(schema, /featuredInPortal\s+Boolean\s+@default\(false\)/);
});

test("arena publishes portal notices and upcoming events in separate VX4 submenus", () => {
  const settings = read("src/app/(app)/arena/page.tsx");
  const legacySettings = read("src/app/(app)/arena/portal-cliente/page.tsx");
  const editor = read("src/components/portal-editor-panels.tsx");
  const actions = read("src/lib/actions/client-portal.ts");
  const shell = read("src/components/layout/app-shell.tsx");

  assert.match(settings, /PortalEditorPanels/);
  assert.match(settings, /activeSection === "portal"/);
  assert.match(settings, /tab=\$\{tab\}/);
  assert.match(settings, /\["notices", "Avisos"\]/);
  assert.match(editor, /panel !== "events"/);
  assert.match(editor, /Eventos em destaque/);
  assert.match(actions, /createPortalAnnouncementAction/);
  assert.match(actions, /togglePortalEventFeatureAction/);
  assert.match(legacySettings, /redirect\("\/arena\?section=portal"\)/);
  assert.doesNotMatch(shell, /\/arena\/portal-cliente/);
});

test("portal management keeps editorial forms in dialogs and publishes vertical event posts", () => {
  const editor = read("src/components/portal-editor-panels.tsx");
  const actions = read("src/lib/actions/client-portal.ts");
  const schema = read("prisma/schema.prisma");
  const home = read("src/lib/services/public-client-home.ts");
  const portal = readPortalSources();

  assert.match(editor, /Novo aviso/);
  assert.match(editor, /Novo evento/);
  assert.match(editor, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(actions, /createPortalEventPostAction/);
  assert.match(schema, /model PortalEventPost \{/);
  assert.match(home, /portalEventPost\.findMany/);
  assert.match(portal, /PortalRichText/);
});

test("portal events preserve the image on mobile and can open an optional external link", () => {
  const editor = read("src/components/portal-editor-panels.tsx");
  const actions = read("src/lib/actions/client-portal.ts");
  const schema = read("prisma/schema.prisma");
  const home = read("src/lib/services/public-client-home.ts");
  const portal = readPortalSources();
  const carousel = read("src/components/client-portal-event-carousel.tsx");
  const styles = read("src/app/globals.css");

  assert.match(schema, /linkUrl\s+String\?/);
  assert.match(editor, /name="linkUrl"/);
  assert.match(actions, /linkUrl/);
  assert.match(home, /linkUrl: true/);
  assert.match(portal, /ClientPortalEventCarousel/);
  assert.match(carousel, /event\.linkUrl/);
  assert.match(carousel, /target="_blank"/);
  assert.match(styleRules("client-portal-event-posts", {"context":"img"}), /background-color: (?:#fff|white|var\(--tw-color-white\))/);
});

test("client home filters financial entries in the database for the signed-in athlete", () => {
  const home = read("src/lib/services/public-client-home.ts");

  assert.match(home, /playerId/);
  assert.doesNotMatch(home, /entries\.filter\(\(entry\) => entry\.playerId === playerId\)/);
});

test("mobile home shows the athlete's next reservations and links booking to this arena", () => {
  const home = read("src/lib/services/public-client-home.ts");
  const reservationFilter = read("src/lib/portal/upcoming-reservations.ts");
  const portal = readPortalSources();

  assert.match(home, /upcomingPlayerReservationsWhere\(arena\.id, playerId, now\)/);
  assert.match(home, /tx\.scheduleOccurrence\.findMany\(\{ where: reservationWhere/);
  assert.match(reservationFilter, /startsAt: \{ gte: instantToArenaWallClock\(now\) \}/);
  assert.match(reservationFilter, /activeCourtOccurrenceWhere\(now\)/);
  assert.match(reservationFilter, /participants: \{ some: \{ playerId \} \}/);
  assert.match(home, /take: 3/);
  assert.match(portal, /home\.upcomingReservations\.map/);
  assert.match(portal, /data-portal-booking-cta="true"/);
  assert.match(portal, /href=\{bookingHref\}/);
  assert.match(portal, /encodeURIComponent\(arena\.slug\)/);
});

test("doubles radar filters preserve the selected arena", () => {
  const radar = read("src/components/public-doubles-radar.tsx");

  assert.match(radar, /function href\(arenaSlug: string/);
  assert.match(radar, /action="\/home"/);
  assert.match(radar, /name="arena" value=\{arenaSlug\}/);
});

test("arena can fix, edit, activate, deactivate or delete portal notices and events", () => {
  const editor = read("src/components/portal-editor-panels.tsx");
  const actions = read("src/lib/actions/client-portal.ts");

  assert.match(editor, /Editar evento/);
  assert.match(editor, /Desativar evento no portal/);
  assert.match(editor, /Ativar evento no portal/);
  assert.match(editor, /type="checkbox"/);
  assert.match(actions, /updatePortalEventPostAction/);
  assert.match(actions, /togglePortalEventPostAction/);
  assert.match(actions, /togglePortalEventPostPinAction/);
  assert.match(actions, /deletePortalEventPostAction/);
  assert.match(actions, /deletePortalAnnouncementAction/);
  assert.match(editor, /Excluir aviso/);
  assert.match(editor, /Excluir evento/);
  assert.match(editor, /Desafixar/);
  assert.match(actions, /where: \{ id, arenaId: auth\.arenaId \}/);
  assert.match(actions, /data: \{ active: !current\.active \}/);
  assert.match(actions, /data: \{ pinned: !current\.pinned \}/);
});

test("client portal presents multiple featured events in an accessible carousel", () => {
  const portal = readPortalSources();
  const carousel = read("src/components/client-portal-event-carousel.tsx");
  const styles = read("src/app/globals.css");

  assert.match(portal, /ClientPortalEventCarousel/);
  assert.match(carousel, /events\.length <= 1/);
  assert.match(carousel, /scrollBy/);
  assert.match(carousel, /Evento anterior/);
  assert.match(carousel, /Próximo evento/);
  assert.ok(utilityClasses("client-portal-event-carousel-track").length, "client-portal-event-carousel-track has component Tailwind utilities");
  assert.match(styles, /scroll-snap-type: x mandatory/);
});

test("portal only calculates league standings when the athlete opens Ligas", () => {
  const page = read("src/app/classificacao/[arenaSlug]/page.tsx");
  const standings = read("src/lib/services/public-standings.ts");

  assert.match(page, /getPublicArenaShell/);
  assert.match(page, /requestedSection === "leagues" && !isSuper12 \? getArenaPublicStandings/);
  assert.doesNotMatch(page, /Promise\.all\(\[getArenaPublicStandings/);
  assert.match(standings, /export async function getPublicArenaShell/);
  assert.match(page, /needsPortalData && !isSuper12 \? getPublicLeaguePortal/);
  assert.match(page, /section === "home" \|\| section === "announcements" \? getPublicClientHome/);
});

test("league header no longer displays the isolated notification count tag", () => {
  const portal = read("src/components/tournaments/public-league-portal.tsx");

  assert.doesNotMatch(portal, /notificação\{portal\.leagueNotifications\.length/);
});

test("portal header keeps the athlete photo and profile accessible with compact app navigation", () => {
  const portal=readPortalSources();
  assert.match(portal, /<PlayerAvatar photoUrl=\{currentClient.photoUrl\} name=\{currentClient.name\}/);
  assert.match(portal, /aria-label="Meu perfil"/);
  assert.match(portal, /PortalSidebar items=\{menuItems\}/);
  assert.match(portal, /PortalBottomNav items=\{menuItems\}/);
  assert.match(portal, /Sair da conta/);
});
