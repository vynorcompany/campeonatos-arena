import Link from "next/link";
import { ManagementAccessLayout } from "@/components/auth/management-access-layout";
import { RequestPasswordResetForm } from "@/components/auth/account-access-forms";
import { getAccessCapabilities } from "@/lib/auth/access-capabilities";

export const dynamic = "force-dynamic";

export default async function RecoverPasswordPage() {
  const { emailRecovery: emailAvailable } = await getAccessCapabilities();
  return <ManagementAccessLayout title="Recuperar senha">
    {emailAvailable ? <RequestPasswordResetForm /> : <p role="status" className="tw:text-sm tw:leading-relaxed">A recuperação por e-mail está temporariamente indisponível. Entre em contato com o suporte.</p>}
    <p className="tw:m-0 tw:mt-5 tw:text-center tw:text-xs"><Link href="/login" className="tw:inline-flex tw:min-h-9 tw:items-center tw:text-[#174983] tw:hover:underline tw:dark:text-[#a5caff]">Voltar ao login</Link></p>
  </ManagementAccessLayout>;
}
