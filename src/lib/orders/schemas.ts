import { z } from "zod";

export const orderItemDraftSchema = z.object({
  name: z
    .string()
    .min(1)
    .describe("Item name as the customer said it, keeping brand names intact"),
  quantity: z
    .number()
    .positive()
    .nullable()
    .describe("Normalised numeric quantity, or null when not stated or unclear"),
  unit: z
    .string()
    .min(1)
    .nullable()
    .describe("Normalised unit such as kg, g, litre, ml, packet, piece; null when unclear"),
  note: z
    .string()
    .nullable()
    .describe("Optional qualifier or ambiguity about this item"),
});

export const orderDraftSchema = z.object({
  items: z.array(orderItemDraftSchema),
  unclear: z
    .array(z.string())
    .describe("Short clarifying questions for unclear items or quantities"),
});

export type OrderItemDraft = z.infer<typeof orderItemDraftSchema>;
export type OrderDraft = z.infer<typeof orderDraftSchema>;
