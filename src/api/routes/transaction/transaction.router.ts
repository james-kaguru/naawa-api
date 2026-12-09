import { Router } from "express";
import { transactionController } from "./transaction.controller";
import { handle } from "@/common/utils/index";
import { authorizationCheck } from "@/api/middlewares";
import { validate } from "@/api/middlewares/validate.middleware";
import {
  childrenCentreTransactionParamsSchema,
  createTransactionSchema,
  findMyTransactionsSchema,
  findTransactionsSchema,
  transactionParamsSchema,
} from "./transaction.request";

const transactionRouter: Router = Router({ mergeParams: true });

transactionRouter.get(
  "/",
  authorizationCheck({
    permissions: {
      transactions: ["list"],
    },
  }),
  validate({ params: childrenCentreTransactionParamsSchema, query: findTransactionsSchema }),
  handle(transactionController.find),
);

transactionRouter.get(
  "/me",
  authorizationCheck({
    permissions: {
      transactions: ["list:own"],
    },
  }),
  validate({ params: childrenCentreTransactionParamsSchema, query: findMyTransactionsSchema }),
  handle(transactionController.findMine),
);

transactionRouter.get(
  "/me/:transactionId",
  authorizationCheck({
    permissions: {
      transactions: ["list:own"],
    },
  }),
  validate({ params: transactionParamsSchema }),
  handle(transactionController.findMyOne),
);

transactionRouter.get(
  "/:transactionId",
  authorizationCheck({
    permissions: {
      transactions: ["list"],
    },
  }),
  validate({ params: transactionParamsSchema }),
  handle(transactionController.findOne),
);

transactionRouter.post(
  "/",
  authorizationCheck({
    permissions: {
      transactions: ["create:own"],
    },
  }),
  validate({ params: childrenCentreTransactionParamsSchema, body: createTransactionSchema }),
  handle(transactionController.create, 201),
);

export { transactionRouter };
