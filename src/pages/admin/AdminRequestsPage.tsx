import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Search,
  RotateCcw,
  Eye,
  Send,
  Plus,
  Lock,
  Loader2,
  Inbox,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import {
  listSyllabusRequests,
  listClassCategories,
  listClasses,
  listSyllabuses,
  listUsers,
  listRequestStatusHistory,
  listInternalNotes,
  addInternalNote,
  transitionRequestStatus,
  updateRequestAssignmentOrSyllabus,
  createSyllabusRecord,
  checkDuplicateIssuance,
  issueSyllabusForRequest,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import {
  ACADEMIC_YEARS,
  SYLLABUS_LANGUAGES,
  SYLLABUS_TYPES,
} from '../../constants/assets';
import { formatDate, formatDateTime, toDate } from '../../lib/utils';
import {
  REQUEST_STATUS_META,
  VALID_STATUS_TRANSITIONS,
  type AppUser,
  type ClassCategory,
  type ClassRecord,
  type InternalAdminNote,
  type RequestStatus,
  type RequestStatusHistory,
  type SyllabusRecord,
  type SyllabusRequest,
} from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { RequestTimeline } from '../../components/common/RequestTimeline';
import { Card } from '../../components/ui/card';
import { Input, Textarea } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../components/ui/dialog';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '../../components/ui/alert-dialog';
import {
  Label,
  Progress,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  RequestStatusLabel,
  EmptyState,
  Skeleton,
} from '../../components/ui/primitives';

export function AdminRequestsPage() {
  const { appUser } = useAuth();
  const [requests, setRequests] = useState<SyllabusRequest[]>([]);
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [syllabuses, setSyllabuses] = useState<SyllabusRecord[]>([]);
  const [admins, setAdmins] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);

  // 7-facet filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDateStr, setToDateStr] = useState('');

  // Selected request drawer/dialog
  const [selected, setSelected] = useState<SyllabusRequest | null>(null);
  const [history, setHistory] = useState<RequestStatusHistory[]>([]);
  const [internalNotes, setInternalNotes] = useState<InternalAdminNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Status transition form
  const [nextStatus, setNextStatus] = useState<RequestStatus | ''>('');
  const [publicRemarks, setPublicRemarks] = useState('');
  const [assignedAdminUid, setAssignedAdminUid] = useState('');
  const [linkedSyllabusId, setLinkedSyllabusId] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Inline create syllabus while processing request
  const [showCreateSyllabus, setShowCreateSyllabus] = useState(false);
  const [newSylCode, setNewSylCode] = useState('');
  const [newSylTitle, setNewSylTitle] = useState('');
  const [newSylType, setNewSylType] = useState<string>(SYLLABUS_TYPES[0]);
  const [creatingSyl, setCreatingSyl] = useState(false);

  // Issue / Partial Supply Syllabus modal & duplicate override
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueInstructions, setIssueInstructions] = useState('');
  const [issueRemarks, setIssueRemarks] = useState('');
  const [supplyQuantity, setSupplyQuantity] = useState<number>(1);
  const [issuing, setIssuing] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [reqs, cats, cls, sylls, usrs] = await Promise.all([
        listSyllabusRequests(),
        listClassCategories(),
        listClasses(),
        listSyllabuses(),
        listUsers(),
      ]);
      setRequests(reqs);
      setCategories(cats);
      setClasses(cls);
      setSyllabuses(sylls);
      setAdmins(usrs.filter((u) => u.active && (u.role === 'super_admin' || u.role === 'app_admin')));
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openRequest = async (req: SyllabusRequest) => {
    setSelected(req);
    setPublicRemarks(req.adminRemarks || '');
    setAssignedAdminUid(req.assignedAdminUid || '');
    setLinkedSyllabusId(req.syllabusId || '');
    const allowed = VALID_STATUS_TRANSITIONS[req.status] || [];
    setNextStatus(allowed[0] || '');
    setShowCreateSyllabus(false);
    setNewSylTitle(req.syllabusTitle);
    setNewSylCode(`SYL-${Date.now().toString().slice(-4)}`);

    const [hist, notes] = await Promise.all([
      listRequestStatusHistory(req.id).catch(() => []),
      listInternalNotes(req.id).catch(() => []),
    ]);
    setHistory(hist);
    setInternalNotes(notes);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCatFilter('all');
    setClassFilter('all');
    setLangFilter('all');
    setYearFilter('all');
    setFromDate('');
    setToDateStr('');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toMs = toDateStr ? new Date(`${toDateStr}T23:59:59`).getTime() : null;

    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (catFilter !== 'all' && r.classCategoryId !== catFilter) return false;
      if (classFilter !== 'all' && r.classId !== classFilter) return false;
      if (langFilter !== 'all' && r.language !== langFilter) return false;
      if (yearFilter !== 'all' && r.academicYear !== yearFilter) return false;
      const d = toDate(r.submittedAt || r.createdAt)?.getTime() ?? null;
      if (fromMs && d && d < fromMs) return false;
      if (toMs && d && d > toMs) return false;
      if (!q) return true;
      return (
        r.requestId.toLowerCase().includes(q) ||
        r.memberName.toLowerCase().includes(q) ||
        r.memberId.toLowerCase().includes(q) ||
        r.syllabusTitle.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q)
      );
    });
  }, [requests, search, statusFilter, catFilter, classFilter, langFilter, yearFilter, fromDate, toDateStr]);

  const selectableSyllabuses = useMemo(
    () => syllabuses.filter((s) => s.publicationStatus !== 'archived'),
    [syllabuses],
  );

  const handleSaveAssignment = async () => {
    if (!selected) return;
    const adminObj = admins.find((a) => a.uid === assignedAdminUid);
    const sylObj = syllabuses.find((s) => s.id === linkedSyllabusId);
    try {
      await updateRequestAssignmentOrSyllabus(selected.id, {
        assignedAdminUid: assignedAdminUid || '',
        assignedAdminName: adminObj?.displayName || '',
        syllabusId: linkedSyllabusId || '',
        syllabusTitle: sylObj ? sylObj.title : selected.syllabusTitle,
      });
      toast.success('Assignment and linked syllabus saved.');
      const updated: SyllabusRequest = {
        ...selected,
        assignedAdminUid: assignedAdminUid || '',
        assignedAdminName: adminObj?.displayName || '',
        syllabusId: linkedSyllabusId || '',
        syllabusTitle: sylObj ? sylObj.title : selected.syllabusTitle,
      };
      setSelected(updated);
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const handleTransitionStatus = async () => {
    if (!selected || !nextStatus || !appUser) return;
    if (nextStatus === 'issued' || nextStatus === 'partially_issued') {
      openIssueModal(nextStatus === 'partially_issued');
      return;
    }
    setUpdatingStatus(true);
    try {
      const adminObj = admins.find((a) => a.uid === assignedAdminUid);
      const sylObj = syllabuses.find((s) => s.id === linkedSyllabusId);
      await transitionRequestStatus({
        request: selected,
        newStatus: nextStatus,
        remarks: publicRemarks.trim(),
        actorName: appUser.displayName,
        assignedAdminUid: assignedAdminUid || undefined,
        assignedAdminName: adminObj?.displayName || undefined,
        syllabusId: linkedSyllabusId || undefined,
        syllabusTitle: sylObj?.title || undefined,
      });
      toast.success(`Request ${selected.requestId} moved to ${REQUEST_STATUS_META[nextStatus].label}.`);
      await load();
      const refreshed = {
        ...selected,
        status: nextStatus,
        adminRemarks: publicRemarks.trim(),
        assignedAdminUid: assignedAdminUid || selected.assignedAdminUid,
        assignedAdminName: adminObj?.displayName || selected.assignedAdminName,
        syllabusId: linkedSyllabusId || selected.syllabusId,
        syllabusTitle: sylObj?.title || selected.syllabusTitle,
      };
      setSelected(refreshed);
      const allowed = VALID_STATUS_TRANSITIONS[nextStatus] || [];
      setNextStatus(allowed[0] || '');
      const hist = await listRequestStatusHistory(selected.id).catch(() => []);
      setHistory(hist);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCreateInlineSyllabus = async () => {
    if (!selected) return;
    if (!newSylTitle.trim() || !newSylCode.trim()) {
      toast.error('Enter both syllabus code and title.');
      return;
    }
    setCreatingSyl(true);
    try {
      const newId = await createSyllabusRecord({
        title: newSylTitle.trim(),
        code: newSylCode.trim().toUpperCase(),
        description: selected.description || `Created while processing ${selected.requestId}.`,
        classCategoryId: selected.classCategoryId || '',
        classCategoryName: selected.classCategoryName || selected.syllabusCategory,
        classId: selected.classId || '',
        className: selected.className || '',
        subject: selected.subject,
        language: selected.language,
        level: selected.level,
        academicYear: selected.academicYear,
        syllabusType: newSylType,
        topics: [],
        learningObjectives: [],
        instructions: '',
        coverImage: null,
        pdfDocument: null,
        attachments: [],
        isVisibleToMembers: true,
        publicationStatus: 'published',
      });
      const updatedSylls = await listSyllabuses();
      setSyllabuses(updatedSylls);
      setLinkedSyllabusId(newId);
      setShowCreateSyllabus(false);
      await updateRequestAssignmentOrSyllabus(selected.id, {
        syllabusId: newId,
        syllabusTitle: newSylTitle.trim(),
      });
      toast.success(`Syllabus ${newSylCode.toUpperCase()} created and linked to request.`);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setCreatingSyl(false);
    }
  };

  const handleAddInternalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !newNote.trim() || !appUser) return;
    setSavingNote(true);
    try {
      await addInternalNote(selected.id, newNote.trim(), appUser.displayName);
      setNewNote('');
      const notes = await listInternalNotes(selected.id);
      setInternalNotes(notes);
      toast.success('Internal admin note added.');
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSavingNote(false);
    }
  };

  const openIssueModal = (preferPartial = false) => {
    if (!selected) return;
    const syl = syllabuses.find((s) => s.id === (linkedSyllabusId || selected.syllabusId));
    const alreadySupplied = selected.quantitySupplied ?? 0;
    const remaining = Math.max(1, selected.quantity - alreadySupplied);
    const availableStock = syl?.stockQuantity;
    const defaultQty =
      preferPartial && remaining > 1
        ? Math.max(1, Math.floor(remaining / 2))
        : typeof availableStock === 'number' && availableStock > 0 && availableStock < remaining
          ? availableStock
          : remaining;
    setSupplyQuantity(defaultQty);
    setIssueInstructions(syl?.instructions || '');
    setIssueRemarks(
      defaultQty < remaining
        ? `Partial supply: ${defaultQty} copies (${alreadySupplied + defaultQty}/${selected.quantity} supplied).`
        : publicRemarks || `Issued for ${selected.academicYear}.`,
    );
    setIssueOpen(true);
  };

  const executeIssuance = async (forceOverride = false) => {
    if (!selected || !appUser) return;
    const targetSylId = linkedSyllabusId || selected.syllabusId;
    const syl = syllabuses.find((s) => s.id === targetSylId);
    if (!syl) {
      toast.error('Please link or create a syllabus before issuing.');
      return;
    }

    const qtyToSupply = Math.max(1, Math.round(supplyQuantity || 1));

    setIssuing(true);
    try {
      if (!forceOverride && (selected.quantitySupplied ?? 0) === 0) {
        const dup = await checkDuplicateIssuance(
          selected.memberUid,
          syl.id,
          selected.academicYear || syl.academicYear,
        );
        if (dup) {
          setIssuing(false);
          setDuplicateWarning(true);
          return;
        }
      }

      const res = await issueSyllabusForRequest({
        request: selected,
        syllabus: syl,
        instructions: issueInstructions.trim(),
        remarks: issueRemarks.trim(),
        issuerName: appUser.displayName,
        supplyQuantity: qtyToSupply,
      });

      toast.success(
        res.status === 'partially_issued'
          ? `Partial supply recorded: ${qtyToSupply} copies issued (${res.quantitySupplied}/${selected.quantity} total).`
          : `Issued "${syl.title}" (${res.quantitySupplied}/${selected.quantity} copies) to ${selected.memberName}.`,
      );
      setDuplicateWarning(false);
      setIssueOpen(false);
      setSelected(null);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setIssuing(false);
    }
  };

  const allowedNext = selected ? VALID_STATUS_TRANSITIONS[selected.status] || [] : [];

  return (
    <PageWrapper
      title="Syllabus Request Management"
      description="Review incoming member requests, assign administrators, link or create syllabuses, record internal notes, and issue approved materials."
    >
      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#807873]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search request ID, member name/ID, syllabus, subject, or class…"
              className="pl-9"
            />
          </div>
          <Button variant="outline" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {(Object.keys(REQUEST_STATUS_META) as RequestStatus[]).map((st) => (
                <SelectItem key={st} value={st}>{REQUEST_STATUS_META[st].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger><SelectValue placeholder="Class" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={langFilter} onValueChange={setLangFilter}>
            <SelectTrigger><SelectValue placeholder="Language" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Languages</SelectItem>
              {SYLLABUS_LANGUAGES.map((l) => (
                <SelectItem key={l} value={l}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger><SelectValue placeholder="Year" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {ACADEMIC_YEARS.map((y) => (
                <SelectItem key={y} value={y}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            title="Submitted from date"
            className="text-xs"
          />
          <Input
            type="date"
            value={toDateStr}
            onChange={(e) => setToDateStr(e.target.value)}
            title="Submitted to date"
            className="text-xs"
          />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="No requests match your filters"
          description="Incoming member syllabus requests will appear here for review and issuance."
          action={<Button variant="outline" onClick={resetFilters}>Clear Filters</Button>}
        />
      ) : (
        <>
          {/* Desktop 12-column Management Table */}
          <Card className="hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 font-medium text-[#584640]">
                  <tr>
                    <th className="px-3 py-3">Request ID</th>
                    <th className="px-3 py-3">Member Name</th>
                    <th className="px-3 py-3">Member ID</th>
                    <th className="px-3 py-3">Class</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Syllabus</th>
                    <th className="px-3 py-3">Supply Qty</th>
                    <th className="px-3 py-3">Language</th>
                    <th className="px-3 py-3">Submitted</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Assigned Admin</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E0D8]">
                  {filtered.map((req) => (
                    <tr key={req.id} className="hover:bg-[#FBF8F5]">
                      <td className="px-3 py-2.5 font-medium text-[#314F6A] tabular-nums whitespace-nowrap">
                        {req.requestId}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#302A27] whitespace-nowrap">
                        {req.memberName}
                      </td>
                      <td className="px-3 py-2.5 text-[#6E655F] tabular-nums whitespace-nowrap">
                        {req.memberId}
                      </td>
                      <td className="px-3 py-2.5 text-[#584640] max-w-[140px] truncate">
                        {req.className || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-[#6E655F] whitespace-nowrap">
                        {req.classCategoryName || req.syllabusCategory}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#302A27] max-w-[180px] truncate">
                        {req.syllabusTitle}
                      </td>
                      <td className="px-3 py-2.5 text-[#584640] tabular-nums whitespace-nowrap">
                        <span className="font-semibold">
                          {req.quantitySupplied ?? (req.status === 'issued' || req.status === 'completed' ? req.quantity : 0)}
                          /{req.quantity}
                        </span>
                        {req.requestScope === 'all_students' && (
                          <span className="ml-1 text-[10px] text-[#7E655D]">(All)</span>
                        )}
                        {req.requestScope === 'partial_students' && (
                          <span className="ml-1 text-[10px] text-[#577A98]">(Partial)</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[#6E655F] whitespace-nowrap">
                        {req.language}
                      </td>
                      <td className="px-3 py-2.5 text-[#6E655F] tabular-nums whitespace-nowrap">
                        {formatDate(req.submittedAt || req.createdAt)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <RequestStatusLabel status={req.status} />
                      </td>
                      <td className="px-3 py-2.5 text-[#6E655F] whitespace-nowrap">
                        {req.assignedAdminName || 'Unassigned'}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <Button size="sm" variant="outline" onClick={() => openRequest(req)}>
                          <Eye className="h-3.5 w-3.5" />
                          Process
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile / Tablet Card List */}
          <div className="space-y-3 lg:hidden">
            {filtered.map((req) => (
              <Card key={req.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#314F6A] tabular-nums">
                      {req.requestId} · {req.memberName} ({req.memberId})
                    </p>
                    <h3 className="mt-0.5 font-sans text-sm font-semibold text-[#302A27]">
                      {req.syllabusTitle}
                    </h3>
                  </div>
                  <RequestStatusLabel status={req.status} />
                </div>
                <p className="text-xs text-[#6E655F] tabular-nums">
                  {req.className} · {req.classCategoryName} · {req.language} ·{' '}
                  {formatDate(req.submittedAt || req.createdAt)}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => openRequest(req)}
                >
                  Review & Process Request
                </Button>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Request Processing Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent size="xl">
          <DialogHeader>
            <DialogTitle>{selected?.syllabusTitle}</DialogTitle>
            <DialogDescription>
              {selected?.requestId} · {selected?.memberName} ({selected?.memberId}) ·{' '}
              {selected?.className} · Submitted{' '}
              {formatDateTime(selected?.submittedAt || selected?.createdAt)}
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <DialogBody>
              <Tabs defaultValue="workflow">
                <TabsList>
                  <TabsTrigger value="workflow">Review & Workflow</TabsTrigger>
                  <TabsTrigger value="notes">
                    Internal Notes ({internalNotes.length})
                  </TabsTrigger>
                  <TabsTrigger value="history">
                    History ({history.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="workflow" className="space-y-5">
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] p-4 text-xs sm:grid-cols-4">
                    <div>
                      <span className="text-[#6E655F]">Current Status</span>
                      <div className="mt-1">
                        <RequestStatusLabel status={selected.status} />
                      </div>
                    </div>
                    <div>
                      <span className="text-[#6E655F]">Subject</span>
                      <p className="mt-1 font-medium text-[#302A27]">{selected.subject}</p>
                    </div>
                    <div>
                      <span className="text-[#6E655F]">Language · Level</span>
                      <p className="mt-1 font-medium text-[#302A27]">
                        {selected.language} · {selected.level}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#6E655F]">Year &middot; Supply Progress</span>
                      <p className="mt-1 font-medium text-[#302A27] tabular-nums">
                        {selected.academicYear} &middot;{' '}
                        {selected.quantitySupplied ??
                          (selected.status === 'issued' || selected.status === 'completed'
                            ? selected.quantity
                            : 0)}
                        /{selected.quantity} supplied
                      </p>
                      <Progress
                        className="mt-1.5 h-1.5"
                        value={
                          selected.quantity > 0
                            ? Math.min(
                                100,
                                Math.round(
                                  ((selected.quantitySupplied ??
                                    (selected.status === 'issued' || selected.status === 'completed'
                                      ? selected.quantity
                                      : 0)) /
                                    selected.quantity) *
                                    100,
                                ),
                              )
                            : 0
                        }
                      />
                    </div>
                  </div>

                  {(selected.requestScope || selected.requestedStudentNames?.length) && (
                    <div className="rounded-lg border border-dashed border-[#D1C3B5] bg-[#EEE5DA]/35 p-3 text-xs space-y-1.5">
                      <p className="font-medium text-[#584640]">
                        Class Supply Scope:{' '}
                        <span className="text-[#7E655D]">
                          {selected.requestScope === 'all_students'
                            ? `All Class Students (${selected.classStudentCount || selected.quantity} students)`
                            : selected.requestScope === 'partial_students'
                              ? `Partial Class Supply (${selected.quantity}${selected.classStudentCount ? ` of ${selected.classStudentCount}` : ''} students)`
                              : `Custom (${selected.quantity} copies)`}
                        </span>
                      </p>
                      {selected.requestedStudentNames && selected.requestedStudentNames.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {selected.requestedStudentNames.map((name, i) => (
                            <span
                              key={i}
                              className="rounded border border-[#D1C3B5] bg-white px-2 py-0.5 text-[11px] text-[#584640]"
                            >
                              {name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {selected.description && (
                    <div>
                      <Label>Member Notes</Label>
                      <p className="mt-1 whitespace-pre-wrap rounded-lg border border-[#E8E0D8] bg-white p-3 text-xs text-[#302A27]">
                        {selected.description}
                      </p>
                    </div>
                  )}

                  {selected.attachments?.length > 0 && (
                    <div>
                      <Label>Member Attachments</Label>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {selected.attachments.map((att, idx) => (
                          <a
                            key={idx}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#D1C3B5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#314F6A] hover:bg-[#EEE5DA]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {att.name}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Assign Admin & Link / Create Syllabus */}
                  <div className="grid gap-4 border-t border-[#E8E0D8] pt-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Assigned Administrator</Label>
                      <Select
                        value={assignedAdminUid || '__none__'}
                        onValueChange={(v) => setAssignedAdminUid(v === '__none__' ? '' : v)}
                      >
                        <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Unassigned</SelectItem>
                          {admins.map((a) => (
                            <SelectItem key={a.uid} value={a.uid}>
                              {a.displayName} ({a.role === 'super_admin' ? 'Super' : 'Admin'})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label>Linked Syllabus Record</Label>
                        <button
                          type="button"
                          onClick={() => setShowCreateSyllabus((s) => !s)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#314F6A] hover:underline cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          {showCreateSyllabus ? 'Cancel new' : 'Create new'}
                        </button>
                      </div>
                      <Select
                        value={linkedSyllabusId || '__none__'}
                        onValueChange={(v) => setLinkedSyllabusId(v === '__none__' ? '' : v)}
                      >
                        <SelectTrigger><SelectValue placeholder="Select catalogue syllabus" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Not linked yet</SelectItem>
                          {selectableSyllabuses.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.title} ({s.code}
                              {typeof s.stockQuantity === 'number'
                                ? ` · ${s.stockQuantity} in stock`
                                : ''}
                              )
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {showCreateSyllabus && (
                    <div className="space-y-3 rounded-lg border border-[#577A98]/40 bg-[#FBF8F5] p-4">
                      <p className="text-xs font-semibold text-[#314F6A]">
                        Quick-Create & Link New Syllabus
                      </p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Input
                          placeholder="Code (e.g. FIQ-202)"
                          value={newSylCode}
                          onChange={(e) => setNewSylCode(e.target.value)}
                        />
                        <Input
                          placeholder="Syllabus title"
                          value={newSylTitle}
                          onChange={(e) => setNewSylTitle(e.target.value)}
                          className="sm:col-span-2"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <Select value={newSylType} onValueChange={setNewSylType}>
                          <SelectTrigger className="w-[200px] h-8.5 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SYLLABUS_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          onClick={handleCreateInlineSyllabus}
                          disabled={creatingSyl}
                        >
                          {creatingSyl && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Create & Link
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <Button variant="soft" size="sm" onClick={handleSaveAssignment}>
                      Save Assignment / Link
                    </Button>
                  </div>

                  {/* Status Transition Panel */}
                  <div className="space-y-3 border-t border-[#E8E0D8] pt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Transition Status To</Label>
                        <Select
                          value={nextStatus}
                          onValueChange={(v) => setNextStatus(v as RequestStatus)}
                          disabled={allowedNext.length === 0}
                        >
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                allowedNext.length === 0
                                  ? 'No further transitions'
                                  : 'Select next status'
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {allowedNext.map((st) => (
                              <SelectItem key={st} value={st}>
                                {REQUEST_STATUS_META[st].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="pub-remarks">
                        Administrator Remarks (Visible to Member)
                      </Label>
                      <Textarea
                        id="pub-remarks"
                        value={publicRemarks}
                        onChange={(e) => setPublicRemarks(e.target.value)}
                        placeholder="Provide clear feedback, approval notes, or information requested from the member…"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Button
                        variant="outline"
                        disabled={
                          ['issued', 'completed', 'cancelled', 'rejected'].includes(selected.status)
                        }
                        onClick={() => openIssueModal(false)}
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        {selected.status === 'partially_issued'
                          ? 'Supply Remaining / Batch'
                          : 'Supply / Issue Syllabus'}
                      </Button>

                      <Button
                        disabled={!nextStatus || updatingStatus}
                        onClick={handleTransitionStatus}
                      >
                        {updatingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                        Update Status
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {/* Strictly Admin-Only Internal Notes Subcollection */}
                <TabsContent value="notes" className="space-y-4">
                  <div className="flex items-center gap-2 rounded-lg border border-[#D1C3B5] bg-[#EEE5DA]/55 px-3 py-2 text-xs text-[#584640]">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#7E655D]" />
                    <span>
                      Stored in a separate admin-only subcollection. Members can never read these
                      notes.
                    </span>
                  </div>

                  <form onSubmit={handleAddInternalNote} className="space-y-2">
                    <Textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Add an internal coordination note for administrators…"
                      className="min-h-[76px]"
                    />
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" disabled={!newNote.trim() || savingNote}>
                        {savingNote ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Add Internal Note
                      </Button>
                    </div>
                  </form>

                  {internalNotes.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#807873]">
                      No internal notes recorded yet.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {internalNotes.map((n) => (
                        <li
                          key={n.id}
                          className="rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between text-[#6E655F]">
                            <span className="font-medium text-[#302A27]">{n.createdByName}</span>
                            <span className="tabular-nums">{formatDateTime(n.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-[#302A27]">{n.note}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>

                {/* Status History Timeline */}
                <TabsContent value="history">
                  <RequestTimeline items={history} />
                </TabsContent>
              </Tabs>
            </DialogBody>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Issue / Partial Supply Syllabus Modal */}
      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Supply &amp; Issue Syllabus</DialogTitle>
            <DialogDescription>
              Issue full or partial copies to <strong>{selected?.memberName}</strong> and deduct
              automatically from current syllabus stock.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="space-y-1.5">
              <Label>Syllabus to Issue *</Label>
              <Select
                value={linkedSyllabusId || '__none__'}
                onValueChange={(v) => setLinkedSyllabusId(v === '__none__' ? '' : v)}
              >
                <SelectTrigger><SelectValue placeholder="Choose syllabus" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Select a syllabus…</SelectItem>
                  {selectableSyllabuses.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.title} ({s.code} &middot; {s.language}
                      {typeof s.stockQuantity === 'number' ? ` · ${s.stockQuantity} in stock` : ''})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selected && (() => {
              const targetSyl = syllabuses.find((s) => s.id === (linkedSyllabusId || selected.syllabusId));
              const alreadySupplied = selected.quantitySupplied ?? 0;
              const remaining = Math.max(1, selected.quantity - alreadySupplied);
              const stockAvail = targetSyl?.stockQuantity ?? 0;
              const afterSupplied = Math.min(selected.quantity, alreadySupplied + (supplyQuantity || 0));
              const willBePartial = afterSupplied < selected.quantity;
              return (
                <div className="space-y-3 rounded-xl border border-dashed border-[#D1C3B5] bg-[#FBF8F5] p-3.5 text-xs">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <span className="text-[11px] text-[#6E655F]">Requested</span>
                      <p className="font-bold text-[#302A27] tabular-nums">{selected.quantity}</p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#6E655F]">Remaining</span>
                      <p className="font-bold text-[#314F6A] tabular-nums">{remaining}</p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#6E655F]">Current Stock</span>
                      <p
                        className={`font-bold tabular-nums ${
                          stockAvail === 0
                            ? 'text-[#C83E43]'
                            : stockAvail < remaining
                              ? 'text-amber-800'
                              : 'text-emerald-800'
                        }`}
                      >
                        {targetSyl ? stockAvail : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-dashed border-[#D1C3B5] pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label htmlFor="supply-qty">Supply Quantity Now *</Label>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSupplyQuantity(remaining)}
                          className="rounded-full border border-[#D1C3B5] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#584640] hover:border-[#7E655D] cursor-pointer"
                        >
                          Full Remaining ({remaining})
                        </button>
                        {targetSyl && stockAvail > 0 && stockAvail < remaining && (
                          <button
                            type="button"
                            onClick={() => setSupplyQuantity(stockAvail)}
                            className="rounded-full border border-[#F6C582] bg-[#FFDCAC]/60 px-2.5 py-0.5 text-[11px] font-medium text-amber-950 cursor-pointer"
                          >
                            Match Stock ({stockAvail})
                          </button>
                        )}
                      </div>
                    </div>
                    <Input
                      id="supply-qty"
                      type="number"
                      min={1}
                      max={remaining}
                      value={supplyQuantity}
                      onChange={(e) =>
                        setSupplyQuantity(
                          Math.max(1, Math.min(remaining, Number(e.target.value) || 1)),
                        )
                      }
                      className="tabular-nums"
                    />
                    <p className="text-[11px] text-[#6E655F] tabular-nums">
                      Outcome:{' '}
                      <strong className={willBePartial ? 'text-amber-900' : 'text-emerald-800'}>
                        {willBePartial
                          ? `Partial Supply (${afterSupplied}/${selected.quantity} supplied, ${selected.quantity - afterSupplied} remaining)`
                          : `Full Supply (${afterSupplied}/${selected.quantity} complete)`}
                      </strong>
                      {targetSyl && (
                        <> &middot; Stock after issue: {Math.max(0, stockAvail - (supplyQuantity || 0))}</>
                      )}
                    </p>
                  </div>
                </div>
              );
            })()}

            <div className="space-y-1.5">
              <Label htmlFor="issue-inst">Instructions for Member</Label>
              <Textarea
                id="issue-inst"
                value={issueInstructions}
                onChange={(e) => setIssueInstructions(e.target.value)}
                placeholder="Reading schedule, class distribution notes, or study guidance…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="issue-rem">Issuance Remarks</Label>
              <Input
                id="issue-rem"
                value={issueRemarks}
                onChange={(e) => setIssueRemarks(e.target.value)}
                placeholder="e.g., Partial supply Batch 1"
              />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIssueOpen(false)} disabled={issuing}>
              Cancel
            </Button>
            <Button
              variant="earth"
              onClick={() => executeIssuance(false)}
              disabled={issuing || !linkedSyllabusId}
            >
              {issuing && <Loader2 className="h-4 w-4 animate-spin" />}
              {selected && (selected.quantitySupplied ?? 0) + (supplyQuantity || 0) < selected.quantity
                ? 'Confirm Partial Supply'
                : 'Confirm & Issue Syllabus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicate Issuance Override Dialog */}
      <AlertDialog open={duplicateWarning} onOpenChange={setDuplicateWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Duplicate issuance detected</AlertDialogTitle>
            <AlertDialogDescription>
              This syllabus has already been issued to <strong>{selected?.memberName}</strong> for{' '}
              <strong>{selected?.academicYear}</strong>. Do you explicitly authorize issuing an
              additional record?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => executeIssuance(true)}>
              Authorize & Issue Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageWrapper>
  );
}
