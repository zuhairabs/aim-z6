import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, ArrowRight, Megaphone, BookOpenCheck, ClipboardList, Library } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  listSyllabusRequests,
  listSyllabusIssuances,
  listRequestStatusHistory,
  listAnnouncements,
} from '../../services/firestore';
import { ASSETS } from '../../constants/assets';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { RequestTimeline } from '../../components/common/RequestTimeline';
import { Button } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { RequestStatusLabel, EmptyState, Skeleton } from '../../components/ui/primitives';
import { formatDate } from '../../lib/utils';
import type {
  Announcement,
  RequestStatusHistory,
  SyllabusIssuance,
  SyllabusRequest,
} from '../../types';

function pickFallbackCover(subject: string): string {
  const s = subject.toLowerCase();
  if (s.includes('quran') || s.includes('tafsir')) return ASSETS.covers.quran;
  if (s.includes('fiqh') || s.includes('arabic')) return ASSETS.covers.fiqh;
  return ASSETS.covers.history;
}

export function MemberDashboardPage() {
  const { appUser, memberProfile } = useAuth();
  const uid = appUser?.uid;

  const [requests, setRequests] = useState<SyllabusRequest[]>([]);
  const [issuances, setIssuances] = useState<SyllabusIssuance[]>([]);
  const [history, setHistory] = useState<RequestStatusHistory[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    setLoading(true);
    Promise.all([
      listSyllabusRequests(uid),
      listSyllabusIssuances(uid),
      listAnnouncements(true),
    ])
      .then(async ([reqs, iss, anns]) => {
        if (!active) return;
        setRequests(reqs);
        setIssuances(iss);
        setAnnouncements(anns);
        if (reqs[0]) {
          const hist = await listRequestStatusHistory(reqs[0].id, uid).catch(() => []);
          if (active) setHistory(hist);
        } else {
          setHistory([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid]);

  const metrics = useMemo(() => {
    const pending = requests.filter((r) =>
      [
        'submitted',
        'under_review',
        'awaiting_information',
        'in_preparation',
        'ready_to_issue',
        'partially_issued',
      ].includes(r.status),
    ).length;
    const approved = requests.filter((r) => r.status === 'approved').length;
    return {
      total: requests.length,
      pending,
      approved,
      issued: issuances.length,
    };
  }, [requests, issuances]);

  const latestRequest = requests[0] ?? null;
  const greetingName = memberProfile?.fullName || appUser?.displayName || 'Member';

  return (
    <PageWrapper
      title={`Assalamu Alaikum, ${greetingName}`}
      description={
        memberProfile?.className
          ? `${memberProfile.className} · ${memberProfile.classCategoryName} · Member ID ${memberProfile.memberId}`
          : 'Track your syllabus requests, inspect approval progress, and access issued documents.'
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="soft" size="pill" asChild>
            <Link to="/catalogue">
              <Library className="h-4 w-4" />
              Browse Catalogue
            </Link>
          </Button>
          <Button variant="earth" size="pill" asChild>
            <Link to="/member/request-syllabus">
              <FilePlus2 className="h-4 w-4" />
              Request Syllabus
            </Link>
          </Button>
        </div>
      }
    >
      {/* Important Announcements */}
      {announcements.length > 0 && (
        <div className="space-y-2.5">
          {announcements.slice(0, 2).map((ann) => (
            <div
              key={ann.id}
              className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 hl-card-shadow ${
                ann.priority === 'important'
                  ? 'border-[#F6C582] bg-[#FFDCAC]/45'
                  : 'border-[#D1C3B5] bg-white'
              }`}
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/85 border border-[#D1C3B5]">
                <Megaphone className="h-4 w-4 text-[#7E655D]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E655F]">
                  <span className="font-semibold text-[#584640]">{ann.title}</span>
                  {ann.priority === 'important' && (
                    <span className="rounded-sm bg-[#7E655D] px-1.5 py-0.5 text-[10px] font-medium text-white">
                      Important
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#584640]">{ann.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Hidayat Library AdBanner-Inspired Curriculum Spotlight */}
      <Card variant="tinted" className="overflow-hidden p-5 sm:p-6">
        <div className="grid items-center gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <span className="inline-block rounded-full border border-dashed border-[#7E655D]/40 bg-white/80 px-3 py-0.5 text-[11px] font-semibold text-[#7E655D]">
              Syllabus Portal Overview
            </span>
            <h2 className="font-serif text-xl font-bold text-[#7E655D] sm:text-2xl">
              Your Class Curriculum &amp; Approved Syllabus Hub
            </h2>
            <p className="max-w-xl text-xs leading-relaxed text-[#584640] sm:text-sm">
              Explore published Shia Islamic syllabuses across languages and levels, submit
              requirements for your class, and download approved PDFs directly.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button variant="destructive" size="pill" asChild>
                <Link to="/catalogue">Explore Catalogue</Link>
              </Button>
              <Button variant="outline" size="pill" asChild>
                <Link to="/member/my-syllabuses">My Issued Books</Link>
              </Button>
            </div>
          </div>
          <div className="grid gap-2.5 lg:col-span-5">
            <div className="flex items-center gap-3 rounded-xl bg-white/95 px-3.5 py-2.5 border border-dashed border-[#D1C3B5]">
              <img src={ASSETS.bookIcon} alt="" aria-hidden="true" className="h-10 w-10 shrink-0" />
              <div className="min-w-0">
                <p className="font-serif text-sm font-bold text-[#7E655D]">10-Step Status Audit</p>
                <p className="text-[11px] text-[#6E655F]">
                  Follow every request from submission through issuance.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/95 px-3.5 py-2.5 border border-dashed border-[#D1C3B5]">
              <img src={ASSETS.bookIcon} alt="" aria-hidden="true" className="h-10 w-10 shrink-0" />
              <div className="min-w-0">
                <p className="font-serif text-sm font-bold text-[#7E655D]">Direct PDF Preview</p>
                <p className="text-[11px] text-[#6E655F]">
                  Read and download issued syllabuses on desktop or mobile.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label="Total Syllabus Requests"
          value={metrics.total}
          tone="warm"
          loading={loading}
        />
        <KpiCard
          label="Pending Requests"
          value={metrics.pending}
          tone="slate"
          loading={loading}
        />
        <KpiCard
          label="Approved Requests"
          value={metrics.approved}
          tone="success"
          loading={loading}
        />
        <KpiCard
          label="Syllabuses Issued"
          value={metrics.issued}
          tone="success"
          loading={loading}
        />
      </div>

      {/* Main Content Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Requests */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
            <div>
              <CardTitle>Recent Requests</CardTitle>
              <CardDescription>Your latest syllabus submissions</CardDescription>
            </div>
            <Button variant="soft" size="sm" className="rounded-full px-3.5" asChild>
              <Link to="/member/my-requests">
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : requests.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="h-5 w-5" />}
                title="No syllabus requests yet"
                description="Submit your first syllabus request and track every approval step right here."
                action={
                  <Button size="sm" variant="earth" asChild>
                    <Link to="/member/request-syllabus">Request Syllabus</Link>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-dashed divide-[#D1C3B5]">
                {requests.slice(0, 5).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#584640]">
                        {req.syllabusTitle}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6E655F] tabular-nums">
                        {req.requestId} &middot; {req.language} &middot; {formatDate(req.submittedAt || req.createdAt)}
                      </p>
                    </div>
                    <RequestStatusLabel status={req.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Latest Request Timeline */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle>Latest Status Timeline</CardTitle>
            <CardDescription>
              {latestRequest
                ? `${latestRequest.requestId} · ${latestRequest.syllabusTitle}`
                : 'Updates appear once you submit a request'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : (
              <RequestTimeline items={history} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recently Issued Syllabuses (Hidayat Library SearchBook Card Pattern) */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Recently Issued Syllabuses</CardTitle>
            <CardDescription>Materials officially assigned to your account</CardDescription>
          </div>
          <Button variant="soft" size="sm" className="rounded-full px-3.5" asChild>
            <Link to="/member/my-syllabuses">
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : issuances.length === 0 ? (
            <EmptyState
              icon={<BookOpenCheck className="h-5 w-5" />}
              title="No syllabuses issued yet"
              description="Once an administrator approves and issues a syllabus to you or your class, it will appear here for viewing and download."
            />
          ) : (
            <div className="grid gap-5 pt-2 sm:grid-cols-2 lg:grid-cols-3">
              {issuances.slice(0, 3).map((item) => (
                <Link
                  key={item.id}
                  to="/member/my-syllabuses"
                  className="group relative flex gap-3.5 rounded-xl border border-[#D1C3B5] bg-[#EEE5DA]/60 p-3.5 transition-all duration-200 hover:bg-white hover:border-[#7E655D] hl-card-shadow"
                >
                  <img
                    src={pickFallbackCover(item.subject)}
                    alt={item.syllabusTitle}
                    referrerPolicy="no-referrer"
                    className="-mt-5 -ml-1 h-24 w-16 shrink-0 rounded-md border border-[#7E655D] object-cover shadow-md"
                  />
                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[#584640] line-clamp-2 group-hover:text-[#7E655D]">
                        {item.syllabusTitle}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="rounded-sm bg-[#7E655D] px-2 py-0.5 text-[10px] font-medium text-white">
                          {item.subject}
                        </span>
                        <span className="rounded-sm bg-[#7E655D]/85 px-2 py-0.5 text-[10px] font-medium text-white">
                          {item.language}
                        </span>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] font-medium text-[#7E655D] tabular-nums">
                      Issued {formatDate(item.issuedAt || item.createdAt)} &rarr;
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageWrapper>
  );
}
