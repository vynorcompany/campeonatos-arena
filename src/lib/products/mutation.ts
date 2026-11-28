import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { revalidatePath } from 'next/cache';
import { remoteProductMutation } from '@/lib/backend/product-mutations-client';
import type { ProductMutationOperation } from '@/lib/backend/contracts/product-mutations';
export async function runProductMutation(operation: ProductMutationOperation, form: FormData) {
    const origin = requiredBackendOrigin();
    const result = await remoteProductMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a alteração. Confira os dados antes de tentar novamente.' }));
    if ('error' in result)
        return result;
    if (['save-service', 'manage-service', 'standard-service-price'].includes(operation)) {
        for (const path of operation === 'standard-service-price' ? ['/pdv', '/pdv/servicos', '/agenda', '/comandas'] : ['/pdv/servicos', '/agenda', '/comandas', '/home'])
            revalidatePath(path);
    }
    else if (operation === 'product-fiscal') {
        revalidatePath(`/pdv/${String(form.get('productId') ?? '')}`);
        revalidatePath('/pdv/estoque');
    }
    else {
        for (const path of ['/pdv', '/pdv/caixa', '/relatorios/caixa', '/pdv/estoque', '/pdv/balanco', '/financeiro'])
            revalidatePath(path);
        if (operation === 'stock-aggregates') {
            revalidatePath(`/pdv/${String(form.get('productId') ?? '')}`);
            revalidatePath('/comandas');
            revalidatePath('/home');
        }
    }
    return operation === 'stock-balance' ? result : undefined;
}
