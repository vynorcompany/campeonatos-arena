import Link from "next/link";
import { AthletePortalLoginLayout } from "@/components/athlete-portal-login-layout";
import { AthleteEmailPasswordRequestForm } from "@/components/auth/athlete-email-access-forms";
import { getAccessCapabilities } from "@/lib/auth/access-capabilities";
export const dynamic = "force-dynamic";
export const metadata = { title: "Recuperar senha · VX4", referrer: "no-referrer" as const };
export default async function AthleteEmailRecoveryPage() {
  const {emailRecovery} = await getAccessCapabilities();
  return <AthletePortalLoginLayout><section className="tw:grid tw:min-w-0 tw:gap-5"><h1 className="tw:m-0 tw:text-xl tw:font-medium">Recuperar senha por e-mail</h1>{emailRecovery ? <AthleteEmailPasswordRequestForm/> : <p role="status" className="tw:m-0 tw:text-sm">A recuperação por e-mail ainda não está disponível.</p>}<Link href="/portal" className="tw:text-sm tw:text-[#174983]">Voltar ao Portal</Link></section></AthletePortalLoginLayout>;
}
