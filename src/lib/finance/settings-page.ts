import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { financialSettingsAreaSchema, financialSettingsPageSchema } from '@/lib/backend/contracts/financial-settings';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
import { readBackendContract } from '@/lib/backend/http-client';
export async function getFinancialSettingsPage(arenaId: string, areaValue: string) {
    const area = financialSettingsAreaSchema.parse(areaValue);
    const origin = requiredBackendOrigin();
    const data = await readBackendContract(origin, `/api/management/finance/settings/${area}`, financialSettingsPageSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 });
    return { ...data, coupons: data.coupons.map(coupon => ({ ...coupon, startsAt: coupon.startsAt ? new Date(coupon.startsAt) : null, endsAt: coupon.endsAt ? new Date(coupon.endsAt) : null })) };
}
