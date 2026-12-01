import Link from "next/link";
import { LoginForm } from "@/components/forms/login-form";
import { ManagementAccessLayout } from "@/components/auth/management-access-layout";
import { redirectIfAuthenticated } from "@/lib/auth/actions";

export default async function LoginPage() {
  await redirectIfAuthenticated();
  return <ManagementAccessLayout title="Entre no VX4">
    <LoginForm />
    <p className="tw:m-0 tw:mt-5 tw:text-center tw:text-xs"><Link href="/cadastro" className="tw:inline-flex tw:min-h-9 tw:items-center tw:rounded-[5px] tw:px-2 tw:text-[#174983] tw:no-underline tw:hover:underline tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983] tw:dark:text-[#a5caff]">Cadastrar arena</Link></p>
  </ManagementAccessLayout>;
}
