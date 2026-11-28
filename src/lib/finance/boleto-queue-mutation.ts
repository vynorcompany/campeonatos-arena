import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { revalidatePath } from 'next/cache';
import { remoteBoletoQueueMutation } from '@/lib/backend/boleto-queue-client';
import { boletoQueueOutcomeSchema, type BoletoQueueOperation, type BoletoQueueOutcome } from '@/lib/backend/contracts/boleto-queue';
export async function runBoletoQueueMutation(operation: BoletoQueueOperation, form = new FormData()): Promise<BoletoQueueOutcome> {
    const origin = requiredBackendOrigin();
    let result: BoletoQueueOutcome;
    result = await remoteBoletoQueueMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a operação. Confira a fila antes de tentar novamente.' }));
    if (result.success || result.retired || (operation === 'cancel-batch' && result.failedIds)) {
        revalidatePath('/financeiro/fila-de-boletos');
        revalidatePath('/financeiro/contas-a-receber');
    }
    return result;
}
