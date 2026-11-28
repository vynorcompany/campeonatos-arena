import { viewStyles } from "./page.utilities";
import { RankingList } from "@/components/tournaments/ranking-list";
import { requireModuleView } from "@/lib/auth/guards";
import { getRankingDirectory } from "@/lib/tournaments/ranking-directory";

export default async function TournamentRankingsPage() {
  await requireModuleView("tournaments");
  const rankings = await getRankingDirectory();

  return (
    <div className={viewStyles.stack_md}>
      <h1 className="tw:sr-only">Rankings</h1>

      <RankingList rankings={rankings} />
    </div>
  );
}
