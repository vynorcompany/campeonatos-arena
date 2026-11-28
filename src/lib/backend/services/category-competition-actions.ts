import "server-only";

import { isCategoryGender } from "@/lib/tournament-category/options";
import { CategoryCompetitionConfigurationError } from "@/lib/tournament-category/configuration-error";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { withArenaTransaction } from "@/lib/rls";
import { closeLeagueCycleManually, reopenEmptyLeagueCycle } from "@/lib/league/lifecycle";
import { leagueReferenceMonth } from "@/lib/league/reference-month";
import { parseReaisToCents } from "@/lib/tournaments/inputs";
import {
  leagueMatchResultErrorState,
  type LeagueMatchResultActionState,
} from "@/lib/actions/league-match-result-state";
import { parseLeagueMatchResultInput } from "@/lib/actions/league-match-result-input";
import {
  addManualPair,
  createCategoryCompetition,
  finishCategoryCompetition,
  generateCategoryDraw,
  moveCategoryPair,
  replaceCategoryPairPlayer,
  publishCategoryDraw,
  reopenCategoryLeagueForEditing,
  recordCategoryMatchResult,
  recordCategoryLeagueMatchResult,
  resetCategoryLeagueMatchResult,
  removeCategoryPair,
  updateCategoryMatchStatus,
  updateCategoryMatchSchedule,
  updateCategoryPublicVisibility,
} from "@/lib/services/category-competition";
import {
  addManualPairSchema,
  createCategoryCompetitionSchema,
  finishCategoryCompetitionSchema,
  generateCategoryDrawSchema,
  moveCategoryPairSchema,
  replaceCategoryPairPlayerSchema,
  publishCategoryDrawSchema,
  recordCategoryMatchResultSchema,
  resetCategoryLeagueMatchResultSchema,
  removeCategoryPairSchema,
  updateCategoryMatchScheduleSchema,
  updateCategoryMatchStatusSchema,
  updateCategoryPublicVisibilitySchema,
} from "@/lib/validators/category-competition";

function invalidInputMessage(error: { issues: Array<{ message: string }> }) {
  return error.issues[0]?.message ?? "Dados inválidos.";
}

function refreshCategoryCompetitionRoutes() {
  revalidatePath("/torneios");
  revalidatePath("/tournaments");
  revalidatePath("/torneios/rankings");
  revalidatePath("/jogos");
  revalidatePath("/matches");
  revalidatePath("/classificacao/[arenaSlug]", "page");
}

export const defaultCategoryCompetitionEffects={refreshCategoryCompetitionRoutes,revalidatePath};

export async function createCategoryCompetitionAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = createCategoryCompetitionSchema.safeParse({
    categoryId: formData.get("categoryId"),
    class: formData.get("class"),
    gender: formData.get("gender"),
    format: formData.get("format"),
    leagueTier: formData.get("leagueTier") || undefined,
    rankingId: formData.get("rankingId"),
    isPublic: formData.get("isPublic"),
  });
  if (!parsed.success) {
    return { error: invalidInputMessage(parsed.error) };
  }

  try {
    const result = await createCategoryCompetition(auth.arenaId, parsed.data);
    effects.refreshCategoryCompetitionRoutes();
    return result;
  } catch (error) {
    if (error instanceof CategoryCompetitionConfigurationError) {
      return { error: error.message };
    }
    throw error;
  }
}

export async function addManualPairAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = addManualPairSchema.safeParse({
    competitionId: formData.get("competitionId"),
    firstPlayerId: formData.get("firstPlayerId"),
    secondPlayerId: formData.get("secondPlayerId"),
    thirdPlayerId: formData.get("thirdPlayerId"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await addManualPair(
    auth.arenaId,
    parsed.data.competitionId,
    parsed.data.firstPlayerId,
    parsed.data.secondPlayerId,
    parsed.data.thirdPlayerId,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function removeCategoryPairAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = removeCategoryPairSchema.safeParse({
    pairId: formData.get("pairId"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await removeCategoryPair(auth.arenaId, parsed.data.pairId);
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function generateCategoryDrawAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = generateCategoryDrawSchema.safeParse({
    competitionId: formData.get("competitionId"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await generateCategoryDraw(
    auth.arenaId,
    parsed.data.competitionId,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function moveCategoryPairAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = moveCategoryPairSchema.safeParse({
    pairId: formData.get("pairId"),
    targetGroupId: formData.get("targetGroupId"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await moveCategoryPair(
    auth.arenaId,
    parsed.data.pairId,
    parsed.data.targetGroupId,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function updateTournamentCategorySettingsAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const categoryId = String(formData.get("categoryId") ?? "");
  const maxRegistrations = Number(formData.get("maxRegistrations") ?? "");
  if (!categoryId || !Number.isInteger(maxRegistrations) || maxRegistrations < 0) {
    throw new Error("Informe um limite de vagas válido.");
  }

  const [priceFirstCents, priceSecondCents, priceThirdCents] = [
    formData.get("priceFirst"),
    formData.get("priceSecond"),
    formData.get("priceThird"),
  ].map(parseReaisToCents);
  const category = await prisma.tournamentCategory.findFirst({
    where: { id: categoryId, archivedAt: null, tournament: { arenaId: auth.arenaId } },
    select: { id: true, tournamentId: true, registrationType: true },
  });
  if (!category) throw new Error("Categoria não encontrada.");
  const registrationType = String(formData.get("registrationType") || category.registrationType);
  if (!["PAIR", "INDIVIDUAL"].includes(registrationType)) throw new Error("Tipo de inscrição inválido.");
  if (registrationType !== category.registrationType && (
    await prisma.publicTournamentRegistration.count({ where: { categoryId: category.id } }) ||
    await prisma.categoryCompetition.count({ where: { categoryId: category.id } }) ||
    await prisma.categoryBracket.count({ where: { categoryId: category.id } })
  )) throw new Error("Esta categoria já possui inscrições ou competição. Crie outra categoria para alterar o tipo de inscrição.");

  const allowedStandardKeys = formData
    .getAll("allowedStandardKey")
    .map((value) => String(value).trim())
    .filter(Boolean);
  const linkedCategories = await prisma.tournamentCategory.findMany({
    where: {
      tournamentId: category.tournamentId,
      id: { not: category.id },
      standardKey: { in: allowedStandardKeys },
    },
    select: { id: true },
  });

  await prisma.tournamentCategory.update({
    where: { id: category.id },
    data: {
      registrationType,
      maxRegistrations,
      priceFirstCents,
      priceSecondCents,
      priceThirdCents,
      active: formData.get("active") === "on",
      allowedRegistrationCategoryIds: linkedCategories.map((item) => item.id),
    },
  });
  effects.refreshCategoryCompetitionRoutes();
  effects.revalidatePath(`/torneios/${category.tournamentId}/categorias/${category.id}`);
}

export async function replaceCategoryPairPlayerAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = replaceCategoryPairPlayerSchema.safeParse({
    pairId: formData.get("pairId"),
    previousPlayerId: formData.get("previousPlayerId"),
    replacementPlayerId: formData.get("replacementPlayerId"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await replaceCategoryPairPlayer(auth.arenaId, parsed.data);
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function publishCategoryDrawAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:publish");
  const parsed = publishCategoryDrawSchema.safeParse({
    competitionId: formData.get("competitionId"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await publishCategoryDraw(
    auth.arenaId,
    parsed.data.competitionId,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function recordCategoryMatchResultAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:results");
  const parsed = recordCategoryMatchResultSchema.safeParse({
    matchId: formData.get("matchId"),
    homeScore: formData.get("homeScore"),
    awayScore: formData.get("awayScore"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await recordCategoryMatchResult(
    auth.arenaId,
    parsed.data.matchId,
    parsed.data.homeScore,
    parsed.data.awayScore,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function recordCategoryLeagueMatchResultAction(
  _: LeagueMatchResultActionState,
  formData: FormData,
  effects = defaultCategoryCompetitionEffects,
): Promise<LeagueMatchResultActionState> {
  const auth = await requirePermission("tournaments:results");
  const input = parseLeagueMatchResultInput(formData);
  if ("success" in input) {
    return input;
  }

  try {
    await recordCategoryLeagueMatchResult(auth.arenaId, input);
  } catch (error) {
    return leagueMatchResultErrorState(error);
  }

  effects.refreshCategoryCompetitionRoutes();
  return { error: null, success: true };
}

export async function resetCategoryLeagueMatchResultAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:results");
  const parsed = resetCategoryLeagueMatchResultSchema.safeParse({
    matchId: formData.get("matchId"),
  });
  if (!parsed.success) throw new Error(invalidInputMessage(parsed.error));

  const result = await resetCategoryLeagueMatchResult(auth.arenaId, parsed.data.matchId);
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function reopenCategoryLeagueForEditingAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = publishCategoryDrawSchema.safeParse({ competitionId: formData.get("competitionId") });
  if (!parsed.success) throw new Error(invalidInputMessage(parsed.error));
  const result = await reopenCategoryLeagueForEditing(auth.arenaId, parsed.data.competitionId);
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function updateCategoryMatchStatusAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:results");
  const parsed = updateCategoryMatchStatusSchema.safeParse({
    matchId: formData.get("matchId"),
    status: formData.get("status"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await updateCategoryMatchStatus(
    auth.arenaId,
    parsed.data.matchId,
    parsed.data.status,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function updateCategoryMatchScheduleAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = updateCategoryMatchScheduleSchema.safeParse({
    matchId: formData.get("matchId"),
    scheduledDate: formData.get("scheduledDate"),
    scheduledTime: formData.get("scheduledTime"),
    courtName: formData.get("courtName"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await updateCategoryMatchSchedule(
    auth.arenaId,
    parsed.data.matchId,
    parsed.data.scheduledDate,
    parsed.data.scheduledTime,
    parsed.data.courtName || null,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function finishCategoryCompetitionAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const parsed = finishCategoryCompetitionSchema.safeParse({
    competitionId: formData.get("competitionId"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await finishCategoryCompetition(
    auth.arenaId,
    parsed.data.competitionId,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function updateCategoryPublicVisibilityAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:publish");
  const parsed = updateCategoryPublicVisibilitySchema.safeParse({
    competitionId: formData.get("competitionId"),
    isPublic: formData.get("isPublic"),
  });
  if (!parsed.success) {
    throw new Error(invalidInputMessage(parsed.error));
  }

  const result = await updateCategoryPublicVisibility(
    auth.arenaId,
    parsed.data.competitionId,
    parsed.data.isPublic,
  );
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function updateLeaguePrizeAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const competitionId = String(formData.get("competitionId") ?? "").trim();
  const prizeDescription = String(formData.get("prizeDescription") ?? "").trim().slice(0, 1600);
  if (!competitionId) throw new Error("Liga inválida.");
  const competition = await prisma.categoryCompetition.findFirst({ where: { id: competitionId, format: "LEAGUE", category: { tournament: { arenaId: auth.arenaId } } }, select: { id: true } });
  if (!competition) throw new Error("Liga não encontrada.");
  const openCycle = await prisma.leagueCycle.findFirst({
    where: { competitionId, status: "OPEN" },
    orderBy: { referenceMonth: "desc" },
    select: { id: true },
  });
  if (openCycle) {
    await prisma.leagueCycle.update({ where: { id: openCycle.id }, data: { prizeDescription } });
  } else {
    const referenceMonth = leagueReferenceMonth(new Date());
    await prisma.leagueCycle.create({ data: { competitionId, referenceMonth, prizeDescription } });
  }
  effects.refreshCategoryCompetitionRoutes();
}

export async function updateLeagueCategoryAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const className = String(formData.get("class") ?? "").trim();
  const gender = String(formData.get("gender") ?? "").trim().toUpperCase();
  const leagueTier = String(formData.get("leagueTier") ?? "").trim().toUpperCase();
  let registrationFeeCents: number;
  try {
    registrationFeeCents = parseReaisToCents(formData.get("registrationFee"));
  } catch {
    throw new Error("Informe um valor de inscrição válido.");
  }
  if (!categoryId || !name || !className || !isCategoryGender(gender) || !["A", "B"].includes(leagueTier)) {
    throw new Error("Preencha nome, classe, gênero e nível da Liga.");
  }
  await withArenaTransaction(auth.arenaId, async (tx) => {
    const category = await tx.tournamentCategory.findFirst({ where: { id: categoryId, tournament: { arenaId: auth.arenaId }, competition: { format: "LEAGUE" } }, select: { id: true, competition: { select: { id: true, pairs: { where: { active: true }, select: { players: { select: { playerId: true } } } } } } } });
    if (!category?.competition) throw new Error("Categoria de Liga não encontrada.");
    const competition = category.competition;
    await tx.tournamentCategory.update({ where: { id: category.id }, data: { name, class: className, gender } });
    await tx.categoryCompetition.update({ where: { id: competition.id }, data: { leagueTier, registrationFeeCents } });
    const playerIds = Array.from(new Set(competition.pairs.flatMap((pair) => pair.players.map((player) => player.playerId))));
    if (playerIds.length) {
      const current = await tx.leagueAthleteTier.findMany({ where: { arenaId: auth.arenaId, playerId: { in: playerIds }, modality: "PADEL", active: true }, select: { playerId: true, tier: true } });
      const unchanged = new Set(current.filter((item) => item.tier === leagueTier).map((item) => item.playerId));
      const changedIds = playerIds.filter((playerId) => !unchanged.has(playerId));
      if (changedIds.length) {
        await tx.leagueAthleteTier.updateMany({ where: { arenaId: auth.arenaId, playerId: { in: changedIds }, modality: "PADEL", active: true }, data: { active: false } });
        await tx.leagueAthleteTier.createMany({ data: changedIds.map((playerId) => ({ arenaId: auth.arenaId, playerId, modality: "PADEL", tier: leagueTier })) });
      }
    }
  });
  effects.refreshCategoryCompetitionRoutes();
}

export async function runLeagueLifecycleAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const competitionId = String(formData.get("competitionId") ?? "").trim();
  if (!competitionId) throw new Error("Liga inválida.");
  const result = await closeLeagueCycleManually(competitionId, new Date(), auth.arenaId);
  effects.refreshCategoryCompetitionRoutes();
  return result;
}

export async function reopenLeagueCycleAction(formData: FormData, effects = defaultCategoryCompetitionEffects) {
  const auth = await requirePermission("tournaments:manage");
  const cycleId = String(formData.get("cycleId") ?? "").trim();
  if (!cycleId) throw new Error("Ciclo da Liga inválido.");
  const result = await reopenEmptyLeagueCycle(cycleId, auth.arenaId);
  effects.refreshCategoryCompetitionRoutes();
  return result;
}
