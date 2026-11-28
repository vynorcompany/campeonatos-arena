import { z } from "zod";

export const portalReservationsQuerySchema = z.object({ arenaSlug: z.string().trim().min(1).max(160) }).strict();
export const portalReservationSchema = z.object({
  id: z.string(), title: z.string(), courtName: z.string(), when: z.string(),
  status: z.string(), canShareGame: z.boolean(), canCancel: z.boolean(),
}).strict();
export const portalReservationsSchema = z.array(portalReservationSchema);
export type PortalReservation = z.infer<typeof portalReservationSchema>;
