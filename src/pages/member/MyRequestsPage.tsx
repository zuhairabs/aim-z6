import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, FilePlus2, Eye, Ban, ClipboardList, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import {
  listSyllabusRequests,
  listRequestStatusHistory,
  transitionRequestStatus,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { formatDate, formatDateTime, toDate } from '../../lib/utils';
import {
  MEMBER_CANCELLABLE_STATUSES,
  REQUEST_STATUS_META,
  type RequestStatus,
  type RequestStatusHistory,
  type SyllabusRequest,
} from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { RequestTimeline } from '../../components/common/RequestTimeline';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card } from '../../components/ui/card';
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
import { RequestStatusLabel, EmptyState, Skeleton, Progress } from '../../components/ui/primitives';

export function MyRequestsPage() {
  const { appUser, memberProfile } = useAuth();
  const uid = appUser?.uid;

  const [requests, setRequests] = useState<SyllabusRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'status'>('newest');

  const [selected, setSelected] = useState<SyllabusRequest | null>(null);
  const [timeline, setTimeline] = useState<RequestStatusHistory[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<SyllabusRequest | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const data = await listSyllabusRequests(uid);
      setRequests(data);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetails = async (req: SyllabusRequest) => {
    setSelected(req);
    setLoadingTimeline(true);
    try {
      const hist = await listRequestStatusHistory(req.id, uid);
      setTimeline(hist);
    } catch {
      setTimeline([]);
    } finally {
      setLoadingTimeline(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || !appUser) return;
    setCancelling(true);
    try {
      await transitionRequestStatus({
        request: cancelTarget,
        newStatus: 'cancelled',
        remarks: 'Cancelled by member prior to processing.',
        actorName: memberProfile?.fullName || appUser.displayName,
        isMemberCancel: true,
      });
      toast.success(`Request ${cancelTarget.requestId} cancelled.`);
      setCancelTarget(null);
      setSelected(null);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setCancelling(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.requestId.toLowerCase().includes(q) ||
          r.syllabusTitle.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.className.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'status') {
          return (REQUEST_STATUS_META[a.status]?.order ?? 99) - (REQUEST_STATUS_META[b.status]?.order ?? 99);
        }
        const ta = toDate(a.submittedAt || a.createdAt)?.getTime() ?? 0;
        const tb = toDate(b.submittedAt || b.createdAt)?.getTime() ?? 0;
        return sortBy === 'oldest' ? ta - tb : tb - ta;
      });
  }, [requests, search, statusFilter, sortBy]);

  return (
    <PageWrapper
      title="My Requests"
      description="Track all syllabus requests you have submitted, inspect timelines, and view administrator remarks."
      actions={
        <Button asChild>
          <Link to="/member/request-syllabus">
            <FilePlus2 className="h-4 w-4" />
            New Request
          </Link>
        </Button>
      }
    >
      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#807873]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by reference ID, title, or subject…"
              className="pl-9"
            />
          </div>
          <div className="sm:col-span-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {(Object.keys(REQUEST_STATUS_META) as RequestStatus[]).map((st) => (
                  <SelectItem key={st} value={st}>
                    {REQUEST_STATUS_META[st].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
              <SelectTrigger>
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest First</SelectItem>
                <SelectItem value="oldest">Oldest First</SelectItem>
                <SelectItem value="status">Lifecycle Stage</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title={requests.length === 0 ? 'No requests submitted yet' : 'No matching requests'}
          description={
            requests.length === 0
              ? 'Submit a syllabus request to begin the approval and issuance workflow.'
              : 'Try adjusting your search or status filter.'
          }
          action={
            requests.length === 0 ? (
              <Button asChild>
                <Link to="/member/request-syllabus">Request Syllabus</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
              >
                Clear Filters
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 text-xs font-medium text-[#584640]">
                  <tr>
                    <th className="px-4 py-3">Request ID</th>
                    <th className="px-4 py-3">Requested Syllabus</th>
                    <th className="px-4 py-3">Class</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Updated</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E0D8]">
                  {filtered.map((req) => {
                    const canCancel = MEMBER_CANCELLABLE_STATUSES.includes(req.status);
                    return (
                      <tr key={req.id} className="hover:bg-[#FBF8F5]">
                        <td className="px-4 py-3 font-medium text-[#314F6A] tabular-nums whitespace-nowrap">
                          {req.requestId}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#302A27] line-clamp-1">
                            {req.syllabusTitle}
                          </p>
                          <p className="text-xs text-[#6E655F] tabular-nums">
                            {req.subject} &middot; {req.language} &middot;{' '}
                            {req.quantitySupplied ??
                              (req.status === 'issued' || req.status === 'completed'
                                ? req.quantity
                                : 0)}
                            /{req.quantity} supplied
                            {req.requestScope === 'all_students'
                              ? ' · All class students'
                              : req.requestScope === 'partial_students'
                                ? ' · Partial class'
                                : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#584640] whitespace-nowrap">
                          {req.className || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#6E655F] tabular-nums whitespace-nowrap">
                          {formatDate(req.submittedAt || req.createdAt)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <RequestStatusLabel status={req.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-[#6E655F] tabular-nums whitespace-nowrap">
                          {formatDate(req.updatedAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDetails(req)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Button>
                            {canCancel && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-[#EE6166] hover:bg-red-50 hover:text-[#DC4F54]"
                                onClick={() => setCancelTarget(req)}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Cancel
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filtered.map((req) => {
              const canCancel = MEMBER_CANCELLABLE_STATUSES.includes(req.status);
              return (
                <Card key={req.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#314F6A] tabular-nums">
                        {req.requestId}
                      </p>
                      <h3 className="mt-0.5 font-sans text-sm font-semibold text-[#302A27]">
                        {req.syllabusTitle}
                      </h3>
                    </div>
                    <RequestStatusLabel status={req.status} />
                  </div>
                  <p className="text-xs text-[#6E655F] tabular-nums">
                    {req.subject} · {req.language} · {formatDate(req.submittedAt || req.createdAt)}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openDetails(req)}
                    >
                      View Timeline
                    </Button>
                    {canCancel && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-[#EE6166] hover:bg-red-50"
                        onClick={() => setCancelTarget(req)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Request Details & Status Timeline Modal */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{selected?.syllabusTitle}</DialogTitle>
            <DialogDescription>
              {selected?.requestId} · Submitted {formatDateTime(selected?.submittedAt || selected?.createdAt)}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <DialogBody className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-4 py-3">
                <span className="text-xs font-medium text-[#584640]">Current Status</span>
                <RequestStatusLabel status={selected.status} />
              </div>

              <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-[#6E655F]">Class</dt>
                  <dd className="mt-0.5 font-medium">{selected.className || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E655F]">Category</dt>
                  <dd className="mt-0.5 font-medium">{selected.syllabusCategory}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E655F]">Subject</dt>
                  <dd className="mt-0.5 font-medium">{selected.subject}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E655F]">Language</dt>
                  <dd className="mt-0.5 font-medium">{selected.language}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E655F]">Level</dt>
                  <dd className="mt-0.5 font-medium">{selected.level}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E655F]">Year &middot; Supply Progress</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {selected.academicYear} &middot;{' '}
                    {selected.quantitySupplied ??
                      (selected.status === 'issued' || selected.status === 'completed'
                        ? selected.quantity
                        : 0)}
                    /{selected.quantity} supplied
                  </dd>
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
              </dl>

              {selected.requestScope && (
                <div className="rounded-xl border border-dashed border-[#D1C3B5] bg-[#EEE5DA]/35 px-3.5 py-2.5 text-xs text-[#584640]">
                  <span className="font-medium">Supply Scope: </span>
                  {selected.requestScope === 'all_students'
                    ? `All Class Students (${selected.classStudentCount || selected.quantity} students)`
                    : selected.requestScope === 'partial_students'
                      ? `Partial Class Supply (${selected.quantity}${selected.classStudentCount ? ` of ${selected.classStudentCount}` : ''} students)`
                      : `Custom / Individual (${selected.quantity} copies)`}
                </div>
              )}

              {selected.description && (
                <div>
                  <h4 className="text-xs font-medium text-[#584640]">Your Notes</h4>
                  <p className="mt-1 whitespace-pre-wrap rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] p-3 text-xs leading-relaxed text-[#302A27]">
                    {selected.description}
                  </p>
                </div>
              )}

              {selected.adminRemarks && (
                <div>
                  <h4 className="text-xs font-medium text-[#584640]">Administrator Remarks</h4>
                  <p className="mt-1 whitespace-pre-wrap rounded-lg border border-[#F6C582] bg-[#FFDCAC]/30 p-3 text-xs leading-relaxed text-[#302A27]">
                    {selected.adminRemarks}
                  </p>
                </div>
              )}

              {selected.attachments?.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-[#584640]">Attachments</h4>
                  <ul className="mt-1.5 space-y-1.5">
                    {selected.attachments.map((att, idx) => (
                      <li key={idx}>
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 text-xs font-medium text-[#314F6A] hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {att.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h4 className="mb-3 font-serif text-base font-semibold text-[#7E655D]">
                  Status Timeline
                </h4>
                {loadingTimeline ? (
                  <Skeleton className="h-24 w-full" />
                ) : (
                  <RequestTimeline items={timeline} />
                )}
              </div>
            </DialogBody>
          )}
          <DialogFooter>
            {selected && MEMBER_CANCELLABLE_STATUSES.includes(selected.status) && (
              <Button
                variant="destructive"
                onClick={() => setCancelTarget(selected)}
              >
                Cancel Request
              </Button>
            )}
            <Button variant="outline" onClick={() => setSelected(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation */}
      <AlertDialog open={Boolean(cancelTarget)} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this syllabus request?</AlertDialogTitle>
            <AlertDialogDescription>
              Request <strong>{cancelTarget?.requestId}</strong> ({cancelTarget?.syllabusTitle}) will
              be marked as Cancelled and removed from the active approval queue.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Keep Request</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={cancelling}
              onClick={handleConfirmCancel}
            >
              {cancelling ? 'Cancelling…' : 'Yes, Cancel Request'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageWrapper>
  );
}
