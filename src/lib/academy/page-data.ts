import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { academyPageDataSchema, type AcademyPage } from '@/lib/backend/contracts/academy-pages';
import { readBackendContract } from '@/lib/backend/http-client';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
export async function getAcademyPageData(arenaId: string, page: AcademyPage) {
    const origin = requiredBackendOrigin();
    const data = await readBackendContract(origin, `/api/management/academy/pages/${page}`, academyPageDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 });
    return { ...data, lessons: data.lessons.map(lesson => ({ ...lesson, scheduledAt: lesson.scheduledAt ? new Date(lesson.scheduledAt) : null })) };
}
