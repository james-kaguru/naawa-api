import { organization } from "better-auth/plugins";

import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";

export const orgPermisstionStatement = {
  ...defaultStatements,
  parent: ["create", "list", "update", "list:own", "update:own"],
  child: ["create", "list", "update", "create:own", "list:own", "update:own"],
  childrenCentre: ["create", "list", "update"],
  enrollment: ["create", "list", "update", "list:children"],
  staff: ["create", "list", "update", "delete"],
  attendance: ["create", "list", "update", "list:children"],
  activity: ["create", "list", "update", "list:children"],
  incident: ["create", "list", "update", "list:children"],
  thread: ["create", "list", "list:own"],
  message: ["create:own", "list", "update:own"],
  invoice: ["create", "list", "update", "delete", "list:own"],
  billingRun: ["create", "list"],
  transactions: ["create:own", "list", "list:own", "update"],
} as const;

export const defaultParentPermissions: OrgPermissions = {
  parent: ["list:own", "update:own"],
  child: ["create:own", "list:own", "update:own"],
  childrenCentre: ["list"],
  enrollment: ["list:children"],
  attendance: ["list:children"],
  incident: ["list:children"],
  activity: ["list:children"],
  invoice: ["list:own"],
  thread: ["create", "list:own"],
  message: ["create:own", "update:own", "list"],
  transactions: ["create:own", "list:own", "update"],
} as const;

export const defaultStaffPermissions: OrgPermissions = {
  parent: ["create", "list", "update"],
  child: ["create", "list", "update"],
  childrenCentre: ["create", "list", "update"],
  enrollment: ["create", "list", "update"],
  staff: ["create", "list", "update", "delete"],
  attendance: ["create", "list", "update"],
  activity: ["create", "list", "update"],
  incident: ["create", "list", "update"],
  thread: ["create", "list"],
  message: ["create:own", "list", "update:own"],
  invoice: ["create", "list", "update", "delete"],
  billingRun: ["create", "list"],
  transactions: ["list", "update"],
} as const;

export type OrgPermissionStatement = typeof orgPermisstionStatement;

export type OrgPermissions = {
  [K in keyof OrgPermissionStatement]?: OrgPermissionStatement[K][number][];
};

export const ac = createAccessControl(orgPermisstionStatement);

export const organizationPlugin = organization({
  ac,
  dynamicAccessControl: {
    enabled: true,
  },
});
