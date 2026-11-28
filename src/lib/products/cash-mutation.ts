import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { revalidatePath } from 'next/cache';
import { remoteCashMutation } from '@/lib/backend/cash-mutations-client';
import type { CashMutation } from '@/lib/backend/contracts/cash-register';
export async function runCashMutation(operation: CashMutation, form: FormData) {
    const origin = requiredBackendOrigin();
    const result = await remoteCashMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a operação. Confira o caixa antes de tentar novamente.' }));
    if ('error' in result)
        return result;
    for (const path of ['/pdv/caixa', '/relatorios/caixa', '/painel'])
        revalidatePath(path);
}
