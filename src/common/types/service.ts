import type {
  ActivityType,
  AttendanceStatus,
  BillingRunItemOutcome,
  EnrollmentStatus,
  InvoiceStatus,
  PaymentMethod,
  PaymentProvider,
  SenderType,
  TransactionStatus,
  TransactionType,
} from "@/db/schema";

export interface Member {
  id: string;
  name: string;
  email: string;
  userId: string;
  organizationId: string;
  role: string;
}

export type Permissions = Record<string, string[]>;

export interface OrganizationRole {
  id: string;
  organizationId: string;
  role: string;
  permission: Permissions;
}

export interface Parent {
  id: string;
  name: string;
  email: string;
  memberId: string;
  phoneNumber: string;
  address: string;
  emergencyContact: string;
}

export interface Child {
  id: string;
  name: string;
  dateOfBirth: string;
  hasAlergies: boolean;
  allergies: string;
  specialInstructions: string;
  medicalNotes: string;
  parents: ChildParent[];
}

export type ChildParent = Parent & {
  isBillingContact: boolean;
};

export type PlainChild = Omit<Child, "parents">;

export interface Enrollment {
  id: string;
  child: PlainChild;
  status: EnrollmentStatus;
  startDate: string;
}

export interface ChildEnrollment {
  id: string;
  status: EnrollmentStatus;
  startDate: string;
  childrenCentre: ChildrenCentre;
}

export interface Staff {
  id: string;
  member: { id: string; role: string };
  name: string;
}

export interface Attendance {
  id: string;
  enrollmentId: string;
  status: AttendanceStatus;
  checkedInAt: Date;
  checkedOutAt: Date | null;
  child: PlainChild;
  checkedInBy: Staff;
  checkedOutBy: Staff | null;
}

export type ChildAttendance = Omit<Attendance, "child"> & {
  childrenCentre: ChildrenCentre;
};

export interface Activity {
  id: string;
  attendanceId: string;
  type: ActivityType;
  description: string;
  isEdited: boolean;
  details: Record<string, unknown>;
  staff: Staff;
  createdAt: Date;
  updatedAt: Date;
}

export type ChildActivity = Activity & {
  childrenCentre: ChildrenCentre;
};

export interface ThreadMember {
  id: string;
  name: string;
}

export interface Thread {
  id: string;
  childrenCentre: ThreadMember;
  parent: ThreadMember;
  unreadCount: number;
  lastMessageAt: Date | null;
  createdAt: Date;
}

export interface MessageParticipant {
  id: string;
  name: string;
}

export interface Message {
  id: string;
  sender: MessageParticipant;
  recipient: MessageParticipant | null;
  body: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface ChildrenCentre {
  name: string;
  id: string;
  location: string;
}

export interface InvoiceParty {
  id: string;
  name: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitAmount: number;
  amount: number;
}

export interface PlainInvoice {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: string;
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  notes: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  issuedAt: Date | null;
  paidAt: Date | null;
  voidedAt: Date | null;
  childrenCentre: InvoiceParty;
  child: InvoiceParty;
  parent: InvoiceParty;
  createdAt: Date;
  updatedAt: Date;
}

export type Invoice = PlainInvoice & {
  items: InvoiceItem[];
};

export interface OverlappingInvoice {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  periodStart: string;
  periodEnd: string;
  total: number;
}

export interface BillingRunSummary {
  created: number;
  skipped: number;
  failed: number;
}

export interface PlainBillingRun {
  id: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  currency: string;
  description: string;
  amount: number;
  createdBy: Staff;
  summary: BillingRunSummary;
  createdAt: Date;
}

export interface BillingRunInvoice {
  id: string;
  invoiceNumber: string;
}

export interface BillingRunItem {
  id: string;
  child: InvoiceParty;
  outcome: BillingRunItemOutcome;
  invoice: BillingRunInvoice | null;
  reason: string;
}

export type BillingRun = PlainBillingRun & {
  items: BillingRunItem[];
};

export interface TransactionInvoice {
  id: string;
  invoiceNumber: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  method: PaymentMethod;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  providerReference: string;
  failureReason: string;
  isReconcilable: boolean;
  metadata: Record<string, unknown>;
  processedAt: Date | null;
  invoice: TransactionInvoice;
  createdAt: Date;
  updatedAt: Date;
}
