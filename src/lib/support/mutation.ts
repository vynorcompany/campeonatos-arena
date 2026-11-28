import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { revalidatePath } from "next/cache";
import { remoteSupportMutation } from "@/lib/backend/support-client";
import type { SupportOperation } from "@/lib/backend/contracts/support";
export async function runSupportMutation(operation: SupportOperation, form: FormData) {
    const origin = requiredBackendOrigin();
    await remoteSupportMutation(origin, operation, form);
    revalidatePath("/suporte");
    revalidatePath("/agencia");
}
