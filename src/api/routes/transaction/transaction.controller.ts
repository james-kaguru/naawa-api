import type {
  ChildrenCentreTransactionParamsSchema,
  CreateTransactionSchema,
} from "./transaction.request";
import { bindAll } from "@/common/utils";
import type { Req } from "@/common/types";
import {
  invoiceService,
  transactionService,
  type InvoiceService,
  type TransactionService,
} from "@/services";

class TransactionController {
  constructor(
    private transactionService: TransactionService,
    private invoiceService: InvoiceService,
  ) {
    bindAll(this);
  }

  async create(req: Req<{ params: ChildrenCentreTransactionParamsSchema; body: CreateTransactionSchema }>) {
    const { childrenCentreId } = req.params;
    const { invoiceId, amount, providerReference } = req.body;

    await this.invoiceService.findOne(invoiceId, { childrenCentreId });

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
}

export const transactionController = new TransactionController(transactionService, invoiceService);
