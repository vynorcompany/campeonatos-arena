"use client";

import { usePortalConfirmation } from "@/components/portal/action-confirmation";
import { SmartEntitySelect } from "@/components/forms/smart-entity-select";

import { PortalChoice } from "@/components/portal/portal-choice";
import { cx } from "@/lib/ui/classes";
import { viewStyles } from "./public-league-portal.utilities";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PublicEventResultForm } from "./public-event-result-form";
import { PublicLeagueResultForm } from "./public-league-result-form";
import { requestLeagueMedicalSubstitutionAction } from "@/lib/actions/league-medical-substitutions";
import Link from "next/link";
import { arenaBookingPath } from "@/lib/arena-booking-path";

type Portal = NonNullable<
  Awaited<
    ReturnType<
      typeof import("@/lib/services/public-league-portal").getPublicLeaguePortal
    >
  >
>;

export function PublicLeaguePortal({
  arenaSlug,
  portal,
  view = "games",
  showPrize = true,
  hideCategoryPicker = false,
}: {
  arenaSlug: string;
  playerName: string;
  portal: Portal;
  view?: "games" | "pairs";
  showPrize?: boolean;
  hideCategoryPicker?: boolean;
}) {
  const confirm = usePortalConfirmation();
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [resultNotice, setResultNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const mutedText = cx(viewStyles.muted, "tw:text-[#606874]! tw:dark:text-[#a4b3c8]!");
  const submit = (
    form: HTMLFormElement,
    action: (data: FormData) => Promise<void | { error: string }>,
    success: string,
  ) =>
    startTransition(async () => {
      try {
        const result = await action(new FormData(form));
        if (result && "error" in result) {
          setMessage(result.error);
          return;
        }
        if (confirm) confirm({ message: success }); else setMessage(success);
        // A resposta altera dados renderizados no servidor (status da proposta
        // e agenda). Sem o refresh o botão parece não ter funcionado até a
        // pessoa atualizar o navegador manualmente.
        router.refresh();
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível concluir a ação.",
        );
      }
    });
  const isLeague = !portal.selectedLeagueFormat || portal.selectedLeagueFormat === "LEAGUE";
  const isTrio = portal.selectedLeagueFormat === "TRIO";
  const registeredTeamsTitle = isTrio ? "Equipes inscritas" : "Duplas inscritas";
  const unit = isLeague ? "Semana" : "Rodada";
  const ownPairs = portal.pairs.filter(
    (pair) => isLeague && pair.categoryId === portal.selectedLeagueCategoryId,
  );
  const challenges = portal.challenges.filter(
    (challenge) => isLeague && challenge.categoryId === portal.selectedLeagueCategoryId,
  );
  const selectedCategory = portal.leagueCategories.find(
    (category) => category.id === portal.selectedLeagueCategoryId,
  );
  const leagueResultsByWeek = Array.from(
    portal.leagueResults
      .reduce((weeks, result) => {
        const block = result.block ?? 0;
        const current = weeks.get(block) ?? {
          block,
          period: result.period,
          results: [] as typeof portal.leagueResults,
        };
        current.results.push(result);
        weeks.set(block, current);
        return weeks;
      }, new Map<number, { block: number; period: string; results: typeof portal.leagueResults }>())
      .values(),
  );
  const [selectedWeekBlock, setSelectedWeekBlock] = useState<number | null>(
    null,
  );
  const selectedWeek =
    leagueResultsByWeek.find((week) => week.block === selectedWeekBlock) ??
    leagueResultsByWeek[0];
  const selectedWeekIndex = leagueResultsByWeek.findIndex((week) => week.block === selectedWeek?.block);

  const selectedRoundLabel = selectedWeek ? `${unit} ${isLeague ? selectedWeek.block : selectedWeekIndex + 1}` : "";

  useEffect(() => {
    const focusNotifiedMatch = () => {
      const matchId = window.location.hash.match(/^#jogo-([^?]+)/)?.[1];
      if (!matchId) return;
      const result = portal.leagueResults.find((item) => item.id === matchId);
      if (result) setSelectedWeekBlock(result.block ?? 0);

      // O hash é somente um comando pontual vindo do aviso. Após ler o alvo,
      // limpamos a URL para que um refresh não dispare o foco novamente.
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );

      window.setTimeout(() => {
        const visibleMatch = document.getElementById(`jogo-${matchId}`);
        if (!visibleMatch) return;
        visibleMatch.scrollIntoView({ behavior: "smooth", block: "center" });
        visibleMatch.classList.remove("is-notification-highlight");
        window.requestAnimationFrame(() =>
          visibleMatch.classList.add("is-notification-highlight"),
        );
        window.setTimeout(
          () => visibleMatch.classList.remove("is-notification-highlight"),
          2600,
        );
      }, 180);
    };

    focusNotifiedMatch();
    window.addEventListener("hashchange", focusNotifiedMatch);
    return () => window.removeEventListener("hashchange", focusNotifiedMatch);
  }, [portal.leagueResults]);

  return (
    <section className={cx(hideCategoryPicker ? "tw:grid tw:min-w-0 tw:gap-4" : viewStyles.public_league_portal_section_card_stack_md, "tw:viewport-700:mx-0! tw:viewport-700:mt-2! tw:viewport-700:w-full! tw:viewport-700:min-w-0! tw:viewport-700:grid-cols-[minmax(0,1fr)]! tw:viewport-700:border-0! tw:viewport-700:bg-transparent! tw:viewport-700:p-0! tw:viewport-700:shadow-none! tw:viewport-700:text-[#133047]! tw:viewport-700:dark:text-[#eaf3ff]!")}>
      {!hideCategoryPicker && (selectedCategory ? (
        <form
          method="get"
          action={`/classificacao/${arenaSlug}`}
          className="portal-league-category-card tw:grid tw:min-w-0 tw:gap-3 tw:rounded-lg tw:border tw:border-[#d8e5e9] tw:bg-white tw:p-4 tw:text-[#133047] tw:dark:border-[#2a4161] tw:dark:bg-[#0b1a30] tw:dark:text-[#eaf3ff] tw:viewport-700:p-3"
        >
          <input type="hidden" name="arena" value={arenaSlug} />
          <input type="hidden" name="section" value="leagues" />
          <input type="hidden" name="leagueTab" value={view} />
          <input type="hidden" name="tab" value="games" />
          <div>
            <PortalChoice label="Categoria" name="leagueCategory" defaultValue={portal.selectedLeagueCategoryId ?? ""} options={portal.leagueCategories.map(category => ({ value: category.id, label: category.label }))} />
          </div>
          <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:text-xs">
            <span className="tw:text-[#606874] tw:dark:text-[#a4b3c8]">{selectedCategory.member ? "Sua categoria" : "Categoria pública"}</span>
            <span>Inscrição: {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(selectedCategory.registrationFeeCents / 100)} por atleta</span>
          </div>
        </form>
      ) : portal.leagueCategories.length ? (
        <form
          method="get"
          action={`/classificacao/${arenaSlug}`}
          className={viewStyles.portal_league_category_picker}
        >
          <input type="hidden" name="arena" value={arenaSlug} />
          <input type="hidden" name="section" value="leagues" />
          <input type="hidden" name="leagueTab" value={view} />
          <input type="hidden" name="tab" value="games" />
          <div>
            <PortalChoice label="Categoria" name="leagueCategory" defaultValue={portal.selectedLeagueCategoryId ?? ""} options={portal.leagueCategories.map(category => ({ value: category.id, label: category.label }))} />
          </div>
        </form>
      ) : null)}
      {view === "pairs" ? (
        <><section className={cx(viewStyles.portal_league_pairs, "tw:viewport-700:hidden!")}>
          <h3>{registeredTeamsTitle}</h3>
          {portal.selectedLeaguePairs.length ? (
            <div>
              <>{portal.selectedLeaguePairs.map((pair) => (
                <article key={pair.id}>
                  <div>
                    <strong>{pair.name}</strong>
                  </div>
                  {pair.groupName ? <small>{pair.groupName}</small> : null}
                </article>
              ))}</>
            </div>
          ) : (
            <p className={mutedText}>{portal.leagueCategories.length ? `Ainda não há ${isTrio ? "equipes" : "duplas"} nesta categoria.` : "Nenhuma categoria disponível."}</p>
          )}
        </section>
        <section aria-label={registeredTeamsTitle} className="tw:mx-1 tw:mt-3 tw:mb-24 tw:hidden tw:rounded-2xl tw:border tw:border-[#d8e5e9] tw:bg-white tw:p-4 tw:viewport-700:block tw:dark:border-[#3e5e8b] tw:dark:bg-[#10294c]">
          <div className="tw:mb-3 tw:flex tw:items-center tw:justify-between tw:gap-3"><h2 className="tw:m-0 tw:text-base tw:font-semibold tw:text-[#133047]! tw:dark:text-[#eaf3ff]!">{registeredTeamsTitle}</h2><span className="tw:text-xs tw:text-[#606874]! tw:dark:text-[#a4b3c8]!">{portal.selectedLeaguePairs.length}</span></div>
          {portal.selectedLeaguePairs.length ? <div className="tw:grid tw:gap-2"><>{portal.selectedLeaguePairs.map((pair, index) => <article key={pair.id} className="tw:flex tw:items-start tw:gap-3 tw:rounded-xl tw:border tw:border-[#d8e5e9] tw:bg-white tw:p-3 tw:dark:border-[#2a4161] tw:dark:bg-[#102441]"><span className="tw:grid tw:size-8 tw:shrink-0 tw:place-items-center tw:rounded-full tw:bg-[#174983] tw:text-xs tw:font-semibold tw:text-white! tw:dark:bg-[#174983] tw:dark:text-white!">{index + 1}</span><div className="tw:min-w-0"><strong className="tw:block tw:break-words tw:text-sm tw:leading-snug tw:text-[#133047]! tw:dark:text-[#eaf3ff]!">{pair.name}</strong>{pair.groupName ? <small className="tw:mt-1 tw:block tw:text-xs tw:text-[#606874]! tw:dark:text-[#a4b3c8]!">{pair.groupName}</small> : null}</div></article>)}</></div> : <p className="tw:m-0 tw:text-sm tw:text-[#606874]! tw:dark:text-[#a4b3c8]!">{portal.leagueCategories.length ? `Ainda não há ${isTrio ? "equipes" : "duplas"} nesta categoria.` : "Nenhuma categoria disponível."}</p>}
        </section></>
      ) : (
        <>
          {portal.leagueNotifications.length ? (
            <section className={viewStyles.public_portal_notifications}>
              {portal.leagueNotifications.map((notification) => (
                <a
                  className={viewStyles.public_portal_notification_reservation}
                  href={notification.href || "#"}
                  key={notification.id}
                >
                  <span
                    className={viewStyles.public_portal_notification_icon}
                    aria-hidden="true"
                  >
                    ⌁
                  </span>
                  <span className={viewStyles.public_portal_notification_copy}>
                    <strong>{notification.title}</strong>
                    <small>{notification.message}</small>
                  </span>
                  <span className={viewStyles.public_portal_notification_view}>Ver</span>
                </a>
              ))}
            </section>
          ) : null}
          {isLeague && showPrize && portal.prizes.length ? (
            <section className={viewStyles.public_league_prizes}>
              <h3>{isLeague ? "Premiação da Liga" : "Premiação do torneio"}</h3>
              <>{portal.prizes.map((prize) => (
                <article key={prize.id}>
                  <strong>
                    {prize.eventName} · {prize.categoryName}
                  </strong>
                  <p className={viewStyles.public_league_prize_description}>
                    {prize.description}
                  </p>
                </article>
              ))}</>
            </section>
          ) : null}
          <section className={cx(hideCategoryPicker ? "tw:grid tw:min-w-0 tw:gap-3" : viewStyles.portal_league_results, !hideCategoryPicker && "tw:viewport-700:min-w-0! tw:viewport-700:grid-cols-[minmax(0,1fr)]! tw:viewport-700:[&_h3]:text-[#133047]! tw:viewport-700:dark:[&_h3]:text-[#eaf3ff]! tw:viewport-700:[&_>_header_>_small]:hidden! tw:viewport-700:[&_>_header_span]:hidden!")}>
            {hideCategoryPicker ? <header className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:border-t tw:border-[var(--portal-line)] tw:pt-4"><h3 className="tw:m-0 tw:text-base tw:font-semibold">Jogos e resultados</h3>{selectedWeek ? <nav aria-label={isLeague ? "Selecionar semana da Liga" : "Selecionar rodada do torneio"} className="tw:flex tw:items-center tw:gap-2 tw:text-xs"><button type="button" disabled={selectedWeekIndex <= 0} aria-label={isLeague ? "Semana anterior" : "Rodada anterior"} onClick={() => setSelectedWeekBlock(leagueResultsByWeek[selectedWeekIndex - 1]?.block ?? selectedWeek.block)} className="tw:grid tw:size-9 tw:cursor-pointer tw:place-items-center tw:rounded-md tw:border-0 tw:bg-transparent tw:text-[#174983] tw:disabled:opacity-40 tw:dark:text-[#a5caff]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="tw:size-4" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><span aria-label={`${selectedRoundLabel} de ${leagueResultsByWeek.length}`} title={`${selectedWeek.period} · ${selectedRoundLabel} de ${leagueResultsByWeek.length}`}>{selectedRoundLabel}</span><button type="button" disabled={selectedWeekIndex >= leagueResultsByWeek.length - 1} aria-label={isLeague ? "Próxima semana" : "Próxima rodada"} onClick={() => setSelectedWeekBlock(leagueResultsByWeek[selectedWeekIndex + 1]?.block ?? selectedWeek.block)} className="tw:grid tw:size-9 tw:cursor-pointer tw:place-items-center tw:rounded-md tw:border-0 tw:bg-transparent tw:text-[#174983] tw:disabled:opacity-40 tw:dark:text-[#a5caff]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="tw:size-4" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button></nav> : null}</header> : <>            <header>
              <div>
                {!hideCategoryPicker ? <span>{isLeague ? "CALENDÁRIO DA LIGA" : "JOGOS DO TORNEIO"}</span> : null}
                <h3>Jogos e resultados</h3>
              </div>
              {!hideCategoryPicker ? <small>{isLeague ? "Organizado por semana" : "Organizado por rodada"}</small> : null}
            </header>
</>}
            {leagueResultsByWeek.length ? (
              <div className={cx(hideCategoryPicker ? "tw:grid tw:min-w-0 tw:gap-3" : viewStyles.portal_league_week_list, "tw:viewport-700:min-w-0! tw:viewport-700:grid-cols-[minmax(0,1fr)]!")}>
                <div className={hideCategoryPicker ? "tw:hidden" : cx(viewStyles.portal_league_week_tabs, "tw:viewport-700:hidden!")} role="tablist" aria-label={isLeague ? "Semana da Liga" : "Rodada do torneio"}>
                  {leagueResultsByWeek.map((week, index) => (
                    <button
                      aria-selected={selectedWeek?.block === week.block}
                      className={cx(selectedWeek?.block === week.block ? "active" : "")}
                      key={week.block}
                      onClick={() => setSelectedWeekBlock(week.block)}
                      role="tab"
                      type="button"
                    >
                      {isLeague ? `Sem. ${week.block || "—"}` : `Rodada ${index + 1}`}
                    </button>
                  ))}
                </div>
                {!hideCategoryPicker && selectedWeek ? <nav className={`${hideCategoryPicker ? "tw:flex " : "tw:hidden tw:viewport-700:flex "}tw:items-center tw:justify-between tw:gap-3 tw:py-2 tw:viewport-700:[&_strong]:text-[#133047]! tw:viewport-700:dark:[&_strong]:text-[#eaf3ff]!`} aria-label={isLeague ? "Selecionar semana da Liga" : "Selecionar rodada do torneio"}><button type="button" onClick={() => setSelectedWeekBlock(leagueResultsByWeek[selectedWeekIndex - 1]?.block ?? selectedWeek.block)} disabled={selectedWeekIndex <= 0} aria-label={isLeague ? "Semana anterior" : "Rodada anterior"} className="tw:grid tw:size-9 tw:shrink-0 tw:place-items-center tw:rounded-full tw:border tw:border-[#d8e5e9] tw:bg-white tw:text-[#133047] tw:disabled:opacity-35 tw:dark:border-[#3e5e8b] tw:dark:bg-[#10294c] tw:dark:text-[#eaf3ff]">‹</button><span className="tw:min-w-0 tw:text-center"><strong className="tw:block tw:text-sm tw:font-semibold tw:text-[#133047] tw:dark:text-[#eaf3ff]">{selectedRoundLabel} de {leagueResultsByWeek.length}</strong><small className="tw:block tw:text-[.75rem] tw:text-[#4d6675]! tw:dark:text-[#a4b3c8]!">{selectedWeek.period}</small></span><button type="button" onClick={() => setSelectedWeekBlock(leagueResultsByWeek[selectedWeekIndex + 1]?.block ?? selectedWeek.block)} disabled={selectedWeekIndex >= leagueResultsByWeek.length - 1} aria-label={isLeague ? "Próxima semana" : "Próxima rodada"} className="tw:grid tw:size-9 tw:shrink-0 tw:place-items-center tw:rounded-full tw:border tw:border-[#d8e5e9] tw:bg-white tw:text-[#133047] tw:disabled:opacity-35 tw:dark:border-[#3e5e8b] tw:dark:bg-[#10294c] tw:dark:text-[#eaf3ff]">›</button></nav> : null}
                {selectedWeek ? (
                  <section className={cx(hideCategoryPicker ? "tw:grid tw:min-w-0 tw:gap-2 tw:[&>header]:hidden" : viewStyles.portal_league_week, "tw:viewport-700:border-0! tw:viewport-700:bg-transparent! tw:viewport-700:[&_>_header]:hidden! tw:viewport-700:[&_>_div]:gap-2!")} key={selectedWeek.block}>
                    <header>
                      <div>
                        <strong>{selectedRoundLabel}</strong>
                        <span>{isLeague ? "Período: " : ""}{selectedWeek.period}</span>
                      </div>
                      <small>
                        {selectedWeek.results.length} jogo
                        {selectedWeek.results.length === 1 ? "" : "s"}
                      </small>
                    </header>
                    <div>
                      <>{selectedWeek.results.map((result) => {
                        const completedTrioGames = result.trioGames.filter(game => game.homeScore != null && game.awayScore != null);
                        const trioInProgress = isTrio && completedTrioGames.length > 0 && !result.finished;
                        const homeScore = trioInProgress ? completedTrioGames.filter(game => game.homeScore! > game.awayScore!).length : result.homeScore ?? 0;
                        const awayScore = trioInProgress ? completedTrioGames.filter(game => game.awayScore! > game.homeScore!).length : result.awayScore ?? 0;
                        return (
                        <article id={`jogo-${result.id}`} key={result.id} className={hideCategoryPicker ? "tw:grid tw:min-w-0 tw:gap-3 tw:border-b tw:border-[var(--portal-line)] tw:py-4 tw:scroll-mt-24 tw:[&.is-notification-highlight]:[animation:portal-league-match-highlight_1.3s_ease-in-out_2] tw:motion-reduce:[&.is-notification-highlight]:animate-none tw:[&.is-notification-highlight]:bg-[#e6f0ff] tw:dark:[&.is-notification-highlight]:bg-[#203b5e]" : "tw:viewport-700:block! tw:viewport-700:rounded-2xl! tw:viewport-700:border! tw:viewport-700:border-[#d8e5e9]! tw:viewport-700:bg-white! tw:viewport-700:p-3! tw:viewport-700:dark:border-[#2a4161]! tw:viewport-700:dark:bg-[#0b1a30]! tw:viewport-700:[&_strong]:text-[#133047]! tw:viewport-700:dark:[&_strong]:text-[#eaf3ff]!"}>
                          {hideCategoryPicker ? <><div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:text-xs tw:text-[var(--portal-muted)]"><span className={result.finished ? "tw:text-[#087443] tw:dark:text-[#79d7a8]" : result.scheduledAtLabel ? "tw:text-[#174983] tw:dark:text-[#a5caff]" : ""}>{result.finished ? "Finalizado" : trioInProgress ? "Em andamento" : result.scheduledAtLabel ? "Agendado" : "A agendar"}</span><span>{result.scheduledAtLabel || "Horário a definir"}</span></div><div className="tw:grid tw:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] tw:items-center tw:gap-3 tw:text-sm"><span className="tw:min-w-0 tw:break-words">{result.homePairName}</span><span className="tw:text-base tw:text-[#174983] tw:tabular-nums tw:dark:text-[#a5caff]">{result.finished || trioInProgress ? `${homeScore} : ${awayScore}` : "VS"}</span><span className="tw:min-w-0 tw:break-words tw:text-right">{result.awayPairName}</span></div>{result.finished && result.setScores.length ? <small className="tw:text-xs tw:text-[var(--portal-muted)]">{result.setScores.map(([home, away]) => `${home}–${away}`).join(" · ")}</small> : null}</> : <>
                          <div className="tw:hidden tw:viewport-700:block"><div className="tw:mb-3 tw:flex tw:items-center tw:justify-between tw:gap-2 tw:text-[.67rem] tw:font-medium tw:text-[#606874] tw:dark:text-[#a4b3c8]"><span>{result.scheduledAtLabel || "Horário a definir"}</span><span>{result.finished ? "Encerrado" : result.scheduledAtLabel ? "Agendado" : "Aguardando"}</span></div><div className="tw:grid tw:grid-cols-[minmax(0,1fr)_auto] tw:items-center tw:gap-x-3 tw:gap-y-2"><div className="tw:min-w-0"><span className="tw:block tw:text-[.64rem] tw:font-semibold tw:uppercase tw:text-[#08387b] tw:dark:text-[#5b92de]">Mandante</span><strong className="tw:mt-1 tw:block tw:text-sm tw:leading-snug tw:font-semibold tw:text-[#133047] tw:dark:text-[#eaf3ff]">{result.homePairName}</strong></div><b className="tw:text-base tw:text-[#08387b] tw:dark:text-[#5b92de]">{result.finished ? result.homeScore ?? 0 : ""}</b><div className="tw:min-w-0"><span className="tw:block tw:text-[.64rem] tw:font-semibold tw:uppercase tw:text-[#606874] tw:dark:text-[#a4b3c8]">Visitante</span><strong className="tw:mt-1 tw:block tw:text-sm tw:leading-snug tw:font-semibold tw:text-[#133047] tw:dark:text-[#eaf3ff]">{result.awayPairName}</strong></div><b className="tw:text-base tw:text-[#606874] tw:dark:text-[#a4b3c8]">{result.finished ? result.awayScore ?? 0 : ""}</b></div>{result.finished && result.setScores.length ? <div className="tw:mt-3 tw:flex tw:justify-between tw:border-t tw:border-[#d8e5e9] tw:pt-2 tw:text-[.7rem] tw:dark:border-[#2a4161]"><span className="tw:text-[#606874] tw:dark:text-[#a4b3c8]">Games</span><strong className="tw:text-[#133047] tw:dark:text-[#eaf3ff]">{result.setScores.map(([home, away]) => `${home}–${away}`).join(" · ")}</strong></div> : null}</div>
                          <strong className={cx(viewStyles.portal_league_match_sides, "tw:viewport-700:hidden!")}>
                            <span className="portal-league-match-home">
                              <small
                                className={cx(`portal-league-match-home-status ${result.finished ? "is-finished" : result.scheduledAtLabel ? "is-scheduled" : "is-waiting"}`)}
                              >
                                {result.finished
                                  ? "Encerrado"
                                  : result.scheduledAtLabel
                                    ? "Agendado"
                                    : "Aguardando"}
                              </small>
                              <i>Mandante</i>
                              <span className="portal-league-match-pair-name">
                                {result.homePairName}
                              </span>
                              {result.scheduledAtLabel ? (
                                <small className="portal-league-match-home-schedule">
                                  {result.scheduledAtLabel}
                                </small>
                              ) : null}
                            </span>
                            <b className={viewStyles.portal_league_match_score}>
                              {result.finished || trioInProgress
                                ? `${homeScore} × ${awayScore}`
                                : "×"}
                              {result.finished && result.setScores.length ? (
                                <small>
                                  {result.setScores
                                    .map(([home, away]) => `${home}–${away}`)
                                    .join(" · ")}
                                </small>
                              ) : null}
                            </b>
                            <span className="portal-league-match-away">
                              <i>Visitante</i>
                              <span className="portal-league-match-pair-name">
                                {result.awayPairName}
                              </span>
                            </span>
                          </strong>
                          </>}
                          {isLeague && !result.finished && result.canSchedule ? <Link href={`${arenaBookingPath(arenaSlug)}?match=${encodeURIComponent(result.id)}`} className="tw:mt-3 tw:inline-flex tw:items-center tw:gap-1 tw:rounded-md tw:border tw:border-blue-300 tw:px-3 tw:py-1.5 tw:text-xs tw:font-medium tw:text-blue-700 tw:dark:text-blue-200">Agendar Confronto</Link> : null}
                          {result.canRecordResult ? <details className="tw:min-w-0 tw:rounded-md tw:border tw:border-[var(--portal-line)] tw:px-3 tw:py-2"><summary className="tw:cursor-pointer tw:break-words tw:text-xs tw:font-medium tw:text-[#174983] tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983] tw:dark:text-[#a5caff] tw:dark:focus-visible:outline-[#a5caff]">Registrar resultado</summary>{isLeague ? <PublicLeagueResultForm arenaSlug={arenaSlug} matchId={result.id} homeName={result.homePairName} awayName={result.awayPairName} onSaved={message => { if (confirm) confirm({ title: "Resultado salvo!", message }); else setResultNotice(message); }}/> : <PublicEventResultForm key={`${result.id}:${result.trioGames.filter(game => game.homeScore != null && game.awayScore != null).length}`} arenaSlug={arenaSlug} matchId={result.id} homeName={result.homePairName} awayName={result.awayPairName} isTrio={isTrio} homePlayers={result.homePlayers} awayPlayers={result.awayPlayers} trioGames={result.trioGames} onSaved={message => { if (confirm) confirm({ title: "Resultado salvo!", message }); else setResultNotice(message); }}/>}</details> : null}
                          {result.reservationLabel ? <small className="tw:mt-3 tw:block tw:text-xs tw:text-[#354f70] tw:dark:text-[#c2d5ee]">{result.reservationStatus === "PENDING_PAYMENT" ? "Aguardando pagamento" : result.reservationStatus === "PENDING_CONFIRMATION" ? "Aguardando confirmação" : "Reserva confirmada"} · {result.reservationLabel}</small> : null}
                        </article>
                      );})}</>
                    </div>
                  </section>
                ) : null}
              </div>
            ) : (
              <p className={mutedText}>{portal.leagueCategories.length ? "Ainda não há jogos para esta categoria." : "Nenhuma categoria disponível."}</p>
            )}
          </section>
          {resultNotice ? <p role="status" className="tw:m-0 tw:rounded-md tw:border tw:border-[#99cfb3] tw:bg-[#edf9f2] tw:px-3 tw:py-2 tw:text-sm tw:text-[#14532d]">{resultNotice}</p> : null}
          {ownPairs.length ? (
            <section className={hideCategoryPicker ? "tw:grid tw:min-w-0 tw:gap-3" : viewStyles.public_portal_pairs}>
              <>{ownPairs.map((pair) => (
                <article className={viewStyles.public_portal_pair} key={pair.id}>
                  <header>
                    <strong>{pair.name}</strong>
                  </header>
                  <details className={viewStyles.public_medical_request}>
                    <summary>Solicitar substituição médica</summary>
                    {pair.medicalRequestPending ? (
                      <p className={mutedText}>
                        Solicitação já enviada para a arena.
                      </p>
                    ) : (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          submit(
                            event.currentTarget,
                            requestLeagueMedicalSubstitutionAction,
                            "Solicitação enviada para a arena.",
                          );
                        }}
                      >
                        <input
                          type="hidden"
                          name="arenaSlug"
                          value={arenaSlug}
                        />
                        <input type="hidden" name="pairId" value={pair.id} />
                        <label>
                          Atleta afastado
                          <SmartEntitySelect label="Atleta afastado" name="previousPlayerId">
                            {pair.players.map((player) => (
                              <option value={player.id} key={player.id}>
                                {player.name}
                              </option>
                            ))}
                          </SmartEntitySelect>
                        </label>
                        <label>
                          Substituto
                          <SmartEntitySelect label="Substituto" name="replacementPlayerId">
                            {portal.replacementPlayers
                              .filter(
                                (player) =>
                                  !pair.players.some(
                                    (member) => member.id === player.id,
                                  ),
                              )
                              .map((player) => (
                                <option value={player.id} key={player.id}>
                                  {player.name}
                                </option>
                              ))}
                          </SmartEntitySelect>
                        </label>
                        <label>
                          Motivo médico
                          <textarea name="reason" minLength={10} required />
                        </label>
                        <button
                          type="submit"
                          className={viewStyles.button}
                          disabled={pending}
                        >
                          Enviar solicitação
                        </button>
                      </form>
                    )}
                  </details>
                </article>
              ))}</>
            </section>
          ) : null}

        </>
      )}
      {message ? (
        <p className={viewStyles.public_booking_message} role="status">
          {message}
        </p>
      ) : null}
    </section>
  );
}
