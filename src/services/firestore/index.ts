import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp,
  type QueryConstraint,
} from 'firebase/firestore';
import { db, auth } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { APP_BRAND, ASSETS } from '../../constants/assets';
import { generateRequestReference } from '../../lib/utils';
import type {
  AppUser,
  ClassCategory,
  ClassRecord,
  MemberRecord,
  SyllabusRecord,
  SyllabusRequest,
  InternalAdminNote,
  RequestStatusHistory,
  SyllabusIssuance,
  HelpGuide,
  FaqItem,
  Announcement,
  ApplicationSettings,
  RequestStatus,
  RequestScope,
  StoredFileMeta,
} from '../../types';

export const COLLECTIONS = {
  users: 'users',
  classCategories: 'classCategories',
  classes: 'classes',
  members: 'members',
  syllabusCatalogue: 'syllabusCatalogue',
  syllabusRequests: 'syllabusRequests',
  requestStatusHistory: 'requestStatusHistory',
  syllabusIssuances: 'syllabusIssuances',
  helpGuides: 'helpGuides',
  faqs: 'faqs',
  announcements: 'announcements',
  applicationSettings: 'applicationSettings',
} as const;

const SETTINGS_DOC_ID = 'global';

function actorUid(): string {
  return auth.currentUser?.uid || 'system';
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// ============================================================================
// Generic Bounded Fetch Helper
// ============================================================================
async function fetchCollection<T>(
  colName: string,
  constraints: QueryConstraint[] = [],
  maxDocs = 250,
): Promise<T[]> {
  try {
    const q = query(collection(db, colName), ...constraints, limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

// ============================================================================
// Users & Admins
// ============================================================================
export async function getUserDoc(uid: string): Promise<AppUser | null> {
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.users, uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<AppUser, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${COLLECTIONS.users}/${uid}`);
  }
}

export async function listUsers(): Promise<AppUser[]> {
  return fetchCollection<AppUser>(COLLECTIONS.users, [], 250);
}

export async function upsertUserDoc(
  uid: string,
  data: Omit<AppUser, 'id' | 'createdAt' | 'updatedAt'>,
  isNew = false,
): Promise<void> {
  const path = `${COLLECTIONS.users}/${uid}`;
  try {
    const payload = stripUndefined({
      ...data,
      uid,
      updatedAt: serverTimestamp(),
      updatedBy: actorUid(),
      ...(isNew ? { createdAt: serverTimestamp(), createdBy: actorUid() } : {}),
    });
    await setDoc(doc(db, COLLECTIONS.users, uid), payload, { merge: !isNew });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateUserDoc(uid: string, patch: Partial<AppUser>): Promise<void> {
  const path = `${COLLECTIONS.users}/${uid}`;
  try {
    await updateDoc(
      doc(db, COLLECTIONS.users, uid),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// Application Settings
// ============================================================================
export const DEFAULT_SETTINGS: ApplicationSettings = {
  id: SETTINGS_DOC_ID,
  organizationName: APP_BRAND.name,
  tagline: APP_BRAND.subtitle,
  supportEmail: 'zuhairabs@gmail.com',
  supportPhone: '',
  supportHours: 'Mon–Fri, 9:00 AM – 5:00 PM',
  defaultAcademicYear: APP_BRAND.defaultAcademicYear,
  requestIdPrefix: APP_BRAND.requestPrefix,
  allowMembersWithoutClass: false,
  demoSeeded: false,
};

export async function getApplicationSettings(): Promise<ApplicationSettings> {
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.applicationSettings, SETTINGS_DOC_ID));
    if (!snap.exists()) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, id: snap.id, ...(snap.data() as Partial<ApplicationSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveApplicationSettings(
  patch: Partial<Omit<ApplicationSettings, 'id'>>,
): Promise<void> {
  const path = `${COLLECTIONS.applicationSettings}/${SETTINGS_DOC_ID}`;
  try {
    const existing = await getDoc(doc(db, COLLECTIONS.applicationSettings, SETTINGS_DOC_ID));
    const merged = stripUndefined({
      ...DEFAULT_SETTINGS,
      ...(existing.exists() ? existing.data() : {}),
      ...patch,
      updatedAt: serverTimestamp(),
      updatedBy: actorUid(),
    });
    delete merged.id;
    await setDoc(doc(db, COLLECTIONS.applicationSettings, SETTINGS_DOC_ID), merged);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// Class Categories (Dynamic)
// ============================================================================
export async function listClassCategories(activeOnly = false): Promise<ClassCategory[]> {
  const constraints: QueryConstraint[] = activeOnly ? [where('active', '==', true)] : [];
  const items = await fetchCollection<ClassCategory>(COLLECTIONS.classCategories, constraints, 100);
  return items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export async function createClassCategory(
  data: Omit<ClassCategory, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
): Promise<string> {
  try {
    const ref = await addDoc(
      collection(db, COLLECTIONS.classCategories),
      stripUndefined({
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.classCategories);
  }
}

export async function updateClassCategory(
  id: string,
  patch: Partial<Omit<ClassCategory, 'id'>>,
): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.classCategories, id),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.classCategories}/${id}`);
  }
}

export async function deleteClassCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTIONS.classCategories, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTIONS.classCategories}/${id}`);
  }
}

// ============================================================================
// Classes
// ============================================================================
export async function listClasses(activeOnly = false): Promise<ClassRecord[]> {
  const constraints: QueryConstraint[] = activeOnly ? [where('active', '==', true)] : [];
  const items = await fetchCollection<ClassRecord>(COLLECTIONS.classes, constraints, 200);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getClassById(id: string): Promise<ClassRecord | null> {
  if (!id) return null;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.classes, id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<ClassRecord, 'id'>) };
  } catch {
    return null;
  }
}

export async function createClassRecord(
  data: Omit<ClassRecord, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
): Promise<string> {
  try {
    const ref = await addDoc(
      collection(db, COLLECTIONS.classes),
      stripUndefined({
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.classes);
  }
}

export async function updateClassRecord(
  id: string,
  patch: Partial<Omit<ClassRecord, 'id'>>,
): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.classes, id),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.classes}/${id}`);
  }
}

export async function deleteClassRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTIONS.classes, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTIONS.classes}/${id}`);
  }
}

// ============================================================================
// Members
// ============================================================================
export async function listMembers(classId?: string): Promise<MemberRecord[]> {
  const constraints: QueryConstraint[] = classId ? [where('classId', '==', classId)] : [];
  const items = await fetchCollection<MemberRecord>(COLLECTIONS.members, constraints, 500);
  return items.sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function getMemberByUid(uid: string): Promise<MemberRecord | null> {
  const items = await fetchCollection<MemberRecord>(
    COLLECTIONS.members,
    [where('uid', '==', uid)],
    1,
  );
  return items[0] ?? null;
}

export async function createMemberRecord(
  data: Omit<MemberRecord, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
): Promise<string> {
  try {
    const ref = await addDoc(
      collection(db, COLLECTIONS.members),
      stripUndefined({
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.members);
  }
}

export async function updateMemberRecord(
  id: string,
  patch: Partial<Omit<MemberRecord, 'id'>>,
): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.members, id),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.members}/${id}`);
  }
}

export async function deleteMemberRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTIONS.members, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTIONS.members}/${id}`);
  }
}

// ============================================================================
// Syllabus Catalogue
// ============================================================================
export async function listSyllabuses(memberVisibleOnly = false): Promise<SyllabusRecord[]> {
  const constraints: QueryConstraint[] = memberVisibleOnly
    ? [where('publicationStatus', '==', 'published'), where('isVisibleToMembers', '==', true)]
    : [];
  const items = await fetchCollection<SyllabusRecord>(COLLECTIONS.syllabusCatalogue, constraints, 300);
  return items.sort((a, b) => a.title.localeCompare(b.title));
}

export async function createSyllabusRecord(
  data: Omit<SyllabusRecord, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
): Promise<string> {
  try {
    const ref = await addDoc(
      collection(db, COLLECTIONS.syllabusCatalogue),
      stripUndefined({
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.syllabusCatalogue);
  }
}

export async function updateSyllabusRecord(
  id: string,
  patch: Partial<Omit<SyllabusRecord, 'id'>>,
): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.syllabusCatalogue, id),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.syllabusCatalogue}/${id}`);
  }
}

export async function deleteSyllabusRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTIONS.syllabusCatalogue, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTIONS.syllabusCatalogue}/${id}`);
  }
}

export async function adjustSyllabusStock(id: string, stockQuantity: number): Promise<void> {
  const clamped = Math.max(0, Math.min(100000, Math.round(stockQuantity)));
  try {
    await updateDoc(doc(db, COLLECTIONS.syllabusCatalogue, id), {
      stockQuantity: clamped,
      updatedAt: serverTimestamp(),
      updatedBy: actorUid(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.syllabusCatalogue}/${id}`);
  }
}

// ============================================================================
// Syllabus Requests + Immutable Status History + Admin-Only Internal Notes
// ============================================================================
export async function listSyllabusRequests(memberUid?: string): Promise<SyllabusRequest[]> {
  const constraints: QueryConstraint[] = memberUid ? [where('memberUid', '==', memberUid)] : [];
  const items = await fetchCollection<SyllabusRequest>(COLLECTIONS.syllabusRequests, constraints, 400);
  return items.sort((a, b) => {
    const ta = getMillis(a.submittedAt || a.createdAt);
    const tb = getMillis(b.submittedAt || b.createdAt);
    return tb - ta;
  });
}

export async function getSyllabusRequestById(id: string): Promise<SyllabusRequest | null> {
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.syllabusRequests, id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<SyllabusRequest, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${COLLECTIONS.syllabusRequests}/${id}`);
  }
}

export async function submitSyllabusRequest(params: {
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
  requestScope?: RequestScope;
  classStudentCount?: number;
  requestedStudentNames?: string[];
  description: string;
  attachments: StoredFileMeta[];
  requestPrefix?: string;
}): Promise<{ id: string; requestId: string }> {
  const requestId = generateRequestReference(params.requestPrefix || APP_BRAND.requestPrefix);
  const reqRef = doc(collection(db, COLLECTIONS.syllabusRequests));
  const histRef = doc(collection(db, COLLECTIONS.requestStatusHistory));

  try {
    const batch = writeBatch(db);
    batch.set(
      reqRef,
      stripUndefined({
        requestId,
        memberDocId: params.memberDocId,
        memberId: params.memberId,
        memberUid: params.memberUid,
        memberName: params.memberName,
        classId: params.classId,
        className: params.className,
        classCategoryId: params.classCategoryId,
        classCategoryName: params.classCategoryName,
        syllabusCategory: params.syllabusCategory,
        syllabusId: params.syllabusId || '',
        syllabusTitle: params.syllabusTitle,
        subject: params.subject,
        language: params.language,
        level: params.level,
        academicYear: params.academicYear,
        quantity: params.quantity,
        quantitySupplied: 0,
        requestScope: params.requestScope || 'custom',
        classStudentCount: params.classStudentCount,
        requestedStudentNames: params.requestedStudentNames?.slice(0, 200),
        description: params.description,
        attachments: params.attachments,
        status: 'submitted' as RequestStatus,
        adminRemarks: '',
        submittedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );

    const scopeNote =
      params.requestScope === 'all_students'
        ? `Requested for all class students (${params.quantity} copies).`
        : params.requestScope === 'partial_students'
          ? `Partial class request (${params.quantity}${params.classStudentCount ? ` of ${params.classStudentCount}` : ''} students).`
          : `Syllabus request submitted (${params.quantity} ${params.quantity === 1 ? 'copy' : 'copies'}).`;

    batch.set(histRef, {
      requestDocId: reqRef.id,
      requestId,
      memberUid: params.memberUid,
      previousStatus: 'none',
      newStatus: 'submitted',
      changedBy: actorUid(),
      changedByName: params.memberName,
      remarks: scopeNote,
      timestamp: serverTimestamp(),
    });

    await batch.commit();
    return { id: reqRef.id, requestId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.syllabusRequests);
  }
}

export async function transitionRequestStatus(params: {
  request: SyllabusRequest;
  newStatus: RequestStatus;
  remarks: string;
  actorName: string;
  assignedAdminUid?: string;
  assignedAdminName?: string;
  syllabusId?: string;
  syllabusTitle?: string;
  isMemberCancel?: boolean;
}): Promise<void> {
  const { request, newStatus, remarks, actorName, isMemberCancel } = params;
  const reqRef = doc(db, COLLECTIONS.syllabusRequests, request.id);
  const histRef = doc(collection(db, COLLECTIONS.requestStatusHistory));

  try {
    const batch = writeBatch(db);
    if (isMemberCancel) {
      batch.update(reqRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      });
    } else {
      const updatePayload: Record<string, unknown> = {
        status: newStatus,
        adminRemarks: remarks,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      };
      if (params.assignedAdminUid !== undefined) {
        updatePayload.assignedAdminUid = params.assignedAdminUid;
        updatePayload.assignedAdminName = params.assignedAdminName || '';
      }
      if (params.syllabusId !== undefined) {
        updatePayload.syllabusId = params.syllabusId;
      }
      if (params.syllabusTitle !== undefined) {
        updatePayload.syllabusTitle = params.syllabusTitle;
      }
      if (newStatus === 'issued') {
        updatePayload.issuedAt = serverTimestamp();
      }
      if (newStatus === 'completed') {
        updatePayload.completedAt = serverTimestamp();
      }
      batch.update(reqRef, stripUndefined(updatePayload));
    }

    batch.set(histRef, {
      requestDocId: request.id,
      requestId: request.requestId,
      memberUid: request.memberUid,
      previousStatus: request.status,
      newStatus,
      changedBy: actorUid(),
      changedByName: actorName,
      remarks: remarks || `Status updated to ${newStatus.replace(/_/g, ' ')}.`,
      timestamp: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${COLLECTIONS.syllabusRequests}/${request.id}`,
    );
  }
}

export async function updateRequestAssignmentOrSyllabus(
  requestDocId: string,
  patch: Partial<
    Pick<
      SyllabusRequest,
      'assignedAdminUid' | 'assignedAdminName' | 'syllabusId' | 'syllabusTitle' | 'adminRemarks'
    >
  >,
): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.syllabusRequests, requestDocId),
      stripUndefined({
        ...patch,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      }),
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${COLLECTIONS.syllabusRequests}/${requestDocId}`,
    );
  }
}

export async function listRequestStatusHistory(
  requestDocId?: string,
  memberUid?: string,
): Promise<RequestStatusHistory[]> {
  const constraints: QueryConstraint[] = [];
  if (requestDocId) constraints.push(where('requestDocId', '==', requestDocId));
  if (memberUid) constraints.push(where('memberUid', '==', memberUid));
  const items = await fetchCollection<RequestStatusHistory>(
    COLLECTIONS.requestStatusHistory,
    constraints,
    100,
  );
  return items.sort((a, b) => getMillis(a.timestamp) - getMillis(b.timestamp));
}

// Strictly Admin-Only Internal Notes Subcollection
export async function listInternalNotes(requestDocId: string): Promise<InternalAdminNote[]> {
  const path = `${COLLECTIONS.syllabusRequests}/${requestDocId}/internalNotes`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...(d.data() as Omit<InternalAdminNote, 'id'>) }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addInternalNote(
  requestDocId: string,
  note: string,
  authorName: string,
): Promise<void> {
  const path = `${COLLECTIONS.syllabusRequests}/${requestDocId}/internalNotes`;
  try {
    await addDoc(collection(db, path), {
      note: note.trim(),
      createdBy: actorUid(),
      createdByName: authorName,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ============================================================================
// Syllabus Issuances (Individual & Class-Wide Atomic Batched Writes)
// ============================================================================
export async function listSyllabusIssuances(memberUid?: string): Promise<SyllabusIssuance[]> {
  const constraints: QueryConstraint[] = memberUid ? [where('memberUid', '==', memberUid)] : [];
  const items = await fetchCollection<SyllabusIssuance>(
    COLLECTIONS.syllabusIssuances,
    constraints,
    500,
  );
  return items.sort((a, b) => getMillis(b.issuedAt || b.createdAt) - getMillis(a.issuedAt || a.createdAt));
}

export async function checkDuplicateIssuance(
  memberUid: string,
  syllabusId: string,
  academicYear: string,
): Promise<SyllabusIssuance | null> {
  const items = await fetchCollection<SyllabusIssuance>(
    COLLECTIONS.syllabusIssuances,
    [where('memberUid', '==', memberUid), where('syllabusId', '==', syllabusId)],
    10,
  );
  return items.find((i) => i.academicYear === academicYear) ?? null;
}

export async function issueSyllabusForRequest(params: {
  request: SyllabusRequest;
  syllabus: SyllabusRecord;
  instructions: string;
  remarks: string;
  extraAttachments?: StoredFileMeta[];
  issuerName: string;
  supplyQuantity?: number;
}): Promise<{ issuanceId: string; status: RequestStatus; quantitySupplied: number }> {
  const { request, syllabus, instructions, remarks, extraAttachments = [], issuerName } = params;
  const issuanceRef = doc(collection(db, COLLECTIONS.syllabusIssuances));
  const reqRef = doc(db, COLLECTIONS.syllabusRequests, request.id);
  const histRef = doc(collection(db, COLLECTIONS.requestStatusHistory));
  const sylRef = doc(db, COLLECTIONS.syllabusCatalogue, syllabus.id);

  const prevSupplied = request.quantitySupplied ?? 0;
  const remaining = Math.max(1, request.quantity - prevSupplied);
  const qtyNow = Math.max(1, Math.min(5000, Math.round(params.supplyQuantity ?? remaining)));
  const newSupplied = Math.min(request.quantity, prevSupplied + qtyNow);
  const isPartial = newSupplied < request.quantity;
  const nextStatus: RequestStatus = isPartial ? 'partially_issued' : 'issued';
  const combinedAttachments = [...(syllabus.attachments || []), ...extraAttachments].slice(0, 15);

  try {
    const sylSnap = await getDoc(sylRef);
    const currentStock = sylSnap.exists()
      ? Number((sylSnap.data() as { stockQuantity?: number }).stockQuantity ?? syllabus.stockQuantity ?? 0)
      : Number(syllabus.stockQuantity ?? 0);
    const nextStock = Math.max(0, currentStock - qtyNow);

    const batch = writeBatch(db);
    batch.set(
      issuanceRef,
      stripUndefined({
        issuanceType: 'individual',
        requestDocId: request.id,
        requestId: request.requestId,
        memberDocId: request.memberDocId || request.memberId,
        memberUid: request.memberUid,
        memberId: request.memberId,
        memberName: request.memberName,
        classId: request.classId,
        className: request.className,
        classCategoryId: request.classCategoryId,
        classCategoryName: request.classCategoryName,
        syllabusId: syllabus.id,
        syllabusTitle: syllabus.title,
        syllabusCode: syllabus.code,
        subject: syllabus.subject,
        language: syllabus.language,
        level: syllabus.level,
        academicYear: request.academicYear || syllabus.academicYear,
        pdfDocument: syllabus.pdfDocument ?? null,
        attachments: combinedAttachments,
        instructions: instructions || syllabus.instructions || '',
        remarks:
          remarks ||
          (isPartial
            ? `Partial supply: ${qtyNow} copies (${newSupplied}/${request.quantity} supplied).`
            : `Issued ${qtyNow} copies (${newSupplied}/${request.quantity} complete).`),
        quantityIssued: qtyNow,
        isPartial,
        issuedAt: serverTimestamp(),
        issuedBy: actorUid(),
        issuedByName: issuerName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );

    const defaultAdminRemark = isPartial
      ? `Partial supply issued: ${qtyNow} copies (${newSupplied} of ${request.quantity} supplied; ${request.quantity - newSupplied} remaining).`
      : `Issued syllabus: ${syllabus.title} (${syllabus.code}) — ${newSupplied}/${request.quantity} copies.`;

    batch.update(reqRef, {
      status: nextStatus,
      quantitySupplied: newSupplied,
      syllabusId: syllabus.id,
      syllabusTitle: syllabus.title,
      adminRemarks: remarks || defaultAdminRemark,
      issuedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: actorUid(),
    });

    batch.set(histRef, {
      requestDocId: request.id,
      requestId: request.requestId,
      memberUid: request.memberUid,
      previousStatus: request.status,
      newStatus: nextStatus,
      changedBy: actorUid(),
      changedByName: issuerName,
      remarks:
        remarks ||
        (isPartial
          ? `Partial supply: issued ${qtyNow} copies (${newSupplied}/${request.quantity} supplied, ${request.quantity - newSupplied} remaining).`
          : `Issued ${qtyNow} copies (${newSupplied}/${request.quantity} supplied).`),
      timestamp: serverTimestamp(),
    });

    if (sylSnap.exists()) {
      batch.update(sylRef, {
        stockQuantity: nextStock,
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      });
    }

    await batch.commit();
    return { issuanceId: issuanceRef.id, status: nextStatus, quantitySupplied: newSupplied };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.syllabusIssuances);
  }
}

export async function issueSyllabusToClass(params: {
  classRecord: ClassRecord;
  members: MemberRecord[];
  syllabus: SyllabusRecord;
  instructions: string;
  remarks: string;
  issuerName: string;
  skipExistingUids?: Set<string>;
}): Promise<{ issuedCount: number; skippedCount: number }> {
  const {
    classRecord,
    members,
    syllabus,
    instructions,
    remarks,
    issuerName,
    skipExistingUids = new Set(),
  } = params;

  const activeMembers = members.filter((m) => m.status === 'active');
  const targets = activeMembers.filter((m) => !skipExistingUids.has(m.uid || m.id));
  const skippedCount = activeMembers.length - targets.length;

  if (targets.length === 0) {
    return { issuedCount: 0, skippedCount };
  }

  try {
    // Firestore batch limit is 500 writes; chunk safely at 400
    for (let i = 0; i < targets.length; i += 400) {
      const chunk = targets.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const m of chunk) {
        const ref = doc(collection(db, COLLECTIONS.syllabusIssuances));
        batch.set(
          ref,
          stripUndefined({
            issuanceType: 'class_wide',
            memberDocId: m.id,
            memberUid: m.uid || m.id,
            memberId: m.memberId,
            memberName: m.fullName,
            classId: classRecord.id,
            className: classRecord.name,
            classCategoryId: classRecord.categoryId,
            classCategoryName: classRecord.categoryName,
            syllabusId: syllabus.id,
            syllabusTitle: syllabus.title,
            syllabusCode: syllabus.code,
            subject: syllabus.subject,
            language: syllabus.language,
            level: syllabus.level,
            academicYear: classRecord.academicYear || syllabus.academicYear,
            pdfDocument: syllabus.pdfDocument ?? null,
            attachments: syllabus.attachments || [],
            instructions: instructions || syllabus.instructions || '',
            remarks: remarks || `Class-wide distribution to ${classRecord.name}.`,
            quantityIssued: 1,
            isPartial: false,
            issuedAt: serverTimestamp(),
            issuedBy: actorUid(),
            issuedByName: issuerName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: actorUid(),
            updatedBy: actorUid(),
          }),
        );
      }
      await batch.commit();
    }

    const sylRef = doc(db, COLLECTIONS.syllabusCatalogue, syllabus.id);
    const sylSnap = await getDoc(sylRef);
    if (sylSnap.exists()) {
      const currentStock = Number((sylSnap.data() as { stockQuantity?: number }).stockQuantity ?? 0);
      await updateDoc(sylRef, {
        stockQuantity: Math.max(0, currentStock - targets.length),
        updatedAt: serverTimestamp(),
        updatedBy: actorUid(),
      });
    }

    return { issuedCount: targets.length, skippedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.syllabusIssuances);
  }
}

// ============================================================================
// Help Guides, FAQs & Announcements
// ============================================================================
export async function listHelpGuides(publishedOnly = false): Promise<HelpGuide[]> {
  const constraints: QueryConstraint[] = publishedOnly
    ? [where('published', '==', true), where('archived', '==', false)]
    : [];
  const items = await fetchCollection<HelpGuide>(COLLECTIONS.helpGuides, constraints, 100);
  return items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export async function createHelpGuide(
  data: Omit<HelpGuide, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
): Promise<string> {
  try {
    const ref = await addDoc(
      collection(db, COLLECTIONS.helpGuides),
      stripUndefined({
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.helpGuides);
  }
}

export async function updateHelpGuide(id: string, patch: Partial<HelpGuide>): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.helpGuides, id),
      stripUndefined({ ...patch, updatedAt: serverTimestamp(), updatedBy: actorUid() }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.helpGuides}/${id}`);
  }
}

export async function deleteHelpGuide(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTIONS.helpGuides, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTIONS.helpGuides}/${id}`);
  }
}

export async function listFaqs(publishedOnly = false): Promise<FaqItem[]> {
  const constraints: QueryConstraint[] = publishedOnly ? [where('published', '==', true)] : [];
  const items = await fetchCollection<FaqItem>(COLLECTIONS.faqs, constraints, 100);
  return items.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

export async function createFaq(
  data: Omit<FaqItem, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
): Promise<string> {
  try {
    const ref = await addDoc(
      collection(db, COLLECTIONS.faqs),
      stripUndefined({
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.faqs);
  }
}

export async function updateFaq(id: string, patch: Partial<FaqItem>): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.faqs, id),
      stripUndefined({ ...patch, updatedAt: serverTimestamp(), updatedBy: actorUid() }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.faqs}/${id}`);
  }
}

export async function deleteFaq(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTIONS.faqs, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTIONS.faqs}/${id}`);
  }
}

export async function listAnnouncements(publishedOnly = false): Promise<Announcement[]> {
  const constraints: QueryConstraint[] = publishedOnly ? [where('published', '==', true)] : [];
  const items = await fetchCollection<Announcement>(COLLECTIONS.announcements, constraints, 50);
  return items.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
}

export async function createAnnouncement(
  data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
): Promise<string> {
  try {
    const ref = await addDoc(
      collection(db, COLLECTIONS.announcements),
      stripUndefined({
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actorUid(),
        updatedBy: actorUid(),
      }),
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTIONS.announcements);
  }
}

export async function updateAnnouncement(id: string, patch: Partial<Announcement>): Promise<void> {
  try {
    await updateDoc(
      doc(db, COLLECTIONS.announcements, id),
      stripUndefined({ ...patch, updatedAt: serverTimestamp(), updatedBy: actorUid() }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTIONS.announcements}/${id}`);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTIONS.announcements, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTIONS.announcements}/${id}`);
  }
}

// ============================================================================
// One-Click Demo Data Seeder & Cleaner (Strictly Tagged isDemo: true)
// ============================================================================
export async function seedDemoDataset(actorName: string): Promise<{ created: number }> {
  const uid = actorUid();
  const batch = writeBatch(db);
  const now = serverTimestamp();

  // 1. Dynamic Class Categories (IKP, IJP, IBP, Primary, Secondary, Advance)
  const categories = [
    { id: 'demo_cat_ikp', name: 'IKP', code: 'IKP', description: 'Islamic Kindergarten Programme — early childhood foundations.', displayOrder: 1 },
    { id: 'demo_cat_ijp', name: 'IJP', code: 'IJP', description: 'Islamic Junior Programme — foundational reading, duas, and stories.', displayOrder: 2 },
    { id: 'demo_cat_ibp', name: 'IBP', code: 'IBP', description: 'Islamic Basic Programme — core beliefs, worship, and ethics.', displayOrder: 3 },
    { id: 'demo_cat_pri', name: 'Primary', code: 'PRI', description: 'Primary level structured madrasa curriculum.', displayOrder: 4 },
    { id: 'demo_cat_sec', name: 'Secondary', code: 'SEC', description: 'Secondary youth curriculum covering jurisprudence and history.', displayOrder: 5 },
    { id: 'demo_cat_adv', name: 'Advance', code: 'ADV', description: 'Advanced seminary-oriented theology, tafsir, and texts.', displayOrder: 6 },
  ];
  for (const c of categories) {
    batch.set(doc(db, COLLECTIONS.classCategories, c.id), {
      name: c.name,
      code: c.code,
      description: c.description,
      displayOrder: c.displayOrder,
      active: true,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  // 2. Sample Classes
  const classes = [
    { id: 'demo_cls_ikp1', name: 'IKP Level 1 — Al-Noor', code: 'IKP-01', categoryId: 'demo_cat_ikp', categoryName: 'IKP', coordinatorName: 'Sr. Fatimah Rizvi', studentCount: 16, description: 'Introductory Quranic letters, short surahs, and Prophetic manners.' },
    { id: 'demo_cls_pri4', name: 'Primary Grade 4 — Al-Kauthar', code: 'PRI-04', categoryId: 'demo_cat_pri', categoryName: 'Primary', coordinatorName: 'Br. Hasan Abbas', studentCount: 24, description: 'Practical wudhu, salah rulings, and stories of the Ahlulbayt (AS).' },
    { id: 'demo_cls_sec2', name: 'Secondary Year 2 — Al-Mizan', code: 'SEC-02', categoryId: 'demo_cat_sec', categoryName: 'Secondary', coordinatorName: 'Br. Ali Raza Naqvi', studentCount: 18, description: 'Ja’fari Fiqh fundamentals, contemporary ethics, and early Islamic history.' },
    { id: 'demo_cls_adv1', name: 'Advance Seminar — Al-Hikmah', code: 'ADV-01', categoryId: 'demo_cat_adv', categoryName: 'Advance', coordinatorName: 'Sh. Zainab Al-Musawi', studentCount: 12, description: 'Thematic Tafsir, Nahjul Balagha selections, and Kalam studies.' },
  ];
  for (const { id: classId, ...classData } of classes) {
    batch.set(doc(db, COLLECTIONS.classes, classId), {
      ...classData,
      academicYear: '2026-2027',
      assignedAdminUid: uid,
      assignedAdminName: actorName,
      active: true,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  // 3. Sample Members (including link to current admin uid for seamless Role Preview)
  const members = [
    { id: 'demo_mem_1', uid, memberId: 'AIM-1001', fullName: `${actorName} (Preview)`, email: auth.currentUser?.email || 'preview@aimz6supply.org', mobile: '+1 555-0101', classId: 'demo_cls_sec2', className: 'Secondary Year 2 — Al-Mizan', classCategoryId: 'demo_cat_sec', classCategoryName: 'Secondary', joiningDate: '2026-09-01' },
    { id: 'demo_mem_2', uid: 'demo_uid_2', memberId: 'AIM-1002', fullName: 'Amina Jaffer', email: 'amina.jaffer@demo.aimz6.org', mobile: '+1 555-0102', classId: 'demo_cls_pri4', className: 'Primary Grade 4 — Al-Kauthar', classCategoryId: 'demo_cat_pri', classCategoryName: 'Primary', joiningDate: '2026-09-02' },
    { id: 'demo_mem_3', uid: 'demo_uid_3', memberId: 'AIM-1003', fullName: 'Kumail Zaidi', email: 'kumail.zaidi@demo.aimz6.org', mobile: '+1 555-0103', classId: 'demo_cls_adv1', className: 'Advance Seminar — Al-Hikmah', classCategoryId: 'demo_cat_adv', classCategoryName: 'Advance', joiningDate: '2026-09-05' },
    { id: 'demo_mem_4', uid: 'demo_uid_4', memberId: 'AIM-1004', fullName: 'Sakina Hemani', email: 'sakina.hemani@demo.aimz6.org', mobile: '+1 555-0104', classId: 'demo_cls_ikp1', className: 'IKP Level 1 — Al-Noor', classCategoryId: 'demo_cat_ikp', classCategoryName: 'IKP', joiningDate: '2026-09-08' },
  ];
  for (const { id: memberDocId, ...memberData } of members) {
    batch.set(doc(db, COLLECTIONS.members, memberDocId), {
      ...memberData,
      academicYear: '2026-2027',
      status: 'active',
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  // 4. Sample Published Syllabuses (using our bespoke generated covers)
  const syllabuses = [
    {
      id: 'demo_syl_fiqh',
      title: 'Foundations of Ja’fari Fiqh — Worship & Purity',
      code: 'FIQ-SEC-201',
      description: 'Comprehensive secondary module covering Taharah, Wudhu, Ghusl, Tayammum, and the rulings of daily Salah according to mainstream Twelver jurisprudence.',
      classCategoryId: 'demo_cat_sec',
      classCategoryName: 'Secondary',
      classId: 'demo_cls_sec2',
      className: 'Secondary Year 2 — Al-Mizan',
      subject: 'Fiqh (Jurisprudence)',
      language: 'English',
      level: 'Intermediate',
      academicYear: '2026-2027',
      syllabusType: 'Core Curriculum',
      topics: ['Introduction to Taqlid & Ijtihad', 'Rulings of Water & Purity', 'Step-by-Step Wudhu & Ghusl', 'Obligatory Acts of Salah', 'Common Doubts in Prayer'],
      learningObjectives: ['Explain the principles of juristic precaution and emulation.', 'Demonstrate accurate ritual purity and daily prayers.', 'Identify invalidators of prayer and corrective prostrations.'],
      instructions: 'Review one chapter per week before the Sunday seminar and complete the case-study exercises at the back of the booklet.',
      coverImage: { name: 'syllabus_cover_fiqh.jpg', url: ASSETS.covers.fiqh },
      stockQuantity: 45,
      lowStockThreshold: 10,
      publicationStatus: 'published',
      isVisibleToMembers: true,
    },
    {
      id: 'demo_syl_quran',
      title: 'Quranic Recitation & Thematic Tafsir — Juz Amma',
      code: 'QUR-PRI-104',
      description: 'Guided Tajweed drills paired with age-appropriate reflections on selected short chapters of the Holy Quran.',
      classCategoryId: 'demo_cat_pri',
      classCategoryName: 'Primary',
      classId: 'demo_cls_pri4',
      className: 'Primary Grade 4 — Al-Kauthar',
      subject: 'Quran & Tajweed',
      language: 'Bilingual (Arabic/English)',
      level: 'Beginner',
      academicYear: '2026-2027',
      syllabusType: 'Workbook',
      topics: ['Articulation Points (Makharij)', 'Rules of Noon Sakinah', 'Surah Al-Inshirah & Hope', 'Surah Al-Ma’un & Social Care', 'Surah Al-Kauthar & Gratitude'],
      learningObjectives: ['Recite assigned surahs with clear articulation.', 'Summarize key ethical lessons from each surah.'],
      instructions: 'Parents and teachers should initial the weekly recitation log at the end of each lesson.',
      coverImage: { name: 'syllabus_cover_quran.jpg', url: ASSETS.covers.quran },
      stockQuantity: 18,
      lowStockThreshold: 10,
      publicationStatus: 'published',
      isVisibleToMembers: true,
    },
    {
      id: 'demo_syl_hist',
      title: 'Seerah of the Ahlulbayt (AS) & Early Islamic History',
      code: 'TAR-ADV-301',
      description: 'Analytical readings in the leadership of the Holy Prophet (SAWW) and the Twelve Imams (AS), drawing from primary historical compilations.',
      classCategoryId: 'demo_cat_adv',
      classCategoryName: 'Advance',
      classId: 'demo_cls_adv1',
      className: 'Advance Seminar — Al-Hikmah',
      subject: 'Seerah of Ahlulbayt (AS)',
      language: 'Arabic',
      level: 'Advanced',
      academicYear: '2026-2027',
      syllabusType: 'Reference Reader',
      topics: ['The Event of Ghadir Khumm', 'Socio-Political Context of Imam Ali’s Caliphate', 'The Reformative Mission of Karbala', 'Intellectual Revival of Imam al-Baqir & Imam al-Sadiq (AS)'],
      learningObjectives: ['Critically compare historical sources on key turning points.', 'Articulate the continuity of spiritual and social guidance across the Imamate.'],
      instructions: 'Prepare a 500-word reflection note prior to each bi-weekly seminar.',
      coverImage: { name: 'syllabus_cover_history.jpg', url: ASSETS.covers.history },
      stockQuantity: 6,
      lowStockThreshold: 10,
      publicationStatus: 'published',
      isVisibleToMembers: true,
    },
    {
      id: 'demo_syl_akhlaq',
      title: 'Little Hearts Akhlaq & Daily Duas',
      code: 'AKH-IKP-010',
      description: 'Gentle illustrated stories introducing honesty, kindness to parents, sharing, and short daily remembrances.',
      classCategoryId: 'demo_cat_ikp',
      classCategoryName: 'IKP',
      classId: 'demo_cls_ikp1',
      className: 'IKP Level 1 — Al-Noor',
      subject: 'Akhlaq (Ethics & Morality)',
      language: 'Urdu',
      level: 'Foundation',
      academicYear: '2026-2027',
      syllabusType: 'Teacher Guide',
      topics: ['Saying Bismillah & Alhamdulillah', 'Respecting Parents & Elders', 'Truthfulness in Speech', 'Loving Allah’s Creation'],
      learningObjectives: ['Memorize 6 everyday duas with simple meanings.', 'Practice polite greetings in class.'],
      instructions: 'Designed for interactive circle-time storytelling.',
      coverImage: { name: 'syllabus_cover_history.jpg', url: ASSETS.covers.history },
      stockQuantity: 30,
      lowStockThreshold: 10,
      publicationStatus: 'draft',
      isVisibleToMembers: false,
    },
  ];
  for (const { id: syllabusId, ...syllabusData } of syllabuses) {
    batch.set(doc(db, COLLECTIONS.syllabusCatalogue, syllabusId), {
      ...syllabusData,
      pdfDocument: null,
      attachments: [],
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  // 5. Sample Syllabus Requests spanning statuses & dates for real Recharts analytics
  const makeDate = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000);
  const requests = [
    { id: 'demo_req_1', requestId: 'REQ-2026-DM01', memberDocId: 'demo_mem_1', memberId: 'AIM-1001', memberUid: uid, memberName: `${actorName} (Preview)`, classId: 'demo_cls_sec2', className: 'Secondary Year 2 — Al-Mizan', classCategoryId: 'demo_cat_sec', classCategoryName: 'Secondary', syllabusCategory: 'Secondary', syllabusId: 'demo_syl_fiqh', syllabusTitle: 'Foundations of Ja’fari Fiqh — Worship & Purity', subject: 'Fiqh (Jurisprudence)', language: 'English', level: 'Intermediate', quantity: 18, quantitySupplied: 18, requestScope: 'all_students' as RequestScope, classStudentCount: 18, status: 'issued' as RequestStatus, adminRemarks: 'Approved and issued for Term 1 distribution.', daysAgo: 42 },
    { id: 'demo_req_2', requestId: 'REQ-2026-DM02', memberDocId: 'demo_mem_2', memberId: 'AIM-1002', memberUid: 'demo_uid_2', memberName: 'Amina Jaffer', classId: 'demo_cls_pri4', className: 'Primary Grade 4 — Al-Kauthar', classCategoryId: 'demo_cat_pri', classCategoryName: 'Primary', syllabusCategory: 'Primary', syllabusId: 'demo_syl_quran', syllabusTitle: 'Quranic Recitation & Thematic Tafsir — Juz Amma', subject: 'Quran & Tajweed', language: 'Bilingual (Arabic/English)', level: 'Beginner', quantity: 24, quantitySupplied: 12, requestScope: 'all_students' as RequestScope, classStudentCount: 24, status: 'partially_issued' as RequestStatus, adminRemarks: 'Partial supply: 12 of 24 copies issued; remaining 12 awaiting next print batch.', daysAgo: 18 },
    { id: 'demo_req_3', requestId: 'REQ-2026-DM03', memberDocId: 'demo_mem_3', memberId: 'AIM-1003', memberUid: 'demo_uid_3', memberName: 'Kumail Zaidi', classId: 'demo_cls_adv1', className: 'Advance Seminar — Al-Hikmah', classCategoryId: 'demo_cat_adv', classCategoryName: 'Advance', syllabusCategory: 'Advance', syllabusId: 'demo_syl_hist', syllabusTitle: 'Seerah of the Ahlulbayt (AS) & Early Islamic History', subject: 'Seerah of Ahlulbayt (AS)', language: 'Arabic', level: 'Advanced', quantity: 8, quantitySupplied: 0, requestScope: 'partial_students' as RequestScope, classStudentCount: 12, status: 'under_review' as RequestStatus, adminRemarks: 'Confirming Arabic edition stock (6 in stock, 2 additional needed).', daysAgo: 9 },
    { id: 'demo_req_4', requestId: 'REQ-2026-DM04', memberDocId: 'demo_mem_1', memberId: 'AIM-1001', memberUid: uid, memberName: `${actorName} (Preview)`, classId: 'demo_cls_sec2', className: 'Secondary Year 2 — Al-Mizan', classCategoryId: 'demo_cat_sec', classCategoryName: 'Secondary', syllabusCategory: 'Secondary', syllabusId: '', syllabusTitle: 'Contemporary Youth Ethics & Digital Manners', subject: 'Akhlaq (Ethics & Morality)', language: 'English', level: 'Intermediate', quantity: 10, quantitySupplied: 0, requestScope: 'partial_students' as RequestScope, classStudentCount: 18, status: 'submitted' as RequestStatus, adminRemarks: '', daysAgo: 2 },
    { id: 'demo_req_5', requestId: 'REQ-2026-DM05', memberDocId: 'demo_mem_4', memberId: 'AIM-1004', memberUid: 'demo_uid_4', memberName: 'Sakina Hemani', classId: 'demo_cls_ikp1', className: 'IKP Level 1 — Al-Noor', classCategoryId: 'demo_cat_ikp', classCategoryName: 'IKP', syllabusCategory: 'IKP', syllabusId: 'demo_syl_akhlaq', syllabusTitle: 'Little Hearts Akhlaq & Daily Duas', subject: 'Akhlaq (Ethics & Morality)', language: 'Urdu', level: 'Foundation', quantity: 16, quantitySupplied: 0, requestScope: 'all_students' as RequestScope, classStudentCount: 16, status: 'in_preparation' as RequestStatus, adminRemarks: 'Finalizing Urdu proofreading.', daysAgo: 26 },
  ];
  const existingHistorySnaps = await Promise.all(
    requests.map((r) =>
      getDoc(doc(db, COLLECTIONS.requestStatusHistory, `demo_hist_${r.id}_1`)),
    ),
  );
  for (const [idx, r] of requests.entries()) {
    const dt = makeDate(r.daysAgo);
    batch.set(doc(db, COLLECTIONS.syllabusRequests, r.id), {
      requestId: r.requestId,
      memberDocId: r.memberDocId,
      memberId: r.memberId,
      memberUid: r.memberUid,
      memberName: r.memberName,
      classId: r.classId,
      className: r.className,
      classCategoryId: r.classCategoryId,
      classCategoryName: r.classCategoryName,
      syllabusCategory: r.syllabusCategory,
      syllabusId: r.syllabusId,
      syllabusTitle: r.syllabusTitle,
      subject: r.subject,
      language: r.language,
      level: r.level,
      academicYear: '2026-2027',
      quantity: r.quantity,
      quantitySupplied: r.quantitySupplied,
      requestScope: r.requestScope,
      classStudentCount: r.classStudentCount,
      description: 'Requested for upcoming academic term sessions.',
      attachments: [],
      status: r.status,
      assignedAdminUid: uid,
      assignedAdminName: actorName,
      adminRemarks: r.adminRemarks,
      submittedAt: dt,
      ...(r.status === 'issued' ? { issuedAt: makeDate(r.daysAgo - 5) } : {}),
      isDemo: true,
      createdAt: dt,
      updatedAt: now,
      createdBy: r.memberUid,
      updatedBy: uid,
    });

    if (!existingHistorySnaps[idx]?.exists()) {
      batch.set(doc(db, COLLECTIONS.requestStatusHistory, `demo_hist_${r.id}_1`), {
        requestDocId: r.id,
        requestId: r.requestId,
        memberUid: r.memberUid,
        previousStatus: 'none',
        newStatus: 'submitted',
        changedBy: uid,
        changedByName: r.memberName,
        remarks: 'Request submitted.',
        timestamp: dt,
        isDemo: true,
      });
    }
  }

  // 6. Sample Issued Syllabus for the preview user & one peer
  batch.set(doc(db, COLLECTIONS.syllabusIssuances, 'demo_iss_1'), {
    issuanceType: 'individual',
    requestDocId: 'demo_req_1',
    requestId: 'REQ-2026-DM01',
    memberDocId: 'demo_mem_1',
    memberUid: uid,
    memberId: 'AIM-1001',
    memberName: `${actorName} (Preview)`,
    classId: 'demo_cls_sec2',
    className: 'Secondary Year 2 — Al-Mizan',
    classCategoryId: 'demo_cat_sec',
    classCategoryName: 'Secondary',
    syllabusId: 'demo_syl_fiqh',
    syllabusTitle: 'Foundations of Ja’fari Fiqh — Worship & Purity',
    syllabusCode: 'FIQ-SEC-201',
    subject: 'Fiqh (Jurisprudence)',
    language: 'English',
    level: 'Intermediate',
    academicYear: '2026-2027',
    pdfDocument: null,
    attachments: [],
    instructions: 'Review one chapter per week before the Sunday seminar.',
    remarks: 'Issued for Term 1.',
    quantityIssued: 18,
    isPartial: false,
    issuedAt: makeDate(37),
    issuedBy: uid,
    issuedByName: actorName,
    isDemo: true,
    createdAt: makeDate(37),
    updatedAt: now,
    createdBy: uid,
    updatedBy: uid,
  });

  batch.set(doc(db, COLLECTIONS.syllabusIssuances, 'demo_iss_2'), {
    issuanceType: 'class_wide',
    memberDocId: 'demo_mem_2',
    memberUid: 'demo_uid_2',
    memberId: 'AIM-1002',
    memberName: 'Amina Jaffer',
    classId: 'demo_cls_pri4',
    className: 'Primary Grade 4 — Al-Kauthar',
    classCategoryId: 'demo_cat_pri',
    classCategoryName: 'Primary',
    syllabusId: 'demo_syl_quran',
    syllabusTitle: 'Quranic Recitation & Thematic Tafsir — Juz Amma',
    syllabusCode: 'QUR-PRI-104',
    subject: 'Quran & Tajweed',
    language: 'Bilingual (Arabic/English)',
    level: 'Beginner',
    academicYear: '2026-2027',
    pdfDocument: null,
    attachments: [],
    instructions: 'Complete weekly recitation sheet with parent signature.',
    remarks: 'Partial supply: Batch 1 (12 of 24 copies).',
    quantityIssued: 12,
    isPartial: true,
    issuedAt: makeDate(14),
    issuedBy: uid,
    issuedByName: actorName,
    isDemo: true,
    createdAt: makeDate(14),
    updatedAt: now,
    createdBy: uid,
    updatedBy: uid,
  });

  // 7. Help Guides, FAQs & Announcements
  const guides = [
    { id: 'demo_guide_1', title: 'Getting Started with AIM Z6 Supply', category: 'Getting Started', summary: 'Overview of your member portal, profile, and navigation.', content: 'Welcome to AIM Z6 Supply. Your administrator has registered your profile and assigned your active class.\n\nFrom your dashboard you can check request summaries, read important notices, submit new syllabus requests, and download all issued PDFs.', displayOrder: 1 },
    { id: 'demo_guide_2', title: 'How to Request a Syllabus', category: 'How to Request a Syllabus', summary: 'Step-by-step walkthrough for submitting a new request.', content: '1. Open "Request Syllabus" from the sidebar or mobile navigation.\n2. Verify your auto-filled name, member ID, and class.\n3. Choose a catalogue syllabus or enter a custom subject/topic.\n4. Select the required language, level, academic year, and quantity.\n5. Attach any supporting file if needed, review the summary screen, and submit.', displayOrder: 2 },
    { id: 'demo_guide_3', title: 'Tracking Request Progress & Timelines', category: 'How to Track Requests', summary: 'Understand each of the 10 syllabus request statuses.', content: 'Every request moves through a transparent lifecycle: Submitted → Under Review → Approved → In Preparation → Ready to Issue → Issued → Completed.\n\nClick any request in "My Requests" to view the timestamped timeline and public administrator remarks. You may cancel a request while it is still Submitted or Awaiting Information.', displayOrder: 3 },
  ];
  for (const { id: guideId, ...guideData } of guides) {
    batch.set(doc(db, COLLECTIONS.helpGuides, guideId), {
      ...guideData,
      image: null,
      attachment: null,
      published: true,
      archived: false,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  const faqs = [
    { id: 'demo_faq_1', question: 'How long does it take for a syllabus request to be approved?', answer: 'Most requests are reviewed by your assigned administrator within 2 to 4 working days. You can check the live status timeline inside My Requests.', category: 'Requests', displayOrder: 1 },
    { id: 'demo_faq_2', question: 'Can I cancel a request after submitting it?', answer: 'Yes, you can cancel a request while its status is "Submitted" or "Awaiting Information". Once it enters review or preparation, please contact your administrator.', category: 'Requests', displayOrder: 2 },
    { id: 'demo_faq_3', question: 'Where do I download my issued syllabus PDFs?', answer: 'All approved and issued syllabuses appear automatically under "My Syllabuses" with inline preview and direct download buttons.', category: 'Issued Syllabuses', displayOrder: 3 },
  ];
  for (const { id: faqId, ...faqData } of faqs) {
    batch.set(doc(db, COLLECTIONS.faqs, faqId), {
      ...faqData,
      published: true,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      createdBy: uid,
      updatedBy: uid,
    });
  }

  batch.set(doc(db, COLLECTIONS.announcements, 'demo_ann_1'), {
    title: '2026–2027 Term 1 Syllabus Requests Now Open',
    message: 'Class coordinators and members are kindly requested to submit Term 1 syllabus requirements by the end of the month so printing and digital distribution stay on schedule.',
    priority: 'important',
    published: true,
    expiresAt: '2027-01-31',
    isDemo: true,
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
    updatedBy: uid,
  });

  const existingSettingsSnap = await getDoc(
    doc(db, COLLECTIONS.applicationSettings, SETTINGS_DOC_ID),
  );
  const { id: _settingsId, ...defaultSettingsData } = DEFAULT_SETTINGS;
  void _settingsId;
  const settingsPayload = stripUndefined({
    ...defaultSettingsData,
    ...(existingSettingsSnap.exists() ? existingSettingsSnap.data() : {}),
    demoSeeded: true,
    updatedAt: now,
    updatedBy: uid,
  });
  delete settingsPayload.id;
  batch.set(doc(db, COLLECTIONS.applicationSettings, SETTINGS_DOC_ID), settingsPayload);

  try {
    await batch.commit();
    return { created: 33 };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed_batch');
  }
}

export async function clearDemoDataset(): Promise<{ deleted: number }> {
  const cols = [
    COLLECTIONS.classCategories,
    COLLECTIONS.classes,
    COLLECTIONS.members,
    COLLECTIONS.syllabusCatalogue,
    COLLECTIONS.syllabusRequests,
    COLLECTIONS.requestStatusHistory,
    COLLECTIONS.syllabusIssuances,
    COLLECTIONS.helpGuides,
    COLLECTIONS.faqs,
    COLLECTIONS.announcements,
  ];

  let deleted = 0;
  try {
    for (const colName of cols) {
      const snap = await getDocs(
        query(collection(db, colName), where('isDemo', '==', true), limit(400)),
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        deleted += snap.size;
      }
    }
    await saveApplicationSettings({ demoSeeded: false });
    return { deleted };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'demo_clear_batch');
  }
}

function getMillis(value: unknown): number {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && value !== null && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
    return (value as { seconds: number }).seconds * 1000;
  }
  const parsed = new Date(String(value)).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}
