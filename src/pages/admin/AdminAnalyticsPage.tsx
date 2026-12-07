import { useEffect, useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { format, subDays } from 'date-fns';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import {
  listClassCategories,
  listClasses,
  listMembers,
  listSyllabuses,
  listSyllabusRequests,
  listSyllabusIssuances,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { downloadCsv, formatDate, toDate } from '../../lib/utils';
import {
  REQUEST_STATUS_META,
  type ClassCategory,
  type ClassRecord,
  type MemberRecord,
  type SyllabusIssuance,
  type SyllabusRecord,
  type SyllabusRequest,
} from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../../components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent, Skeleton } from '../../components/ui/primitives';

export function AdminAnalyticsPage() {
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [syllabuses, setSyllabuses] = useState<SyllabusRecord[]>([]);
  const [requests, setRequests] = useState<SyllabusRequest[]>([]);
  const [issuances, setIssuances] = useState<SyllabusIssuance[]>([]);
  const [loading, setLoading] = useState(true);

  const [range, setRange] = useState<'all' | '30d' | '90d' | '365d'>('all');
  const [catFilter, setCatFilter] = useState('all');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      listClassCategories(),
      listClasses(),
      listMembers(),
      listSyllabuses(),
      listSyllabusRequests(),
      listSyllabusIssuances(),
    ])
      .then(([cats, cls, mems, syls, reqs, iss]) => {
        setCategories(cats);
        setClasses(cls);
        setMembers(mems);
        setSyllabuses(syls);
        setRequests(reqs);
        setIssuances(iss);
      })
      .catch((err) => toast.error(extractFriendlyError(err)))
      .finally(() => setLoading(false));
  }, []);

  const cutoff = useMemo(() => {
    if (range === 'all') return null;
    const days = range === '30d' ? 30 : range === '90d' ? 90 : 365;
    return subDays(new Date(), days).getTime();
  }, [range]);

  const fRequests = useMemo(
    () =>
      requests.filter((r) => {
        if (catFilter !== 'all' && r.classCategoryId !== catFilter) return false;
        if (cutoff) {
          const d = toDate(r.submittedAt || r.createdAt)?.getTime();
          if (d && d < cutoff) return false;
        }
        return true;
      }),
    [requests, catFilter, cutoff],
  );

  const fIssuances = useMemo(
    () =>
      issuances.filter((i) => {
        if (catFilter !== 'all' && i.classCategoryId !== catFilter) return false;
        if (cutoff) {
          const d = toDate(i.issuedAt || i.createdAt)?.getTime();
          if (d && d < cutoff) return false;
        }
        return true;
      }),
    [issuances, catFilter, cutoff],
  );

  const fSyllabuses = useMemo(
    () => syllabuses.filter((s) => catFilter === 'all' || s.classCategoryId === catFilter),
    [syllabuses, catFilter],
  );

  const fClasses = useMemo(
    () => classes.filter((c) => catFilter === 'all' || c.categoryId === catFilter),
    [classes, catFilter],
  );

  const fMembers = useMemo(
    () => members.filter((m) => catFilter === 'all' || m.classCategoryId === catFilter),
    [members, catFilter],
  );

  // Approval vs rejection trend by month
  const approvalTrend = useMemo(() => {
    const map = new Map<string, { sort: string; month: string; approved: number; rejected: number; total: number }>();
    for (const r of fRequests) {
      const d = toDate(r.submittedAt || r.createdAt);
      if (!d) continue;
      const sort = format(d, 'yyyy-MM');
      const month = format(d, 'MMM yyyy');
      const cur = map.get(sort) || { sort, month, approved: 0, rejected: 0, total: 0 };
      cur.total += 1;
      if (
        ['approved', 'in_preparation', 'ready_to_issue', 'partially_issued', 'issued', 'completed'].includes(
          r.status,
        )
      ) {
        cur.approved += 1;
      }
      if (r.status === 'rejected') cur.rejected += 1;
      map.set(sort, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.sort.localeCompare(b.sort));
  }, [fRequests]);

  // Most requested syllabuses
  const mostRequested = useMemo(() => {
    const map = new Map<string, { title: string; requests: number; copies: number }>();
    for (const r of fRequests) {
      const cur = map.get(r.syllabusTitle) || { title: r.syllabusTitle, requests: 0, copies: 0 };
      cur.requests += 1;
      cur.copies += Number(r.quantity || 1);
      map.set(r.syllabusTitle, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.requests - a.requests);
  }, [fRequests]);

  // Class report rows
  const classRows = useMemo(
    () =>
      fClasses.map((c) => {
        const cReqs = fRequests.filter((r) => r.classId === c.id);
        return {
          classCode: c.code,
          className: c.name,
          category: c.categoryName,
          members: fMembers.filter((m) => m.classId === c.id && m.status === 'active').length,
          totalRequests: cReqs.length,
          pendingRequests: cReqs.filter((r) =>
            ['submitted', 'under_review', 'awaiting_information'].includes(r.status),
          ).length,
          syllabusesIssued: fIssuances.filter((i) => i.classId === c.id).length,
        };
      }),
    [fClasses, fMembers, fRequests, fIssuances],
  );

  // Member analytics
  const memberStats = useMemo(() => {
    const reqUids = new Set(fRequests.map((r) => r.memberUid));
    const issUids = new Set(fIssuances.map((i) => i.memberUid));
    const pendUids = new Set(
      fRequests
        .filter((r) => ['submitted', 'under_review', 'awaiting_information'].includes(r.status))
        .map((r) => r.memberUid),
    );
    return {
      active: fMembers.filter((m) => m.status === 'active').length,
      requested: reqUids.size,
      issued: issUids.size,
      pending: pendUids.size,
    };
  }, [fMembers, fRequests, fIssuances]);

  return (
    <PageWrapper
      title="Analytics & Reports"
      description="Accurate Firestore-backed reporting across requests, syllabuses, classes, and members with CSV export."
      actions={
        <>
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="h-9 w-[170px] text-xs">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={range} onValueChange={(v) => setRange(v as typeof range)}>
            <SelectTrigger className="h-9 w-[145px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="30d">Last 30 Days</SelectItem>
              <SelectItem value="90d">Last 90 Days</SelectItem>
              <SelectItem value="365d">Last 12 Months</SelectItem>
            </SelectContent>
          </Select>
        </>
      }
    >
      <Tabs defaultValue="requests">
        <TabsList>
          <TabsTrigger value="requests">Request Analytics</TabsTrigger>
          <TabsTrigger value="syllabuses">Syllabus Analytics</TabsTrigger>
          <TabsTrigger value="classes">Class Analytics</TabsTrigger>
          <TabsTrigger value="members">Member Analytics</TabsTrigger>
        </TabsList>

        {/* Request Analytics */}
        <TabsContent value="requests" className="space-y-5">
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              disabled={!fRequests.length}
              onClick={() =>
                downloadCsv(
                  'aim_z6_requests_report.csv',
                  fRequests.map((r) => ({
                    RequestID: r.requestId,
                    Member: r.memberName,
                    MemberID: r.memberId,
                    Class: r.className,
                    Category: r.classCategoryName,
                    Syllabus: r.syllabusTitle,
                    Subject: r.subject,
                    Language: r.language,
                    Level: r.level,
                    Quantity: r.quantity,
                    Status: REQUEST_STATUS_META[r.status]?.label || r.status,
                    Submitted: formatDate(r.submittedAt || r.createdAt),
                  })),
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export Requests CSV
            </Button>
          </div>
          <Card>
            <CardHeader><CardTitle>Approval & Rejection Trends</CardTitle></CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-64 w-full" />
              ) : approvalTrend.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#807873]">No request trend data.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={approvalTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D8" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6E655F' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E655F' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="total" name="Total" stroke="#314F6A" strokeWidth={2} />
                      <Line type="monotone" dataKey="approved" name="Approved/Issued" stroke="#2F6F4E" strokeWidth={2} />
                      <Line type="monotone" dataKey="rejected" name="Rejected" stroke="#EE6166" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Syllabus Analytics */}
        <TabsContent value="syllabuses" className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label="Total Syllabuses" value={fSyllabuses.length} loading={loading} />
            <KpiCard
              label="Published"
              value={fSyllabuses.filter((s) => s.publicationStatus === 'published').length}
              tone="success"
              loading={loading}
            />
            <KpiCard
              label="Drafts"
              value={fSyllabuses.filter((s) => s.publicationStatus === 'draft').length}
              tone="warm"
              loading={loading}
            />
            <KpiCard label="Total Issuances" value={fIssuances.length} tone="slate" loading={loading} />
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Most Requested Syllabuses</CardTitle>
              <Button
                size="sm"
                variant="outline"
                disabled={!mostRequested.length}
                onClick={() => downloadCsv('aim_z6_most_requested.csv', mostRequested)}
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              {mostRequested.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#807873]">No request records yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E8E0D8] text-[#6E655F]">
                    <tr>
                      <th className="py-2">Syllabus Title</th>
                      <th className="py-2 text-right">Requests</th>
                      <th className="py-2 text-right">Total Copies</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E0D8]">
                    {mostRequested.slice(0, 12).map((row) => (
                      <tr key={row.title}>
                        <td className="py-2.5 font-medium text-[#302A27]">{row.title}</td>
                        <td className="py-2.5 text-right tabular-nums">{row.requests}</td>
                        <td className="py-2.5 text-right tabular-nums font-medium text-[#314F6A]">
                          {row.copies}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Class Analytics */}
        <TabsContent value="classes" className="space-y-5">
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              disabled={!classRows.length}
              onClick={() => downloadCsv('aim_z6_class_analytics.csv', classRows)}
            >
              <Download className="h-3.5 w-3.5" />
              Export Class Report CSV
            </Button>
          </div>
          <Card>
            <CardHeader><CardTitle>Requests & Issuance by Class</CardTitle></CardHeader>
            <CardContent>
              {classRows.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#807873]">No classes available.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={classRows}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D8" />
                      <XAxis dataKey="classCode" tick={{ fontSize: 11, fill: '#6E655F' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E655F' }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="members" name="Members" fill="#7E655D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="totalRequests" name="Requests" fill="#577A98" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="syllabusesIssued" name="Issued" fill="#314F6A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 text-[#584640]">
                <tr>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Active Members</th>
                  <th className="px-4 py-3 text-right">Requests</th>
                  <th className="px-4 py-3 text-right">Pending</th>
                  <th className="px-4 py-3 text-right">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {classRows.map((c) => (
                  <tr key={c.classCode}>
                    <td className="px-4 py-2.5 font-medium text-[#302A27]">
                      {c.className} <span className="text-[#807873]">({c.classCode})</span>
                    </td>
                    <td className="px-4 py-2.5 text-[#6E655F]">{c.category}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{c.members}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{c.totalRequests}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{c.pendingRequests}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium text-[#314F6A]">
                      {c.syllabusesIssued}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        {/* Member Analytics */}
        <TabsContent value="members" className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard label="Active Members" value={memberStats.active} tone="warm" loading={loading} />
            <KpiCard label="Requested Syllabuses" value={memberStats.requested} tone="slate" loading={loading} />
            <KpiCard label="With Issued Syllabuses" value={memberStats.issued} tone="success" loading={loading} />
            <KpiCard label="With Pending Requests" value={memberStats.pending} tone="warm" loading={loading} />
          </div>
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              disabled={!fMembers.length}
              onClick={() =>
                downloadCsv(
                  'aim_z6_members_report.csv',
                  fMembers.map((m) => ({
                    MemberID: m.memberId,
                    FullName: m.fullName,
                    Email: m.email,
                    Class: m.className,
                    Category: m.classCategoryName,
                    Status: m.status,
                    Requests: fRequests.filter((r) => r.memberUid === m.uid).length,
                    Issued: fIssuances.filter((i) => i.memberUid === m.uid).length,
                  })),
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export Members CSV
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </PageWrapper>
  );
}
