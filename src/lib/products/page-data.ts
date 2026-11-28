import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { productPageDataSchema, type ProductPage } from '@/lib/backend/contracts/product-pages';
import { readBackendContract } from '@/lib/backend/http-client';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
export async function getProductPageData(arenaId: string, page: ProductPage) {
    const origin = requiredBackendOrigin();
    return readBackendContract(origin, `/api/management/products/pages/${page}`, productPageDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 });
}
