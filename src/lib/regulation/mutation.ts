import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { revalidatePath } from 'next/cache';
import { remoteRegulationMutation } from '@/lib/backend/regulation-client';
import type { RegulationActionState } from '@/lib/backend/contracts/regulation';
export async function runRegulationMutation(operation: 'create' | 'accept', form: FormData): Promise<RegulationActionState> { const origin = requiredBackendOrigin(); let result: RegulationActionState; result = await remoteRegulationMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a operação. Confira antes de tentar novamente.', success: null })); if (!result.error && result.success) {
    revalidatePath('/arena/regulamento');
    revalidatePath('/arena');
    if (result.publicSlug)
        revalidatePath(`/regulamento/${result.publicSlug}`);
} return operation === 'accept' ? { error: result.error, success: result.success } : result; }
