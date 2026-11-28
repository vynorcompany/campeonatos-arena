import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { revalidatePath } from 'next/cache';
import { refreshAcademyRoutes } from '@/lib/academy/revalidation';
import { remoteTeacherBilling } from '@/lib/backend/teacher-billing-client';
import type { TeacherBillingOperation } from '@/lib/backend/contracts/teacher-plan-billing';
export async function runTeacherBilling(operation: TeacherBillingOperation, form: FormData) {
    const origin = requiredBackendOrigin();
    const result = await remoteTeacherBilling(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a operação. Confira o plano e as cobranças antes de tentar novamente.' }));
    if (!('error' in result) && operation !== 'preview') {
        refreshAcademyRoutes();
        if (operation === 'transfer' || operation === 'schedule')
            revalidatePath(`/professores/${String(form.get('teacherId') ?? '')}`);
        if (operation === 'transfer') {
            revalidatePath('/financeiro');
            revalidatePath('/home');
        }
    }
    return result;
}
