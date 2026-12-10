import type {
  ChildrenCentreTransactionParamsSchema,
  CreateTransactionSchema,
  FailTransactionSchema,
  FindMyTransactionsSchema,
  FindTransactionsSchema,
  ReconcileTransactionSchema,
  TransactionParamsSchema,
} from "./transaction.request";
import { currentParentId } from "@/api/middlewares/auth.middleware";
import { bindAll } from "@/common/utils";
import type { Req, Res } from "@/common/types";
import {
  billingService,
  invoiceService,
  transactionService,
  type BillingService,
  type InvoiceService,
  type TransactionService,
} from "@/services";

class TransactionController {
  constructor(
    private transactionService: TransactionService,
    private invoiceService: InvoiceService,
    private billingService: BillingService,
  ) {
    bindAll(this);
  }

  async find(req: Req<{ params: ChildrenCentreTransactionParamsSchema; query: FindTransactionsSchema }>) {
    return this.transactionService.find({
      ...req.query,
      childrenCentreId: req.params.childrenCentreId,
    });
  }

  async findMine(
    req: Req<{ params: ChildrenCentreTransactionParamsSchema; query: FindMyTransactionsSchema }>,
    res: Res,
  ) {
    return this.transactionService.find({
      ...req.query,
      childrenCentreId: req.params.childrenCentreId,
      parentId: currentParentId(res),
    });
  }

  async findOne(req: Req<{ params: TransactionParamsSchema }>) {
    const { transactionId, childrenCentreId } = req.params;

    return this.transactionService.findOne(transactionId, { childrenCentreId });
  }

  async findMyOne(req: Req<{ params: TransactionParamsSchema }>, res: Res) {
    const { transactionId, childrenCentreId } = req.params;

    return this.transactionService.findOne(transactionId, {
      childrenCentreId,
      parentId: currentParentId(res),
    });
  }

  async create(
    req: Req<{ params: ChildrenCentreTransactionParamsSchema; body: CreateTransactionSchema }>,
    res: Res,
  ) {
    const { childrenCentreId } = req.params;
    const { invoiceId, amount, providerReference } = req.body;

    await this.invoiceService.findOne(invoiceId, {
      childrenCentreId,
      parentId: currentParentId(res),
      excludeDrafts: true,
    });

    const id = await this.transactionService.create({
      childrenCentreId,
      invoiceId,
      amount,
      providerReference,
      type: "payment",
      provider: "mpesa",
      currency: "KES",
      method: "mobile_money",
      status: "pending",
    });

    return this.transactionService.findOne(id, { childrenCentreId });
  }

  async reconcile(req: Req<{ params: TransactionParamsSchema; body: ReconcileTransactionSchema }>) {
    const { transactionId, childrenCentreId } = req.params;

    await this.transactionService.reconcile(transactionId, childrenCentreId, {
      amount: req.body.amount,
      currency: "KES",
    });

    return this.transactionService.findOne(transactionId, { childrenCentreId });
  }

  async succeed(req: Req<{ params: TransactionParamsSchema }>) {
    const { transactionId, childrenCentreId } = req.params;

    return this.billingService.complete(transactionId, childrenCentreId);
  }

  async fail(req: Req<{ params: TransactionParamsSchema; body: FailTransactionSchema }>) {
    const { transactionId, childrenCentreId } = req.params;

    return this.billingService.fail(transactionId, req.body.failureReason, childrenCentreId);
  }
}

export const transactionController = new TransactionController(
  transactionService,
  invoiceService,
  billingService,
);
