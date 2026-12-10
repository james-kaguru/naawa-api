import { paginationQuerySchema } from "@/api/schemas";
import { paymentMethod, transactionStatus, transactionType } from "@/db/schema";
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

const transactionFilters = paginationQuerySchema.extend({
  invoiceId: z.uuid().optional(),
  type: z.enum(transactionType.enumValues).optional(),
  status: z.enum(transactionStatus.enumValues).optional(),
  method: z.enum(paymentMethod.enumValues).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

const validDateRange = <T extends z.infer<typeof transactionFilters>>(schema: z.ZodType<T>) =>
  schema.refine((data) => !data.from || !data.to || data.to >= data.from, {
    message: "to cannot be before from",
    path: ["to"],
  });

export const findTransactionsSchema = validDateRange(
  transactionFilters.extend({
    parentId: z.uuid().optional(),
    isReconcilable: z.stringbool().optional(),
  }),
);

export type FindTransactionsSchema = z.infer<typeof findTransactionsSchema>;

export const findMyTransactionsSchema = validDateRange(transactionFilters);

export type FindMyTransactionsSchema = z.infer<typeof findMyTransactionsSchema>;

export const reconcileTransactionSchema = z.object({
  amount: z.number().int().positive(),
});

export type ReconcileTransactionSchema = z.infer<typeof reconcileTransactionSchema>;

export const failTransactionSchema = z.object({
  failureReason: z.string().trim().min(1),
});

export type FailTransactionSchema = z.infer<typeof failTransactionSchema>;
