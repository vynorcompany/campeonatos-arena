import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { revalidatePath } from 'next/cache';
import { remoteFiscalConsult } from '@/lib/backend/fiscal-consult-client';
export async function runFiscalConsult(form: FormData) {
    const origin = requiredBackendOrigin();
    const result = await remoteFiscalConsult(origin, form).catch(() => ({ error: 'Não foi possível confirmar a operação fiscal. Confira a nota antes de tentar novamente.' }));
    if ('error' in result)
        return result;
    revalidatePath('/financeiro/notas-fiscais');
}
