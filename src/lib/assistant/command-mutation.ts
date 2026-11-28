import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { revalidatePath } from "next/cache";
import { remoteAssistantCommand } from "@/lib/backend/assistant-client";
import type { AssistantReply } from "@/lib/backend/contracts/assistant";
export async function runAssistantCommand(input: string): Promise<AssistantReply> {
    const origin = requiredBackendOrigin();
    const result = await remoteAssistantCommand(origin, input);
    if (result.refreshFinance) {
        revalidatePath("/assistente");
        revalidatePath("/financeiro/contas-a-receber");
        revalidatePath("/painel");
    }
    return { ok: result.ok, message: result.message, createdAt: result.createdAt };
}
