import { Router } from "express";
import { transactionController } from "./transaction.controller";
import { handle } from "@/common/utils/index";
import { authorizationCheck } from "@/api/middlewares";
import { validate } from "@/api/middlewares/validate.middleware";
import {
  childrenCentreTransactionParamsSchema,
  createTransactionSchema,
} from "./transaction.request";

const transactionRouter: Router = Router({ mergeParams: true });

transactionRouter.post(
  "/",
  authorizationCheck({
    permissions: {
      transactions: ["create"],
    },
  }),
  validate({ params: childrenCentreTransactionParamsSchema, body: createTransactionSchema }),
  handle(transactionController.create, 201),
);

export { transactionRouter };
