export type UserRole = 'super_admin' | 'app_admin' | 'member';

export type RequestStatus =
  | 'submitted'
  | 'under_review'
  | 'awaiting_information'
  | 'approved'
  | 'in_preparation'
  | 'ready_to_issue'
  | 'partially_issued'
  | 'issued'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type RequestScope = 'all_students' | 'partial_students' | 'custom';

export type PublicationStatus = 'draft' | 'published' | 'archived';

export type MemberStatus = 'active' | 'inactive';

export interface StoredFileMeta {
  fileId?: string;
  name: string;
  url: string;
  filePath?: string;
  size?: number;
  contentType?: string;
  uploadedAt?: string;
}

export interface AuditFields {
  createdAt?: unknown;
  updatedAt?: unknown;
  createdBy?: string;
  updatedBy?: string;
  isDemo?: boolean;
}

export interface AppUser extends AuditFields {
  id: string; // matches Firebase Auth UID
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  photoURL?: string;
  photoFileId?: string;
  assignedClassIds: string[];
  canManageHelp: boolean;
  active: boolean;
  memberDocId?: string;
}

export interface ClassCategory extends AuditFields {
  id: string;
  name: string;
  code: string;
  description: string;
  displayOrder: number;
  active: boolean;
}

export interface ClassRecord extends AuditFields {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  categoryName: string;
  description: string;
  academicYear: string;
  coordinatorName: string;
  assignedAdminUid?: string;
  assignedAdminName?: string;
  studentCount?: number;
  active: boolean;
}

export interface MemberRecord extends AuditFields {
  id: string;
  uid?: string;
  memberId: string;
  fullName: string;
  email: string;
  mobile: string;
  classId: string;
  className: string;
  classCategoryId: string;
  classCategoryName: string;
  academicYear: string;
  photoURL?: string;
  photoFileId?: string;
  status: MemberStatus;
  joiningDate: string;
}

export interface SyllabusRecord extends AuditFields {
  id: string;
  title: string;
  code: string;
  description: string;
  classCategoryId: string;
  classCategoryName: string;
  classId?: string;
  className?: string;
  subject: string;
  language: string;
  level: string;
  academicYear: string;
  syllabusType: string;
  topics: string[];
  learningObjectives: string[];
  instructions: string;
  coverImage?: StoredFileMeta | null;
  pdfDocument?: StoredFileMeta | null;
  attachments: StoredFileMeta[];
  stockQuantity?: number;
  lowStockThreshold?: number;
  isVisibleToMembers: boolean;
  publicationStatus: PublicationStatus;
}

export interface SyllabusRequest extends AuditFields {
  id: string;
  requestId: string;
  memberDocId: string;
  memberId: string;
  memberUid: string;
  memberName: string;
  classId: string;
  className: string;
  classCategoryId: string;
  classCategoryName: string;
  syllabusCategory: string;
  syllabusId?: string;
  syllabusTitle: string;
  subject: string;
  language: string;
  level: string;
  academicYear: string;
  quantity: number;
  quantitySupplied?: number;
  requestScope?: RequestScope;
  classStudentCount?: number;
  requestedStudentNames?: string[];
  description: string;
  attachments: StoredFileMeta[];
  status: RequestStatus;
  assignedAdminUid?: string;
  assignedAdminName?: string;
  adminRemarks?: string;
  submittedAt?: unknown;
  issuedAt?: unknown;
  completedAt?: unknown;
}

export interface InternalAdminNote {
  id: string;
  note: string;
  createdBy: string;
  createdByName: string;
  createdAt?: unknown;
}

export interface RequestStatusHistory {
  id: string;
  requestDocId: string;
  requestId: string;
  memberUid: string;
  previousStatus: RequestStatus | 'none';
  newStatus: RequestStatus;
  changedBy: string;
  changedByName: string;
  remarks: string;
  timestamp?: unknown;
  isDemo?: boolean;
}

export interface SyllabusIssuance extends AuditFields {
  id: string;
  issuanceType: 'individual' | 'class_wide';
  requestDocId?: string;
  requestId?: string;
  memberDocId: string;
  memberUid: string;
  memberId: string;
  memberName: string;
  classId: string;
  className: string;
  classCategoryId: string;
  classCategoryName: string;
  syllabusId: string;
  syllabusTitle: string;
  syllabusCode: string;
  subject: string;
  language: string;
  level: string;
  academicYear: string;
  pdfDocument?: StoredFileMeta | null;
  attachments: StoredFileMeta[];
  instructions: string;
  remarks: string;
  quantityIssued?: number;
  isPartial?: boolean;
  supplyBatchNumber?: number;
  issuedAt?: unknown;
  issuedBy: string;
  issuedByName: string;
}

export interface HelpGuide extends AuditFields {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  displayOrder: number;
  image?: StoredFileMeta | null;
  attachment?: StoredFileMeta | null;
  published: boolean;
  archived: boolean;
}

export interface FaqItem extends AuditFields {
  id: string;
  question: string;
  answer: string;
  category: string;
  displayOrder: number;
  published: boolean;
}

export interface Announcement extends AuditFields {
  id: string;
  title: string;
  message: string;
  priority: 'normal' | 'important';
  published: boolean;
  expiresAt?: string;
}

export interface ApplicationSettings extends AuditFields {
  id: string;
  organizationName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  supportHours: string;
  defaultAcademicYear: string;
  requestIdPrefix: string;
  allowMembersWithoutClass: boolean;
  demoSeeded: boolean;
}

export const REQUEST_STATUS_META: Record<
  RequestStatus,
  {
    label: string;
    shortLabel: string;
    color: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    order: number;
  }
> = {
  submitted: {
    label: 'Submitted',
    shortLabel: 'Submitted',
    color: '#D49A45',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    order: 1,
  },
  under_review: {
    label: 'Under Review',
    shortLabel: 'Review',
    color: '#B45309',
    textClass: 'text-amber-900',
    bgClass: 'bg-[#FFDCAC]/45',
    borderClass: 'border-[#F6C582]',
    order: 2,
  },
  awaiting_information: {
    label: 'Awaiting Information',
    shortLabel: 'Awaiting Info',
    color: '#9A6700',
    textClass: 'text-orange-800',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200',
    order: 3,
  },
  approved: {
    label: 'Approved',
    shortLabel: 'Approved',
    color: '#2F6F4E',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    order: 4,
  },
  in_preparation: {
    label: 'In Preparation',
    shortLabel: 'Preparing',
    color: '#577A98',
    textClass: 'text-[#314F6A]',
    bgClass: 'bg-[#577A98]/12',
    borderClass: 'border-[#577A98]/30',
    order: 5,
  },
  ready_to_issue: {
    label: 'Ready to Issue',
    shortLabel: 'Ready',
    color: '#314F6A',
    textClass: 'text-[#1E364B]',
    bgClass: 'bg-[#314F6A]/12',
    borderClass: 'border-[#314F6A]/30',
    order: 6,
  },
  partially_issued: {
    label: 'Partially Supplied',
    shortLabel: 'Partial',
    color: '#D49A45',
    textClass: 'text-amber-900',
    bgClass: 'bg-[#FFDCAC]/65',
    borderClass: 'border-[#F6C582]',
    order: 7,
  },
  issued: {
    label: 'Issued',
    shortLabel: 'Issued',
    color: '#16A34A',
    textClass: 'text-green-800',
    bgClass: 'bg-green-50',
    borderClass: 'border-green-200',
    order: 8,
  },
  completed: {
    label: 'Completed',
    shortLabel: 'Completed',
    color: '#15803D',
    textClass: 'text-emerald-900',
    bgClass: 'bg-emerald-100/70',
    borderClass: 'border-emerald-300',
    order: 9,
  },
  rejected: {
    label: 'Rejected',
    shortLabel: 'Rejected',
    color: '#EE6166',
    textClass: 'text-red-800',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
    order: 10,
  },
  cancelled: {
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    color: '#7E655D',
    textClass: 'text-[#6E655F]',
    bgClass: 'bg-[#EEE5DA]',
    borderClass: 'border-[#D1C3B5]',
    order: 11,
  },
};

export const VALID_STATUS_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  submitted: ['under_review', 'awaiting_information', 'approved', 'rejected', 'cancelled'],
  under_review: ['awaiting_information', 'approved', 'rejected'],
  awaiting_information: ['under_review', 'approved', 'rejected', 'cancelled'],
  approved: ['in_preparation', 'ready_to_issue', 'partially_issued', 'issued', 'rejected'],
  in_preparation: ['ready_to_issue', 'partially_issued', 'issued', 'awaiting_information'],
  ready_to_issue: ['partially_issued', 'issued', 'in_preparation'],
  partially_issued: ['partially_issued', 'issued', 'completed'],
  issued: ['completed'],
  completed: [],
  rejected: ['under_review'],
  cancelled: [],
};

export const MEMBER_CANCELLABLE_STATUSES: RequestStatus[] = [
  'submitted',
  'awaiting_information',
];
