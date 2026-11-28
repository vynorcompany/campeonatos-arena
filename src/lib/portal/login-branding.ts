import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { loginBrandingSchema, type LoginBranding } from "@/lib/backend/contracts/login-branding";
import { readBackendContract } from "@/lib/backend/http-client";
export async function getLoginBranding(host: string | null): Promise<LoginBranding> {
    {
        return readBackendContract(requiredBackendOrigin(), `/api/portal/login-branding?host=${encodeURIComponent(host ?? "")}`, loginBrandingSchema);
    }
}
