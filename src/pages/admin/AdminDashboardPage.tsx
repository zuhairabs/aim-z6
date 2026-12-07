import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { format, subDays } from 'date-fns';
import { RefreshCw, ArrowRight, Database, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import {
  listMembers,
  listClasses,
  listSyllabusRequests,
  listSyllabusIssuances,
  seedDemoDataset,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { ASSETS, CHART_PALETTE } from '../../constants/assets';
import { formatDate, toDate } from '../../lib/utils';
import {
  REQUEST_STATUS_META,
  type ClassRecord,
  type MemberRecord,
  type RequestStatus,
  type SyllabusIssuance,
  type SyllabusRequest,
} from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../../components/ui/select';
import { RequestStatusLabel, Skeleton } from '../../components/ui/primitives';

type DateRangeKey = 'all' | '30d' | '90d' | '365d';

function ChartEmpty({ text }: { text: string }) {
  return (
    <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed border-[#E8E0D8] bg-[#FBF8F5]/60 px-4 text-center text-xs text-[#807873]">
      {text}
    </div>
  );
}

export function AdminDashboardPage() {
  const { appUser, isSuperAdmin } = useAuth();
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [requests, setRequests] = useState<SyllabusRequest[]>([]);
  const [issuances, setIssuances] = useState<SyllabusIssuance[]>([]);
  const [range, setRange] = useState<DateRangeKey>('all');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [m, c, r, i] = await Promise.all([
        listMembers(),
        listClasses(),
        listSyllabusRequests(),
        listSyllabusIssuances(),
      ]);
      setMembers(m);
      setClasses(c);
      setRequests(r);
      setIssuances(i);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cutoff = useMemo(() => {
    if (range === 'all') return null;
    const days = range === '30d' ? 30 : range === '90d' ? 90 : 365;
    return subDays(new Date(), days).getTime();
  }, [range]);

  const filteredRequests = useMemo(() => {
    if (!cutoff) return requests;
    return requests.filter((r) => {
      const d = toDate(r.submittedAt || r.createdAt);
      return d ? d.getTime() >= cutoff : true;
    });
  }, [requests, cutoff]);

  const filteredIssuances = useMemo(() => {
    if (!cutoff) return issuances;
    return issuances.filter((i) => {
      const d = toDate(i.issuedAt || i.createdAt);
      return d ? d.getTime() >= cutoff : true;
    });
  }, [issuances, cutoff]);

  const kpis = useMemo(() => {
    const countStatus = (s: RequestStatus[]) =>
      filteredRequests.filter((r) => s.includes(r.status)).length;
    return {
      totalMembers: members.length,
      totalClasses: classes.length,
      totalRequests: filteredRequests.length,
      pending: countStatus(['submitted', 'awaiting_information']),
      underReview: countStatus(['under_review']),
      approved: countStatus(['approved', 'in_preparation', 'ready_to_issue', 'partially_issued']),
      issued: filteredIssuances.length,
      rejected: countStatus(['rejected']),
    };
  }, [members, classes, filteredRequests, filteredIssuances]);

  // 1. Syllabus Requests Over Time (monthly line chart)
  const requestsOverTime = useMemo(() => {
    const map = new Map<string, { sortKey: string; label: string; requests: number }>();
    for (const r of filteredRequests) {
      const d = toDate(r.submittedAt || r.createdAt);
      if (!d) continue;
      const sortKey = format(d, 'yyyy-MM');
      const label = format(d, 'MMM yyyy');
      const cur = map.get(sortKey) || { sortKey, label, requests: 0 };
      cur.requests += 1;
      map.set(sortKey, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [filteredRequests]);

  // 2. Requests by Status (donut chart)
  const requestsByStatus = useMemo(() => {
    const counts = new Map<RequestStatus, number>();
    for (const r of filteredRequests) {
      counts.set(r.status, (counts.get(r.status) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([status, value]) => ({
      name: REQUEST_STATUS_META[status]?.label || status,
      value,
      color: REQUEST_STATUS_META[status]?.color || '#7E655D',
    }));
  }, [filteredRequests]);

  // 3. Requests by Class Category (bar chart)
  const requestsByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of filteredRequests) {
      const key = r.classCategoryName || r.syllabusCategory || 'Uncategorized';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredRequests]);

  // 4. Syllabus Distribution by Class (bar chart)
  const distributionByClass = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of filteredIssuances) {
      const key = i.className || 'Unassigned';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, issued]) => ({
        name: name.length > 20 ? `${name.slice(0, 18)}…` : name,
        fullName: name,
        issued,
      }))
      .sort((a, b) => b.issued - a.issued)
      .slice(0, 8);
  }, [filteredIssuances]);

  // 5. Requests by Language (pie chart)
  const requestsByLanguage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of filteredRequests) {
      const key = r.language || 'Unknown';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value], idx) => ({
      name,
      value,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));
  }, [filteredRequests]);

  // 6. Monthly Syllabus Issuance (area chart)
  const monthlyIssuance = useMemo(() => {
    const map = new Map<string, { sortKey: string; label: string; issued: number }>();
    for (const i of filteredIssuances) {
      const d = toDate(i.issuedAt || i.createdAt);
      if (!d) continue;
      const sortKey = format(d, 'yyyy-MM');
      const label = format(d, 'MMM yyyy');
      const cur = map.get(sortKey) || { sortKey, label, issued: 0 };
      cur.issued += 1;
      map.set(sortKey, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [filteredIssuances]);

  const pendingActions = useMemo(
    () =>
      requests
        .filter((r) =>
          [
            'submitted',
            'under_review',
            'awaiting_information',
            'ready_to_issue',
            'partially_issued',
          ].includes(r.status),
        )
        .slice(0, 5),
    [requests],
  );

  const classActivity = useMemo(() => {
    return classes
      .map((c) => ({
        id: c.id,
        name: c.name,
        category: c.categoryName,
        members: members.filter((m) => m.classId === c.id).length,
        requests: filteredRequests.filter((r) => r.classId === c.id).length,
        issued: filteredIssuances.filter((i) => i.classId === c.id).length,
      }))
      .sort((a, b) => b.requests + b.issued - (a.requests + a.issued))
      .slice(0, 6);
  }, [classes, members, filteredRequests, filteredIssuances]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await seedDemoDataset(appUser?.displayName || 'Administrator');
      toast.success(`Loaded ${res.created} tagged demo records (isDemo: true).`);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  };

  const isEmptyDb = !loading && classes.length === 0 && requests.length === 0 && members.length === 0;

  return (
    <PageWrapper
      title="Administration Dashboard"
      description="Live overview of syllabus requests, approvals, distributions, and class activity."
      actions={
        <>
          <Select value={range} onValueChange={(v) => setRange(v as DateRangeKey)}>
            <SelectTrigger className="h-9 w-[150px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="30d">Last 30 Days</SelectItem>
              <SelectItem value="90d">Last 90 Days</SelectItem>
              <SelectItem value="365d">Last 12 Months</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </>
      }
    >
      {/* First-run Demo Seeder Prompt for Super Admin */}
      {isEmptyDb && isSuperAdmin && (
        <Card className="border border-dashed border-[#F6C582] bg-[#FFDCAC]/40 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <img
                src={ASSETS.bookIcon}
                alt=""
                aria-hidden="true"
                className="h-10 w-10 shrink-0"
              />
              <div>
                <h3 className="font-serif text-base font-bold text-[#7E655D]">
                  Your workspace is empty
                </h3>
                <p className="mt-0.5 text-xs text-[#584640]">
                  Seed sample categories (IKP, IJP, IBP, Primary, Secondary, Advance), classes,
                  syllabuses, requests, and FAQs. Demo items are tagged separately and can be
                  removed anytime in Settings.
                </p>
              </div>
            </div>
            <Button onClick={handleSeedDemo} disabled={seeding} size="pill" variant="earth">
              {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
              Load Demo Dataset
            </Button>
          </div>
        </Card>
      )}

      {/* 8 Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard label="Total Members" value={kpis.totalMembers} tone="warm" loading={loading} />
        <KpiCard label="Total Classes" value={kpis.totalClasses} tone="warm" loading={loading} />
        <KpiCard label="Total Syllabus Requests" value={kpis.totalRequests} tone="slate" loading={loading} />
        <KpiCard label="Pending Requests" value={kpis.pending} tone="warm" loading={loading} />
        <KpiCard label="Requests Under Review" value={kpis.underReview} tone="slate" loading={loading} />
        <KpiCard label="Approved / In Progress" value={kpis.approved} tone="success" loading={loading} />
        <KpiCard label="Syllabuses Issued" value={kpis.issued} tone="success" loading={loading} />
        <KpiCard label="Rejected Requests" value={kpis.rejected} tone="alert" loading={loading} />
      </div>

      {/* 6 Recharts Visualizations (100% live Firestore records) */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* 1. Requests Over Time — Line Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Syllabus Requests Over Time</CardTitle>
            <CardDescription>Monthly incoming request volume</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[240px] w-full" />
            ) : requestsOverTime.length === 0 ? (
              <ChartEmpty text="No request records in this date range." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={requestsOverTime}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D8" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6E655F' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E655F' }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="requests"
                      name="Requests"
                      stroke="#314F6A"
                      strokeWidth={2.5}
                      dot={{ fill: '#314F6A', r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Requests by Status — Donut Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Requests by Status</CardTitle>
            <CardDescription>Current distribution across lifecycle stages</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[240px] w-full" />
            ) : requestsByStatus.length === 0 ? (
              <ChartEmpty text="No request status data yet." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={requestsByStatus}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {requestsByStatus.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Requests by Class Category — Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Requests by Class Category</CardTitle>
            <CardDescription>Demand grouped by dynamic category</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[240px] w-full" />
            ) : requestsByCategory.length === 0 ? (
              <ChartEmpty text="No category request data yet." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={requestsByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D8" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6E655F' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E655F' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Requests" fill="#7E655D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4. Syllabus Distribution by Class — Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Syllabus Distribution by Class</CardTitle>
            <CardDescription>Issued records per class</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[240px] w-full" />
            ) : distributionByClass.length === 0 ? (
              <ChartEmpty text="No issued syllabus records yet." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distributionByClass}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D8" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6E655F' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E655F' }} />
                    <Tooltip />
                    <Bar dataKey="issued" name="Issued" fill="#577A98" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 5. Requests by Language — Pie Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Requests by Language</CardTitle>
            <CardDescription>Preferred syllabus medium</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[240px] w-full" />
            ) : requestsByLanguage.length === 0 ? (
              <ChartEmpty text="No language breakdown yet." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={requestsByLanguage}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={82}
                    >
                      {requestsByLanguage.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 6. Monthly Syllabus Issuance — Area Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Monthly Syllabus Issuance</CardTitle>
            <CardDescription>Individual and class-wide distributions over time</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-[240px] w-full" />
            ) : monthlyIssuance.length === 0 ? (
              <ChartEmpty text="No issuance trend data yet." />
            ) : (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyIssuance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E0D8" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6E655F' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6E655F' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="issued"
                      name="Issued"
                      stroke="#314F6A"
                      fill="#577A98"
                      fillOpacity={0.25}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Operational Lists */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Pending Actions */}
        <Card className="min-w-0">
          <CardHeader className="gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
            <div className="min-w-0">
              <CardTitle>Pending Actions</CardTitle>
              <CardDescription>Requests awaiting review or issuance</CardDescription>
            </div>
            <Button className="shrink-0 self-start sm:self-auto" variant="ghost" size="sm" asChild>
              <Link to="/admin/requests">
                Open queue
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {pendingActions.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#807873]">
                No pending requests requiring immediate action.
              </p>
            ) : (
              <div className="divide-y divide-[#E8E0D8]">
                {pendingActions.map((r) => (
                  <div key={r.id} className="flex min-w-0 items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#302A27]">{r.syllabusTitle}</p>
                      <p className="truncate text-xs text-[#6E655F] tabular-nums">
                        {r.requestId} · {r.memberName} · {r.className}
                      </p>
                    </div>
                    <RequestStatusLabel status={r.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Class-wise Activity */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Class-wise Activity</CardTitle>
              <CardDescription>Members, requests, and issuances by class</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/classes">
                All classes
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {classActivity.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#807873]">No classes created yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E8E0D8] text-[#6E655F]">
                    <tr>
                      <th className="py-2 font-medium">Class</th>
                      <th className="py-2 text-right font-medium">Members</th>
                      <th className="py-2 text-right font-medium">Requests</th>
                      <th className="py-2 text-right font-medium">Issued</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E0D8]">
                    {classActivity.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-2">
                          <p className="font-medium text-[#302A27]">{c.name}</p>
                          <p className="text-[11px] text-[#807873]">{c.category}</p>
                        </td>
                        <td className="py-2.5 text-right tabular-nums">{c.members}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.requests}</td>
                        <td className="py-2.5 text-right font-medium text-[#314F6A] tabular-nums">
                          {c.issued}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recently Issued */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle>Recently Issued Syllabuses</CardTitle>
            <CardDescription>Latest individual and class-wide distributions</CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/admin/analytics">
              Full reports
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {issuances.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#807873]">
              No syllabuses have been issued yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E8E0D8]">
              {issuances.slice(0, 5).map((iss) => (
                <div
                  key={iss.id}
                  className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#302A27]">
                      {iss.syllabusTitle}
                    </p>
                    <p className="text-xs text-[#6E655F]">
                      {iss.memberName} · {iss.className} ·{' '}
                      {iss.issuanceType === 'class_wide' ? 'Class-wide' : `Ref ${iss.requestId || 'Direct'}`}
                    </p>
                  </div>
                  <span className="text-xs text-[#6E655F] tabular-nums shrink-0">
                    Issued {formatDate(iss.issuedAt || iss.createdAt)} by {iss.issuedByName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageWrapper>
  );
}
