import { z } from "zod";

export const childrenCentreTransactionParamsSchema = z.object({
  childrenCentreId: z.uuid(),
});

export type ChildrenCentreTransactionParamsSchema = z.infer<
  typeof childrenCentreTransactionParamsSchema
>;

export const transactionParamsSchema = childrenCentreTransactionParamsSchema.extend({
  transactionId: z.uuid(),
});

export type TransactionParamsSchema = z.infer<typeof transactionParamsSchema>;

export const createTransactionSchema = z.object({
  invoiceId: z.uuid(),
  amount: z.number().int().positive(),
  providerReference: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{10}$/, "Provider reference must be 10 uppercase letters or numbers"),
});

export type CreateTransactionSchema = z.infer<typeof createTransactionSchema>;
