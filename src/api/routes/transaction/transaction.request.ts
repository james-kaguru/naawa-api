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
