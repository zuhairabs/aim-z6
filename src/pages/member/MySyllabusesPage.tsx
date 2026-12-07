import { useEffect, useState, useMemo } from 'react';
import { FileText, Download, Eye, BookOpenCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { listSyllabusIssuances } from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { ASSETS } from '../../constants/assets';
import { formatDate } from '../../lib/utils';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { PdfPreviewDialog } from '../../components/common/PdfPreviewDialog';
import { Card, CardContent } from '../../components/ui/card';
import { SearchBar } from '../../components/ui/search-bar';
import { Button } from '../../components/ui/button';
import { EmptyState, Skeleton } from '../../components/ui/primitives';
import type { StoredFileMeta, SyllabusIssuance } from '../../types';

function pickFallbackCover(subject: string): string {
  const s = subject.toLowerCase();
  if (s.includes('quran') || s.includes('tafsir')) return ASSETS.covers.quran;
  if (s.includes('fiqh') || s.includes('arabic')) return ASSETS.covers.fiqh;
  return ASSETS.covers.history;
}

export function MySyllabusesPage() {
  const { appUser } = useAuth();
  const uid = appUser?.uid;

  const [items, setItems] = useState<SyllabusIssuance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<{ file: StoredFileMeta; title: string } | null>(null);

  useEffect(() => {
    if (!uid) return;
    setLoading(true);
    listSyllabusIssuances(uid)
      .then(setItems)
      .catch((err) => toast.error(extractFriendlyError(err)))
      .finally(() => setLoading(false));
  }, [uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.syllabusTitle.toLowerCase().includes(q) ||
        i.subject.toLowerCase().includes(q) ||
        i.language.toLowerCase().includes(q) ||
        (i.syllabusCode || '').toLowerCase().includes(q),
    );
  }, [items, search]);

  return (
    <PageWrapper
      title="My Syllabuses"
      description="All syllabuses officially issued to you individually or through class-wide distribution."
    >
      <Card variant="dashed" className="p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search issued syllabuses by title, code, or subject…"
          className="max-w-xl"
        />
      </Card>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpenCheck className="h-5 w-5" />}
          title={items.length === 0 ? 'No issued syllabuses yet' : 'No matching syllabuses'}
          description={
            items.length === 0
              ? 'When an administrator approves and issues a syllabus to your account, it will appear here along with PDF downloads and instructions.'
              : 'Try a different search keyword.'
          }
        />
      ) : (
        <div className="grid gap-6 pt-2 md:grid-cols-2">
          {filtered.map((item) => (
            <Card
              key={item.id}
              className="flex flex-col justify-between overflow-visible border-[#D1C3B5] bg-white hover:border-[#7E655D]"
            >
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex items-start gap-4">
                  <img
                    src={pickFallbackCover(item.subject)}
                    alt={item.syllabusTitle}
                    referrerPolicy="no-referrer"
                    className="-mt-8 h-28 w-20 shrink-0 rounded-lg border border-[#7E655D] object-cover shadow-md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-[#7E655D] tabular-nums">
                      {item.syllabusCode || 'Syllabus'} &middot; {item.academicYear} &middot;{' '}
                      {item.issuanceType === 'class_wide'
                        ? 'Class Distribution'
                        : `Ref ${item.requestId || 'Direct'}`}
                    </p>
                    <h3 className="mt-1 font-serif text-lg font-bold leading-snug text-[#7E655D]">
                      {item.syllabusTitle}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="rounded-sm bg-[#7E655D] px-2 py-0.5 text-[10px] font-medium text-white">
                        {item.subject}
                      </span>
                      <span className="rounded-sm bg-[#7E655D]/85 px-2 py-0.5 text-[10px] font-medium text-white">
                        {item.language}
                      </span>
                      <span className="rounded-sm border border-[#D1C3B5] bg-[#FBF8F5] px-2 py-0.5 text-[10px] font-medium text-[#584640]">
                        {item.level}
                      </span>
                      {typeof item.quantityIssued === 'number' && (
                        <span className="rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 tabular-nums">
                          {item.quantityIssued} {item.quantityIssued === 1 ? 'copy' : 'copies'}
                        </span>
                      )}
                      {item.isPartial && (
                        <span className="rounded-sm border border-[#F6C582] bg-[#FFDCAC]/70 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                          Partial Supply
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Hidayat Library BookInfo-style Metadata Strip */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-dashed border-[#D1C3B5] bg-[#EEE5DA]/45 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="text-[11px] text-[#6E655F]">Issue Date</span>
                    <p className="mt-0.5 font-semibold text-[#584640] tabular-nums">
                      {formatDate(item.issuedAt || item.createdAt)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#6E655F]">Issued By</span>
                    <p className="mt-0.5 font-semibold text-[#584640]">{item.issuedByName}</p>
                  </div>
                </div>

                {item.instructions && (
                  <div>
                    <p className="text-xs font-semibold text-[#584640]">Instructions</p>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#6E655F]">
                      {item.instructions}
                    </p>
                  </div>
                )}

                {item.remarks && (
                  <p className="rounded-xl border border-dashed border-[#D1C3B5] bg-[#FBF8F5] px-3 py-2 text-xs text-[#584640]">
                    Note: {item.remarks}
                  </p>
                )}

                {/* Document actions */}
                <div className="space-y-2 pt-1">
                  {item.pdfDocument ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="earth"
                        onClick={() =>
                          setPreview({ file: item.pdfDocument!, title: item.syllabusTitle })
                        }
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View PDF
                      </Button>
                      <Button size="sm" variant="soft" asChild>
                        <a
                          href={item.pdfDocument.url}
                          download={item.pdfDocument.name}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download PDF
                        </a>
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#807873]">
                      No digital PDF attached (printed / physical copy distribution).
                    </p>
                  )}

                  {item.attachments?.length > 0 && (
                    <div className="pt-2 space-y-1">
                      <p className="text-[11px] font-medium text-[#6E655F]">
                        Additional Attachments
                      </p>
                      {item.attachments.map((att, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPreview({ file: att, title: att.name })}
                          className="flex items-center gap-1.5 text-xs font-medium text-[#314F6A] hover:underline cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>{att.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <PdfPreviewDialog
        file={preview?.file ?? null}
        title={preview?.title}
        onClose={() => setPreview(null)}
      />
    </PageWrapper>
  );
}
