import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Library,
  FileText,
  Eye,
  FilePlus2,
  RotateCcw,
  BookOpen,
  Languages,
  Layers,
  GraduationCap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { listSyllabuses, listClassCategories, listClasses } from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import {
  ACADEMIC_YEARS,
  ASSETS,
  SYLLABUS_LANGUAGES,
  SYLLABUS_LEVELS,
  SYLLABUS_TYPES,
  getLanguageAsset,
} from '../../constants/assets';
import { formatDate } from '../../lib/utils';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { PdfPreviewDialog } from '../../components/common/PdfPreviewDialog';
import { Card, CardContent } from '../../components/ui/card';
import { SearchBar } from '../../components/ui/search-bar';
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
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../components/ui/dialog';
import { EmptyState, Skeleton } from '../../components/ui/primitives';
import type { ClassCategory, ClassRecord, StoredFileMeta, SyllabusRecord } from '../../types';

function pickFallbackCover(subject: string): string {
  const s = subject.toLowerCase();
  if (s.includes('quran') || s.includes('tafsir')) return ASSETS.covers.quran;
  if (s.includes('fiqh') || s.includes('arabic')) return ASSETS.covers.fiqh;
  return ASSETS.covers.history;
}

export function SyllabusCataloguePage() {
  const { isAdminView } = useAuth();
  const [syllabuses, setSyllabuses] = useState<SyllabusRecord[]>([]);
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const [selected, setSelected] = useState<SyllabusRecord | null>(null);
  const [previewFile, setPreviewFile] = useState<StoredFileMeta | null>(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      listSyllabuses(!isAdminView),
      listClassCategories(true),
      listClasses(true),
    ])
      .then(([sylls, cats, cls]) => {
        setSyllabuses(
          sylls.filter(
            (s) => s.publicationStatus === 'published' && (isAdminView || s.isVisibleToMembers),
          ),
        );
        setCategories(cats);
        setClasses(cls);
      })
      .catch((err) => toast.error(extractFriendlyError(err)))
      .finally(() => setLoading(false));
  }, [isAdminView]);

  const subjects = useMemo(
    () => Array.from(new Set(syllabuses.map((s) => s.subject).filter(Boolean))).sort(),
    [syllabuses],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return syllabuses.filter((s) => {
      if (catFilter !== 'all' && s.classCategoryId !== catFilter) return false;
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (subjectFilter !== 'all' && s.subject !== subjectFilter) return false;
      if (langFilter !== 'all' && s.language !== langFilter) return false;
      if (levelFilter !== 'all' && s.level !== levelFilter) return false;
      if (yearFilter !== 'all' && s.academicYear !== yearFilter) return false;
      if (typeFilter !== 'all' && s.syllabusType !== typeFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.subject.toLowerCase().includes(q)
      );
    });
  }, [
    syllabuses,
    search,
    catFilter,
    classFilter,
    subjectFilter,
    langFilter,
    levelFilter,
    yearFilter,
    typeFilter,
  ]);

  const resetFilters = () => {
    setSearch('');
    setCatFilter('all');
    setClassFilter('all');
    setSubjectFilter('all');
    setLangFilter('all');
    setLevelFilter('all');
    setYearFilter('all');
    setTypeFilter('all');
  };

  return (
    <PageWrapper
      title="Syllabus Catalogue"
      description="Explore approved, published Shia Islamic educational syllabuses available across classes and languages."
      actions={
        isAdminView ? (
          <Button asChild size="sm" variant="earth" className="rounded-full px-4">
            <Link to="/admin/syllabuses">Manage Syllabuses</Link>
          </Button>
        ) : undefined
      }
    >
      {/* Hidayat Library Multi-facet Search & Filter Bar */}
      <Card variant="dashed" className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search syllabus by title, code, subject, or description…"
            className="flex-1"
          />
          <Button variant="soft" size="default" onClick={resetFilters} className="h-11 rounded-xl">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>

        {/* Category Quick Pills (Hidayat Library Filter Strip) */}
        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                catFilter === 'all'
                  ? 'bg-[#7E655D] text-white shadow-xs'
                  : 'border border-dashed border-[#D1C3B5] bg-[#FBF8F5] text-[#584640] hover:border-[#7E655D]'
              }`}
            >
              All Categories ({syllabuses.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(catFilter === c.id ? 'all' : c.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                  catFilter === c.id
                    ? 'bg-[#7E655D] text-white shadow-xs'
                    : 'border border-dashed border-[#D1C3B5] bg-[#FBF8F5] text-[#584640] hover:border-[#7E655D]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger><SelectValue placeholder="Class" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={subjectFilter} onValueChange={setSubjectFilter}>
            <SelectTrigger><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {subjects.map((subj) => (
                <SelectItem key={subj} value={subj}>{subj}</SelectItem>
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

          <Select value={levelFilter} onValueChange={setLevelFilter}>
            <SelectTrigger><SelectValue placeholder="Level" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              {SYLLABUS_LEVELS.map((l) => (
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

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {SYLLABUS_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-96 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Library className="h-5 w-5" />}
          title="No published syllabuses found"
          description="No catalogue entries matched your active filters. Reset filters or check back once administrators publish new syllabuses."
          action={
            <Button variant="outline" onClick={resetFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const coverSrc = item.coverImage?.url || pickFallbackCover(item.subject);
            const resourceCount = (item.pdfDocument ? 1 : 0) + (item.attachments?.length || 0);
            return (
              <Card
                key={item.id}
                className="group flex flex-col overflow-hidden border-[#D1C3B5] bg-white transition-all duration-200 hover:border-[#7E655D] hover:-translate-y-0.5"
              >
                {/* Hidayat Library 3D Perspective Book Showcase Stage */}
                <div
                  onClick={() => setSelected(item)}
                  className="hl-book-stage relative flex cursor-pointer items-center justify-center overflow-hidden border-b border-dashed border-[#D1C3B5] bg-[#EEE5DA]/65 py-6"
                  style={{
                    backgroundImage: `linear-gradient(180deg, rgba(238,229,218,0.82), rgba(251,248,245,0.9)), url('${ASSETS.pattern}')`,
                    backgroundSize: 'cover, 180px 180px',
                  }}
                >
                  <span className="absolute left-3.5 top-3.5 rounded-md bg-[#7E655D] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow-xs">
                    {item.code}
                  </span>
                  <span className="absolute right-3.5 top-3.5 flex items-center gap-1 rounded-full border border-[#D1C3B5] bg-white/90 px-2 py-0.5 text-[10px] font-medium text-[#584640]">
                    <img
                      src={getLanguageAsset(item.language)}
                      alt=""
                      aria-hidden="true"
                      className="h-3.5 w-3.5 rounded-sm object-cover"
                    />
                    {item.language}
                  </span>

                  <div className="hl-book mt-2">
                    <div className="hl-book-cover">
                      <img
                        src={coverSrc}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                <CardContent className="flex flex-1 flex-col justify-between p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-sm bg-[#7E655D] px-2 py-0.5 text-[10px] font-medium text-white">
                        {item.classCategoryName || 'General'}
                      </span>
                      <span className="rounded-sm border border-[#D1C3B5] bg-[#FBF8F5] px-2 py-0.5 text-[10px] font-medium text-[#584640]">
                        {item.level}
                      </span>
                      {typeof item.stockQuantity === 'number' && (
                        <span
                          className={`rounded-sm border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                            item.stockQuantity === 0
                              ? 'border-red-200 bg-red-50 text-red-800'
                              : item.stockQuantity <= (item.lowStockThreshold ?? 10)
                                ? 'border-[#F6C582] bg-[#FFDCAC]/70 text-amber-950'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {item.stockQuantity === 0
                            ? 'Out of stock'
                            : `${item.stockQuantity} in stock`}
                        </span>
                      )}
                      <span className="text-[11px] text-[#6E655F] tabular-nums">
                        &middot; {item.academicYear}
                      </span>
                    </div>

                    <h3
                      onClick={() => setSelected(item)}
                      className="cursor-pointer font-serif text-lg font-bold leading-snug text-[#7E655D] transition-colors group-hover:text-[#584640] line-clamp-2"
                    >
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#6E655F] line-clamp-2 leading-relaxed">
                      {item.description || 'Structured Islamic educational syllabus.'}
                    </p>
                    <p className="pt-0.5 text-xs font-medium text-[#584640]">
                      {item.subject}
                      {item.className ? ` · ${item.className}` : ''}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-dashed border-[#D1C3B5]/80 pt-3.5">
                    <span className="text-[11px] text-[#807873] tabular-nums">
                      {resourceCount} {resourceCount === 1 ? 'resource' : 'resources'} &middot;{' '}
                      {formatDate(item.updatedAt, 'dd MMM')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="soft" onClick={() => setSelected(item)}>
                        View
                      </Button>
                      {!isAdminView && (
                        <Button size="sm" variant="earth" asChild>
                          <Link to={`/member/request-syllabus?syllabusId=${item.id}`}>
                            Request
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Hidayat Library-Inspired Book Detail Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent size="lg" className="min-h-0 overflow-hidden border-[#D1C3B5]">
          {selected && (
            <>
              {/* Blurred Cover Backdrop Header */}
              <div
                className="relative flex h-48 items-end justify-center overflow-hidden bg-cover bg-center"
                style={{
                  backgroundImage: `url(${selected.coverImage?.url || pickFallbackCover(selected.subject)})`,
                }}
              >
                <div className="absolute inset-0 bg-[#302A27]/55 backdrop-blur-md" />
                <div className="relative z-10 -mb-10 h-40 w-32 overflow-hidden rounded-2xl border-4 border-[#FBF8F5] bg-[#EEE5DA] shadow-xl">
                  <img
                    src={selected.coverImage?.url || pickFallbackCover(selected.subject)}
                    alt={selected.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <DialogBody className="pb-[5rem] min-h-0 page-wrapper-bg -mt-4 rounded-t-3xl pt-12 space-y-5">
                <div className="text-center space-y-1.5">
                  <DialogTitle className="font-serif text-xl font-bold text-[#7E655D] sm:text-2xl">
                    {selected.title}
                  </DialogTitle>
                  <DialogDescription className="text-xs font-medium text-[#584640]">
                    {selected.code} &middot; {selected.subject} &middot; {selected.academicYear}
                  </DialogDescription>
                </div>

                {/* Hidayat Library BookInfo Translucent Dashed Strip */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-dashed border-[#D1C3B5] bg-[#EEE5DA]/55 p-3.5 text-center backdrop-blur-xs sm:grid-cols-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#7E655D]">{selected.classCategoryName || 'General'}</p>
                    <p className="flex items-center justify-center gap-1 text-[11px] text-[#6E655F]">
                      <Layers className="h-3 w-3" /> Category
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#7E655D]">{selected.language}</p>
                    <p className="flex items-center justify-center gap-1 text-[11px] text-[#6E655F]">
                      <Languages className="h-3 w-3" /> Language
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#7E655D]">{selected.level}</p>
                    <p className="flex items-center justify-center gap-1 text-[11px] text-[#6E655F]">
                      <GraduationCap className="h-3 w-3" /> Level
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#7E655D]">
                      {typeof selected.stockQuantity === 'number'
                        ? `${selected.stockQuantity} Copies`
                        : selected.syllabusType || 'Core'}
                    </p>
                    <p className="flex items-center justify-center gap-1 text-[11px] text-[#6E655F]">
                      <BookOpen className="h-3 w-3" />{' '}
                      {typeof selected.stockQuantity === 'number' ? 'Current Stock' : 'Format'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#D1C3B5]/80 bg-white/90 p-4 space-y-2">
                  <p className="text-sm leading-relaxed text-[#302A27]">{selected.description}</p>
                  {selected.className && (
                    <p className="text-xs text-[#6E655F]">
                      Applicable Class:{' '}
                      <strong className="text-[#584640]">{selected.className}</strong>
                    </p>
                  )}
                </div>

                {selected.topics?.length > 0 && (
                  <div className="rounded-xl border border-[#D1C3B5]/80 bg-white/90 p-4">
                    <h4 className="font-serif text-base font-bold text-[#7E655D]">
                      Topics & Chapters
                    </h4>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-[#302A27]">
                      {selected.topics.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {selected.learningObjectives?.length > 0 && (
                  <div className="rounded-xl border border-[#D1C3B5]/80 bg-white/90 p-4">
                    <h4 className="font-serif text-base font-bold text-[#7E655D]">
                      Learning Objectives
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#302A27]">
                      {selected.learningObjectives.map((obj, i) => (
                        <li key={i}>{obj}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selected.instructions && (
                  <div className="rounded-xl border border-dashed border-[#D1C3B5] bg-white/85 p-4">
                    <h4 className="text-xs font-semibold text-[#584640]">Usage Instructions</h4>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#302A27]">
                      {selected.instructions}
                    </p>
                  </div>
                )}

                {(selected.pdfDocument || selected.attachments?.length > 0) && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[#584640]">Available Resources</h4>
                    <div className="flex flex-wrap gap-2">
                      {selected.pdfDocument && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPreviewFile(selected.pdfDocument!)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview PDF ({selected.pdfDocument.name})
                        </Button>
                      )}
                      {selected.attachments?.map((att, idx) => (
                        <Button
                          key={idx}
                          size="sm"
                          variant="soft"
                          onClick={() => setPreviewFile(att)}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {att.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </DialogBody>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                {!isAdminView && (
                  <Button variant="earth" asChild>
                    <Link to={`/member/request-syllabus?syllabusId=${selected.id}`}>
                      <FilePlus2 className="h-4 w-4" />
                      Request This Syllabus
                    </Link>
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <PdfPreviewDialog file={previewFile} onClose={() => setPreviewFile(null)} />
    </PageWrapper>
  );
}
