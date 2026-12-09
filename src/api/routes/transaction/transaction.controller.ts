import { bindAll } from "@/common/utils";
import { transactionService, type TransactionService } from "@/services";

class TransactionController {
  constructor(private transactionService: TransactionService) {
    bindAll(this);
  }
}

export const transactionController = new TransactionController(transactionService);
