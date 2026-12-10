import { Router } from "express";
import { transactionController } from "./transaction.controller";
import { handle } from "@/common/utils/index";
import { authorizationCheck } from "@/api/middlewares";
import { validate } from "@/api/middlewares/validate.middleware";
import {
  childrenCentreTransactionParamsSchema,
  createTransactionSchema,
  failTransactionSchema,
  findMyTransactionsSchema,
  findTransactionsSchema,
  reconcileTransactionSchema,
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

transactionRouter.post(
  "/:transactionId/reconcile",
  authorizationCheck({
    permissions: {
      transactions: ["update"],
    },
  }),
  validate({ params: transactionParamsSchema, body: reconcileTransactionSchema }),
  handle(transactionController.reconcile),
);

transactionRouter.post(
  "/:transactionId/succeed",
  authorizationCheck({
    permissions: {
      transactions: ["update"],
    },
  }),
  validate({ params: transactionParamsSchema }),
  handle(transactionController.succeed),
);

transactionRouter.post(
  "/:transactionId/fail",
  authorizationCheck({
    permissions: {
      transactions: ["update"],
    },
  }),
  validate({ params: transactionParamsSchema, body: failTransactionSchema }),
  handle(transactionController.fail),
);

export { transactionRouter };
