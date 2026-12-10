import { and, count, desc, eq, gte, lt, type SQL } from "drizzle-orm";
import { db, type Db, type DbExecutor, type Tx } from "@/db";
import {
  invoice,
  transaction,
  type PaymentMethod,
  type PaymentProvider,
  type TransactionMetadata,
  type TransactionStatus,
  type TransactionType,
} from "@/db/schema";
import { BadRequestError, ConflictError, NotFoundError } from "@/common/errors";
import type { PaginationServiceResponse, Transaction } from "@/common/types";
import type { PaginationQuery } from "@/api/schemas";
import { transactionSelect } from "./columns";

export interface CreateTransaction {
  childrenCentreId: string;
  invoiceId: string;
  type: TransactionType;
  status?: TransactionStatus | undefined;
  method: PaymentMethod;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  providerReference?: string | undefined;
  failureReason?: string | undefined;
  metadata?: TransactionMetadata | undefined;
}

export interface ReconcileTransaction {
  amount: number;
  currency: string;
}

export interface TransactionScope {
  childrenCentreId?: string | undefined;
  parentId?: string | undefined;
}

export type FindTransactions = PaginationQuery &
  TransactionScope & {
    invoiceId?: string | undefined;
    type?: TransactionType | undefined;
    status?: TransactionStatus | undefined;
    method?: PaymentMethod | undefined;
    isReconcilable?: boolean | undefined;
    from?: string | undefined;
    to?: string | undefined;
  };

export interface LockedTransaction {
  id: string;
  invoiceId: string;
  type: TransactionType;
  status: TransactionStatus;
  amount: number;
  currency: string;
  isReconcilable: boolean;
  metadata: TransactionMetadata;
}

export class TransactionService {
  constructor(private db: Db) {}

  private select() {
    return this.db
      .select(transactionSelect)
      .from(transaction)
      .innerJoin(invoice, eq(invoice.id, transaction.invoiceId));
  }

  private filters({
    childrenCentreId,
    parentId,
    invoiceId,
    type,
    status,
    method,
    isReconcilable,
    from,
    to,
  }: Omit<FindTransactions, keyof PaginationQuery>) {
    const filters: SQL[] = [];
    if (childrenCentreId)
      filters.push(eq(transaction.childrenCentreId, childrenCentreId));
    if (parentId) filters.push(eq(invoice.parentId, parentId));
    if (invoiceId) filters.push(eq(transaction.invoiceId, invoiceId));
    if (type) filters.push(eq(transaction.type, type));
    if (status) filters.push(eq(transaction.status, status));
    if (method) filters.push(eq(transaction.method, method));
    if (isReconcilable !== undefined)
      filters.push(eq(transaction.isReconcilable, isReconcilable));
    if (from)
      filters.push(gte(transaction.createdAt, new Date(`${from}T00:00:00`)));
    if (to) {
      const end = new Date(`${to}T00:00:00`);
      end.setDate(end.getDate() + 1);
      filters.push(lt(transaction.createdAt, end));
    }

    return and(...filters);
  }

  private async ensureUniqueReference(
    executor: DbExecutor,
    provider: PaymentProvider,
    providerReference: string,
  ) {
    if (!providerReference) return;

    const [res] = await executor
      .select({ id: transaction.id })
      .from(transaction)
      .where(
        and(
          eq(transaction.provider, provider),
          eq(transaction.providerReference, providerReference),
        ),
      )
      .limit(1);

    if (res)
      throw new ConflictError(
        `A transaction with reference ${providerReference} already exists for provider ${provider}`,
      );
  }

  async create(
    {
      childrenCentreId,
      invoiceId,
      type,
      status = "pending",
      method,
      amount,
      currency,
      provider,
      providerReference = "",
      failureReason = "",
      metadata = {},
    }: CreateTransaction,
    executor: DbExecutor = this.db,
  ): Promise<string> {
    if (amount <= 0)
      throw new BadRequestError("Transaction amount must be greater than 0");

    await this.ensureUniqueReference(executor, provider, providerReference);

    const [res] = await executor
      .insert(transaction)
      .values({
        childrenCentreId,
        invoiceId,
        type,
        status,
        method,
        amount,
        currency,
        provider,
        providerReference,
        failureReason,
        metadata,
        processedAt: status === "pending" ? null : new Date(),
      })
      .returning({ id: transaction.id });

    return res!.id;
  }

  async find({
    page,
    perPage,
    paginate,
    ...filters
  }: FindTransactions): Promise<PaginationServiceResponse<Transaction>> {
    const where = this.filters(filters);

    const query = this.select()
      .where(where)
      .orderBy(desc(transaction.createdAt), desc(transaction.id));

    if (!paginate) {
      const data = await query;

      return {
        data,
        meta: {
          page: 1,
          perPage: data.length,
          totalPages: 1,
          totalCount: data.length,
        },
      };
    }

    const [data, [total]] = await Promise.all([
      query.limit(perPage).offset(perPage * (page - 1)),
      this.db
        .select({ totalCount: count() })
        .from(transaction)
        .innerJoin(invoice, eq(invoice.id, transaction.invoiceId))
        .where(where),
    ]);

    const totalCount = total?.totalCount ?? 0;

    return {
      data,
      meta: {
        page,
        perPage,
        totalPages: Math.ceil(totalCount / perPage),
        totalCount,
      },
    };
  }

  async findOne(
    id: string,
    { childrenCentreId, parentId }: TransactionScope = {},
  ): Promise<Transaction> {
    const [res] = await this.select()
      .where(
        and(
          eq(transaction.id, id),
          childrenCentreId
            ? eq(transaction.childrenCentreId, childrenCentreId)
            : undefined,
          parentId ? eq(invoice.parentId, parentId) : undefined,
        ),
      )
      .limit(1);

    if (!res) throw new NotFoundError(`Transaction ${id} not found`);

    return res;
  }

  async findIdByProviderReference(
    provider: PaymentProvider,
    providerReference: string,
  ): Promise<string> {
    const [res] = await this.db
      .select({ id: transaction.id })
      .from(transaction)
      .where(
        and(
          eq(transaction.provider, provider),
          eq(transaction.providerReference, providerReference),
        ),
      )
      .limit(1);

    if (!res)
      throw new NotFoundError(
        `Transaction with reference ${providerReference} not found for provider ${provider}`,
      );

    return res.id;
  }

  async lockPending(
    tx: Tx,
    transactionId: string,
    childrenCentreId: string,
  ): Promise<LockedTransaction> {
    const [res] = await tx
      .select({
        id: transaction.id,
        invoiceId: transaction.invoiceId,
        type: transaction.type,
        status: transaction.status,
        amount: transaction.amount,
        currency: transaction.currency,
        isReconcilable: transaction.isReconcilable,
        metadata: transaction.metadata,
      })
      .from(transaction)
      .where(
        and(
          eq(transaction.id, transactionId),
          eq(transaction.childrenCentreId, childrenCentreId),
        ),
      )
      .limit(1)
      .for("update");

    if (!res) throw new NotFoundError(`Transaction ${transactionId} not found`);
    if (res.status !== "pending")
      throw new BadRequestError(
        `Transaction ${transactionId} is already ${res.status}`,
      );

    return res;
  }

  async reconcile(
    id: string,
    childrenCentreId: string,
    { amount, currency }: ReconcileTransaction,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const current = await this.lockPending(tx, id, childrenCentreId);

      await tx
        .update(transaction)
        .set({
          isReconcilable:
            amount === current.amount && currency === current.currency,
          metadata: {
            ...current.metadata,
            reconciliationData: { amount, currency },
          },
        })
        .where(eq(transaction.id, id));
    });
  }

  async succeed(id: string, executor: DbExecutor = this.db): Promise<void> {
    await executor
      .update(transaction)
      .set({ status: "succeeded", failureReason: "", processedAt: new Date() })
      .where(and(eq(transaction.id, id), eq(transaction.status, "pending")));
  }

  async fail(
    id: string,
    failureReason: string,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    await executor
      .update(transaction)
      .set({ status: "failed", failureReason, processedAt: new Date() })
      .where(and(eq(transaction.id, id), eq(transaction.status, "pending")));
  }
}

export const transactionService = new TransactionService(db);
