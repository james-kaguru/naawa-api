import { db, type Db, type Tx } from "@/db";
import { BadRequestError } from "@/common/errors";
import type { BillingRun, Transaction } from "@/common/types";
import type { PaymentMethod, PaymentProvider, TransactionMetadata, TransactionType } from "@/db/schema";
import { invoiceService, type InvoiceService } from "./invoice.service";
import {
  billingRunService,
  type BillingRunService,
  type CreateBillingRunItem,
} from "./billing-run.service";
import { childService, type ChildService } from "./child.service";
import { enrollmentService, type EnrollmentService } from "./enrollment.service";
import { transactionService, type TransactionService } from "./transaction.service";

export interface GenerateInvoices {
  childrenCentreId: string;
  createdByStaffId: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  currency: string;
  description: string;
  amount: number;
}

export interface RecordTransaction {
  childrenCentreId: string;
  invoiceId: string;
  method: PaymentMethod;
  amount: number;
  provider: PaymentProvider;
  providerReference?: string | undefined;
  metadata?: TransactionMetadata | undefined;
}

export type InitiateTransaction = RecordTransaction & {
  type: TransactionType;
};

export class BillingService {
  constructor(
    private db: Db,
    private invoiceService: InvoiceService,
    private billingRunService: BillingRunService,
    private childService: ChildService,
    private enrollmentService: EnrollmentService,
    private transactionService: TransactionService,
  ) {}

  private async applyTransaction(tx: Tx, type: TransactionType, invoiceId: string, amount: number) {
    if (type === "payment") return this.invoiceService.applyPayment(invoiceId, amount, tx);

    return this.invoiceService.applyRefund(invoiceId, amount, tx);
  }

  async generate({
    childrenCentreId,
    createdByStaffId,
    periodStart,
    periodEnd,
    dueDate,
    currency,
    description,
    amount,
  }: GenerateInvoices): Promise<BillingRun> {
    if (periodEnd < periodStart) throw new BadRequestError("periodEnd cannot be before periodStart");

    const childIds = [...new Set(await this.enrollmentService.findActiveChildIds(childrenCentreId, periodEnd))];
    if (!childIds.length) throw new BadRequestError(`No children are actively enrolled for the period ${periodStart} to ${periodEnd}`);

    const contacts = await this.childService.findBillingContacts(childIds);
    const parentByChild = new Map(contacts.map(({ childId, parentId }) => [childId, parentId]));

    const billable = childIds.flatMap((childId) => {
      const parentId = parentByChild.get(childId);

      return parentId ? [{ childId, parentId }] : [];
    });

    const failed: CreateBillingRunItem[] = childIds
      .filter((childId) => !parentByChild.has(childId))
      .map((childId) => ({ childId, outcome: "failed", reason: "No billing contact" }));

    const id = await this.db.transaction(async (tx) => {
      const { created, skipped } = await this.invoiceService.createForPeriod(tx, {
        childrenCentreId,
        periodStart,
        periodEnd,
        dueDate,
        currency,
        description,
        amount,
        invoices: billable,
      });

      return this.billingRunService.create(
        {
          childrenCentreId,
          createdByStaffId,
          periodStart,
          periodEnd,
          dueDate,
          currency,
          description,
          amount,
          items: [
            ...created.map(({ childId, invoiceId }): CreateBillingRunItem => ({
              childId,
              outcome: "created",
              invoiceId,
            })),
            ...skipped.map(({ childId, invoiceId, invoiceNumber }): CreateBillingRunItem => ({
              childId,
              outcome: "skipped",
              invoiceId,
              reason: `Already invoiced (${invoiceNumber})`,
            })),
            ...failed,
          ],
        },
        tx,
      );
    });

    return this.billingRunService.findOne(id, childrenCentreId);
  }

  async recordPayment(data: RecordTransaction): Promise<Transaction> {
    return this.record({ ...data, type: "payment" });
  }

  async recordRefund(data: RecordTransaction): Promise<Transaction> {
    return this.record({ ...data, type: "refund" });
  }

  async initiate({ childrenCentreId, invoiceId, type, ...data }: InitiateTransaction): Promise<Transaction> {
    const { status, currency } = await this.invoiceService.findOne(invoiceId, { childrenCentreId });

    if (type === "payment" && !["open", "partially_paid", "uncollectible"].includes(status)) {
      throw new BadRequestError(`Invoice ${invoiceId} is ${status} and cannot accept payments`);
    }

    const id = await this.transactionService.create({ ...data, childrenCentreId, invoiceId, type, currency });

    return this.transactionService.findOne(id, { childrenCentreId });
  }

  async complete(id: string, childrenCentreId: string): Promise<Transaction> {
    await this.db.transaction(async (tx) => {
      const { type, invoiceId, amount, isReconcilable } = await this.transactionService.lockPending(tx, id, childrenCentreId);

      if (!isReconcilable) throw new BadRequestError(`Transaction ${id} has not been reconciled`);

      await this.transactionService.succeed(id, tx);
      await this.applyTransaction(tx, type, invoiceId, amount);
    });

    return this.transactionService.findOne(id, { childrenCentreId });
  }

  async fail(id: string, failureReason: string, childrenCentreId: string): Promise<Transaction> {
    await this.db.transaction(async (tx) => {
      await this.transactionService.lockPending(tx, id, childrenCentreId);
      await this.transactionService.fail(id, failureReason, tx);
    });

    return this.transactionService.findOne(id, { childrenCentreId });
  }

  private async record({ childrenCentreId, invoiceId, type, ...data }: InitiateTransaction): Promise<Transaction> {
    const { currency } = await this.invoiceService.findOne(invoiceId, { childrenCentreId });

    const id = await this.db.transaction(async (tx) => {
      const id = await this.transactionService.create(
        { ...data, childrenCentreId, invoiceId, type, currency, status: "succeeded" },
        tx,
      );

      await this.applyTransaction(tx, type, invoiceId, data.amount);

      return id;
    });

    return this.transactionService.findOne(id, { childrenCentreId });
  }
}

export const billingService = new BillingService(
  db,
  invoiceService,
  billingRunService,
  childService,
  enrollmentService,
  transactionService,
);
