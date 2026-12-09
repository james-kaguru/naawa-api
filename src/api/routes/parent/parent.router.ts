import { authorizationCheck, validate } from "@/api/middlewares";
import { Role } from "@/auth/plugins/admin";
import { handle } from "@/common/utils/index";
import { Router } from "express";
import { parentController } from "./parent.controller";
import {
  createMyChildSchema,
  createParentSchema,
  findParentsSchema,
  parentChildrenParamsSchema,
  updateMyChildSchema,
  updateParentSchema,
} from "./parent.request";
import { findChildAttendancesSchema } from "../attendance/attendance.request";
import { findChildActivitiesSchema } from "../activity/activity.request";
import {
  findMyInvoicesSchema,
  myInvoiceParamsSchema,
} from "../invoice/invoice.request";

const parentRouter: Router = Router();

parentRouter.get(
  "/me",
  authorizationCheck({
    permissions: {
      parent: ["list:own"],
    },
  }),
  handle(parentController.findMe),
);
parentRouter.put(
  "/me",
  authorizationCheck({
    permissions: {
      parent: ["update:own"],
    },
  }),
  validate({ body: updateParentSchema }),
  handle(parentController.updateMe),
);
parentRouter.get(
  "/me/children",
  authorizationCheck({
    permissions: {
      child: ["list:own"],
    },
  }),
  handle(parentController.findMyChildren),
);
parentRouter.post(
  "/me/children",
  authorizationCheck({
    permissions: {
      child: ["create:own"],
    },
  }),
  validate({ body: createMyChildSchema }),
  handle(parentController.createMyChild, 201),
);
parentRouter.put(
  "/me/children/:childId",
  authorizationCheck({
    permissions: {
      child: ["update:own"],
    },
  }),
  validate({ params: parentChildrenParamsSchema, body: updateMyChildSchema }),
  handle(parentController.updateMyChild),
);
parentRouter.get(
  "/me/children/:childId/enrollments",
  authorizationCheck({
    permissions: {
      enrollment: ["list:children"],
    },
  }),
  validate({ params: parentChildrenParamsSchema }),
  handle(parentController.findMyChildEnrollments),
);
parentRouter.get(
  "/me/children/:childId/attendances",
  authorizationCheck({
    permissions: {
      attendance: ["list:children"],
    },
  }),
  validate({
    params: parentChildrenParamsSchema,
    query: findChildAttendancesSchema,
  }),
  handle(parentController.findMyChildAttendances),
);
parentRouter.get(
  "/me/children/:childId/activities",
  authorizationCheck({
    permissions: {
      activity: ["list:children"],
    },
  }),
  validate({
    params: parentChildrenParamsSchema,
    query: findChildActivitiesSchema,
  }),
  handle(parentController.findMyChildActivities),
);

parentRouter.get(
  "/me/invoices",
  authorizationCheck({
    permissions: {
      invoice: ["list:own"],
    },
  }),
  validate({ query: findMyInvoicesSchema }),
  handle(parentController.findMyInvoices),
);
parentRouter.get(
  "/me/invoices/:invoiceId",
  authorizationCheck({
    permissions: {
      invoice: ["list:own"],
    },
  }),
  validate({ params: myInvoiceParamsSchema }),
  handle(parentController.findMyInvoice),
);

parentRouter.get(
  "/",
  authorizationCheck({
    permissions: {
      parent: ["list"],
    },
  }),
  validate({ query: findParentsSchema }),
  handle(parentController.find),
);
parentRouter.get(
  "/:id",
  authorizationCheck({
    permissions: {
      parent: ["list"],
    },
  }),
  handle(parentController.findOne),
);
parentRouter.post(
  "/",
  validate({ body: createParentSchema }),
  handle(parentController.create, 201),
);
parentRouter.put(
  "/:id",
  authorizationCheck({
    permissions: {
      parent: ["update"],
    },
  }),
  validate({ body: updateParentSchema }),
  handle(parentController.update),
);

export { parentRouter };
