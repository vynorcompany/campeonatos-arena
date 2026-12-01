import Link from "next/link";
import { ManagementAccessLayout } from "@/components/auth/management-access-layout";
import { CompletePasswordResetForm } from "@/components/auth/account-access-forms";
import { getAccountTokenInfo } from "@/lib/auth/account-token-info";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const { valid } = await getAccountTokenInfo("RESET", token);
  return <ManagementAccessLayout title="Nova senha">
    {valid ? <CompletePasswordResetForm token={token} /> : <p role="alert" className="tw:text-sm tw:leading-relaxed">Este link expirou ou já foi utilizado. <Link href="/recuperar-senha" className="tw:text-[#174983] tw:underline tw:dark:text-[#a5caff]">Solicitar outro link</Link>.</p>}
    <p className="tw:m-0 tw:mt-5 tw:text-center tw:text-xs"><Link href="/login" className="tw:inline-flex tw:min-h-9 tw:items-center tw:text-[#174983] tw:hover:underline tw:dark:text-[#a5caff]">Voltar ao login</Link></p>
  </ManagementAccessLayout>;
}
