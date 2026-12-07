import { useEffect, useState, useMemo, useCallback } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Archive,
  Send,
  Eye,
  Loader2,
  BookMarked,
  Boxes,
} from 'lucide-react';
import { toast } from 'sonner';
import type { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import {
  listSyllabuses,
  listClassCategories,
  listClasses,
  listMembers,
  listSyllabusIssuances,
  createSyllabusRecord,
  updateSyllabusRecord,
  deleteSyllabusRecord,
  adjustSyllabusStock,
  issueSyllabusToClass,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { syllabusFormSchema } from '../../schemas';
import {
  ACADEMIC_YEARS,
  SYLLABUS_LANGUAGES,
  SYLLABUS_LEVELS,
  SYLLABUS_SUBJECTS,
  SYLLABUS_TYPES,
} from '../../constants/assets';
import { formatDate } from '../../lib/utils';
import type {
  ClassCategory,
  ClassRecord,
  PublicationStatus,
  StoredFileMeta,
  SyllabusRecord,
} from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { PdfPreviewDialog } from '../../components/common/PdfPreviewDialog';
import {
  CloudinarySingleUploader,
  CloudinaryMultiUploader,
} from '../../components/forms/CloudinaryUploader';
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
  Switch,
  PublicationStatusLabel,
  EmptyState,
  Skeleton,
} from '../../components/ui/primitives';

type FormValues = z.input<typeof syllabusFormSchema>;

export function AdminSyllabusesPage() {
  const { appUser, isSuperAdmin, settings } = useAuth();
  const [syllabuses, setSyllabuses] = useState<SyllabusRecord[]>([]);
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [pubFilter, setPubFilter] = useState<'all' | PublicationStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SyllabusRecord | null>(null);
  const [coverImage, setCoverImage] = useState<StoredFileMeta | null>(null);
  const [pdfDocument, setPdfDocument] = useState<StoredFileMeta | null>(null);
  const [attachments, setAttachments] = useState<StoredFileMeta[]>([]);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SyllabusRecord | null>(null);
  const [previewFile, setPreviewFile] = useState<StoredFileMeta | null>(null);

  // Quick stock adjustment modal
  const [stockTarget, setStockTarget] = useState<SyllabusRecord | null>(null);
  const [stockMode, setStockMode] = useState<'add' | 'set'>('add');
  const [stockDelta, setStockDelta] = useState<number>(10);
  const [adjustingStock, setAdjustingStock] = useState(false);

  // Class-wide distribution modal
  const [distTarget, setDistTarget] = useState<SyllabusRecord | null>(null);
  const [distClassId, setDistClassId] = useState('');
  const [distInstructions, setDistInstructions] = useState('');
  const [distRemarks, setDistRemarks] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [distributing, setDistributing] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(syllabusFormSchema),
    defaultValues: {
      title: '',
      code: '',
      description: '',
      classCategoryId: '',
      classId: '',
      subject: SYLLABUS_SUBJECTS[0],
      language: 'English',
      level: 'Intermediate',
      academicYear: settings.defaultAcademicYear || '2026-2027',
      syllabusType: SYLLABUS_TYPES[0],
      topicsText: '',
      objectivesText: '',
      instructions: '',
      stockQuantity: 25,
      lowStockThreshold: 10,
      isVisibleToMembers: true,
      publicationStatus: 'draft',
    },
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, c, cl] = await Promise.all([
        listSyllabuses(false),
        listClassCategories(),
        listClasses(),
      ]);
      setSyllabuses(s);
      setCategories(c);
      setClasses(cl);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setCoverImage(null);
    setPdfDocument(null);
    setAttachments([]);
    form.reset({
      title: '',
      code: '',
      description: '',
      classCategoryId: categories[0]?.id || '',
      classId: '',
      subject: SYLLABUS_SUBJECTS[0],
      language: 'English',
      level: 'Intermediate',
      academicYear: settings.defaultAcademicYear || '2026-2027',
      syllabusType: SYLLABUS_TYPES[0],
      topicsText: '',
      objectivesText: '',
      instructions: '',
      stockQuantity: 25,
      lowStockThreshold: 10,
      isVisibleToMembers: true,
      publicationStatus: 'published',
    });
    setModalOpen(true);
  };

  const openEdit = (item: SyllabusRecord) => {
    setEditing(item);
    setCoverImage(item.coverImage ?? null);
    setPdfDocument(item.pdfDocument ?? null);
    setAttachments(item.attachments || []);
    form.reset({
      title: item.title,
      code: item.code,
      description: item.description || '',
      classCategoryId: item.classCategoryId || '',
      classId: item.classId || '',
      subject: item.subject,
      language: item.language,
      level: item.level,
      academicYear: item.academicYear,
      syllabusType: item.syllabusType || SYLLABUS_TYPES[0],
      topicsText: (item.topics || []).join('\n'),
      objectivesText: (item.learningObjectives || []).join('\n'),
      instructions: item.instructions || '',
      stockQuantity: item.stockQuantity ?? 0,
      lowStockThreshold: item.lowStockThreshold ?? 10,
      isVisibleToMembers: item.isVisibleToMembers,
      publicationStatus: item.publicationStatus,
    });
    setModalOpen(true);
  };

  const onSubmit = form.handleSubmit(async (raw) => {
    const values = syllabusFormSchema.parse(raw);
    const cat = categories.find((c) => c.id === values.classCategoryId);
    const cls = classes.find((c) => c.id === values.classId);

    const topics = values.topicsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);
    const learningObjectives = values.objectivesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 30);

    const payload = {
      title: values.title,
      code: values.code.toUpperCase(),
      description: values.description,
      classCategoryId: values.classCategoryId,
      classCategoryName: cat?.name || '',
      classId: values.classId || '',
      className: cls?.name || '',
      subject: values.subject,
      language: values.language,
      level: values.level,
      academicYear: values.academicYear,
      syllabusType: values.syllabusType,
      topics,
      learningObjectives,
      instructions: values.instructions,
      stockQuantity: values.stockQuantity,
      lowStockThreshold: values.lowStockThreshold,
      coverImage,
      pdfDocument,
      attachments,
      isVisibleToMembers: values.isVisibleToMembers,
      publicationStatus: values.publicationStatus,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateSyllabusRecord(editing.id, payload);
        toast.success(`Updated syllabus ${payload.code}.`);
      } else {
        await createSyllabusRecord(payload);
        toast.success(`Created syllabus ${payload.code}.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  });

  const handleArchiveToggle = async (item: SyllabusRecord) => {
    const next: PublicationStatus =
      item.publicationStatus === 'archived' ? 'published' : 'archived';
    try {
      await updateSyllabusRecord(item.id, {
        publicationStatus: next,
        isVisibleToMembers: next === 'published' ? item.isVisibleToMembers : false,
      });
      toast.success(next === 'archived' ? 'Syllabus archived.' : 'Syllabus restored & published.');
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSyllabusRecord(deleteTarget.id);
      toast.success('Syllabus deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const handleClassDistribute = async () => {
    if (!distTarget || !distClassId || !appUser) return;
    const targetClass = classes.find((c) => c.id === distClassId);
    if (!targetClass) return;

    setDistributing(true);
    try {
      const [classMembers, allIssuances] = await Promise.all([
        listMembers(targetClass.id),
        listSyllabusIssuances(),
      ]);

      const skipSet = new Set<string>();
      if (skipDuplicates) {
        for (const iss of allIssuances) {
          if (
            iss.syllabusId === distTarget.id &&
            iss.academicYear === (targetClass.academicYear || distTarget.academicYear)
          ) {
            skipSet.add(iss.memberUid);
          }
        }
      }

      const res = await issueSyllabusToClass({
        classRecord: targetClass,
        members: classMembers,
        syllabus: distTarget,
        instructions: distInstructions.trim(),
        remarks: distRemarks.trim(),
        issuerName: appUser.displayName,
        skipExistingUids: skipSet,
      });

      if (res.issuedCount === 0) {
        toast.info(
          res.skippedCount > 0
            ? `All ${res.skippedCount} active members already received this syllabus.`
            : 'No active members found in the selected class.',
        );
      } else {
        toast.success(
          `Issued to ${res.issuedCount} member${res.issuedCount > 1 ? 's' : ''}${
            res.skippedCount ? ` (${res.skippedCount} skipped as already issued)` : ''
          }.`,
        );
      }
      setDistTarget(null);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setDistributing(false);
    }
  };

  const handleAdjustStock = async () => {
    if (!stockTarget) return;
    const current = stockTarget.stockQuantity ?? 0;
    const nextQty = stockMode === 'add' ? current + stockDelta : stockDelta;
    setAdjustingStock(true);
    try {
      await adjustSyllabusStock(stockTarget.id, Math.max(0, nextQty));
      toast.success(
        `Updated stock for ${stockTarget.code} to ${Math.max(0, nextQty)} copies.`,
      );
      setStockTarget(null);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setAdjustingStock(false);
    }
  };

  const stockSummary = useMemo(() => {
    const activeSylls = syllabuses.filter((s) => s.publicationStatus !== 'archived');
    const totalCopies = activeSylls.reduce((sum, s) => sum + (s.stockQuantity ?? 0), 0);
    const lowStock = activeSylls.filter((s) => {
      const qty = s.stockQuantity ?? 0;
      const threshold = s.lowStockThreshold ?? 10;
      return qty > 0 && qty <= threshold;
    }).length;
    const outOfStock = activeSylls.filter((s) => (s.stockQuantity ?? 0) === 0).length;
    return { totalCopies, lowStock, outOfStock };
  }, [syllabuses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return syllabuses.filter((s) => {
      if (pubFilter !== 'all' && s.publicationStatus !== pubFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.subject.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q)
      );
    });
  }, [syllabuses, search, pubFilter]);

  return (
    <PageWrapper
      title="Syllabus Management"
      description="Create, upload PDFs and cover art via Cloudinary, publish to the member catalogue, archive legacy records, or distribute to an entire class."
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Syllabus
        </Button>
      }
    >
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <KpiCard
          label="Total Stock Copies"
          value={stockSummary.totalCopies}
          tone="warm"
          loading={loading}
        />
        <KpiCard
          label="Low Stock Syllabuses"
          value={stockSummary.lowStock}
          tone="slate"
          loading={loading}
        />
        <KpiCard
          label="Out of Stock"
          value={stockSummary.outOfStock}
          tone="alert"
          loading={loading}
        />
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#807873]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, code, subject, or language…"
              className="pl-9"
            />
          </div>
          <Select value={pubFilter} onValueChange={(v) => setPubFilter(v as typeof pubFilter)}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookMarked className="h-5 w-5" />}
          title="No syllabus records yet"
          description="Create your first master syllabus record independently of member requests."
          action={<Button onClick={openCreate}>Add Syllabus</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 font-medium text-[#584640]">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category / Class</th>
                  <th className="px-4 py-3">Language · Level</th>
                  <th className="px-4 py-3">Current Stock</th>
                  <th className="px-4 py-3">PDF</th>
                  <th className="px-4 py-3">Visibility</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FBF8F5]">
                    <td className="px-4 py-3 font-medium text-[#314F6A] tabular-nums whitespace-nowrap">
                      {s.code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#302A27] line-clamp-1">{s.title}</p>
                      <p className="text-[11px] text-[#6E655F]">{s.subject}</p>
                    </td>
                    <td className="px-4 py-3 text-[#584640]">
                      <p>{s.classCategoryName || '—'}</p>
                      {s.className && <p className="text-[11px] text-[#807873]">{s.className}</p>}
                    </td>
                    <td className="px-4 py-3 text-[#6E655F] whitespace-nowrap">
                      {s.language} · {s.level}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {(() => {
                        const qty = s.stockQuantity ?? 0;
                        const threshold = s.lowStockThreshold ?? 10;
                        const badgeClass =
                          qty === 0
                            ? 'bg-red-50 text-red-800 border-red-200'
                            : qty <= threshold
                              ? 'bg-[#FFDCAC]/70 text-amber-900 border-[#F6C582]'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200';
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setStockTarget(s);
                              setStockMode('add');
                              setStockDelta(10);
                            }}
                            title="Click to adjust stock"
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums cursor-pointer hover:opacity-85 ${badgeClass}`}
                          >
                            <Boxes className="h-3 w-3" />
                            {qty === 0 ? 'Out of stock' : `${qty} in stock`}
                          </button>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {s.pdfDocument ? (
                        <button
                          type="button"
                          onClick={() => setPreviewFile(s.pdfDocument!)}
                          className="inline-flex items-center gap-1 font-medium text-[#314F6A] hover:underline cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                      ) : (
                        <span className="text-[#807873]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#6E655F] whitespace-nowrap">
                      {s.isVisibleToMembers ? 'Visible' : 'Hidden'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PublicationStatusLabel status={s.publicationStatus} />
                    </td>
                    <td className="px-4 py-3 text-[#6E655F] tabular-nums whitespace-nowrap">
                      {formatDate(s.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {s.publicationStatus === 'published' && (
                          <Button
                            size="sm"
                            variant="soft"
                            onClick={() => {
                              setDistTarget(s);
                              setDistClassId(s.classId || classes[0]?.id || '');
                              setDistInstructions(s.instructions || '');
                              setDistRemarks('');
                              setSkipDuplicates(true);
                            }}
                            title="Distribute to entire class"
                          >
                            <Send className="h-3 w-3" />
                            Issue Class
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" onClick={() => openEdit(s)} title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleArchiveToggle(s)}
                          title={s.publicationStatus === 'archived' ? 'Restore' : 'Archive'}
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                        {isSuperAdmin && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-[#EE6166] hover:bg-red-50"
                            onClick={() => setDeleteTarget(s)}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Syllabus Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent size="xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Syllabus' : 'Create Syllabus Record'}</DialogTitle>
            <DialogDescription>
              Files are uploaded directly to Cloudinary and linked to
              this syllabus.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <form id="syllabus-form" onSubmit={onSubmit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="syl-title">Syllabus Title *</Label>
                  <Input id="syl-title" {...form.register('title')} />
                  {form.formState.errors.title && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.title.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="syl-code">Syllabus Code *</Label>
                  <Input id="syl-code" placeholder="FIQ-SEC-201" {...form.register('code')} />
                  {form.formState.errors.code && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.code.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Class Category *</Label>
                  <Controller
                    control={form.control}
                    name="classCategoryId"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                        <SelectContent>
                          {categories.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Applicable Class (Optional)</Label>
                  <Controller
                    control={form.control}
                    name="classId"
                    render={({ field }) => (
                      <Select
                        value={field.value || '__all__'}
                        onValueChange={(v) => field.onChange(v === '__all__' ? '' : v)}
                      >
                        <SelectTrigger><SelectValue placeholder="All classes in category" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">All classes in category</SelectItem>
                          {classes.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Subject *</Label>
                  <Controller
                    control={form.control}
                    name="subject"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SYLLABUS_SUBJECTS.map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Language *</Label>
                  <Controller
                    control={form.control}
                    name="language"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SYLLABUS_LANGUAGES.map((l) => (
                            <SelectItem key={l} value={l}>{l}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Level *</Label>
                  <Controller
                    control={form.control}
                    name="level"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SYLLABUS_LEVELS.map((l) => (
                            <SelectItem key={l} value={l}>{l}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Academic Year *</Label>
                  <Controller
                    control={form.control}
                    name="academicYear"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ACADEMIC_YEARS.map((y) => (
                            <SelectItem key={y} value={y}>{y}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Syllabus Type *</Label>
                  <Controller
                    control={form.control}
                    name="syllabusType"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SYLLABUS_TYPES.map((t) => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Publication Status</Label>
                  <Controller
                    control={form.control}
                    name="publicationStatus"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="draft">Draft</SelectItem>
                          <SelectItem value="published">Published</SelectItem>
                          <SelectItem value="archived">Archived</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="syl-stock">Current Stock (Copies)</Label>
                  <Input
                    id="syl-stock"
                    type="number"
                    min={0}
                    max={100000}
                    className="tabular-nums"
                    {...form.register('stockQuantity')}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="syl-threshold">Low Stock Alert Threshold</Label>
                  <Input
                    id="syl-threshold"
                    type="number"
                    min={0}
                    max={10000}
                    className="tabular-nums"
                    {...form.register('lowStockThreshold')}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2 self-end h-10">
                  <Label htmlFor="vis-toggle" className="cursor-pointer">
                    Visible in Member Catalogue
                  </Label>
                  <Controller
                    control={form.control}
                    name="isVisibleToMembers"
                    render={({ field }) => (
                      <Switch
                        id="vis-toggle"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="syl-desc">Description</Label>
                <Textarea id="syl-desc" {...form.register('description')} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="syl-topics">Topics / Chapters (one per line)</Label>
                  <Textarea
                    id="syl-topics"
                    placeholder="Chapter 1: Foundations&#10;Chapter 2: Rulings of Purity"
                    {...form.register('topicsText')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="syl-obj">Learning Objectives (one per line)</Label>
                  <Textarea
                    id="syl-obj"
                    placeholder="Understand core principles&#10;Apply daily rulings accurately"
                    {...form.register('objectivesText')}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="syl-inst">Teacher / Member Instructions</Label>
                <Textarea id="syl-inst" {...form.register('instructions')} />
              </div>

              <div className="grid gap-4 border-t border-[#E8E0D8] pt-4 sm:grid-cols-2">
                <CloudinarySingleUploader
                  label="Cover Image"
                  folder="/syllabuses/covers"
                  kind="image"
                  value={coverImage}
                  onChange={setCoverImage}
                  helperText="3:4 vertical cover recommended"
                />
                <CloudinarySingleUploader
                  label="Primary PDF Document"
                  folder="/syllabuses/pdfs"
                  kind="pdf"
                  value={pdfDocument}
                  onChange={setPdfDocument}
                  helperText="Viewable inline & downloadable"
                />
              </div>

              <CloudinaryMultiUploader
                label="Additional Attachments"
                folder="/syllabuses/attachments"
                value={attachments}
                onChange={setAttachments}
                maxFiles={10}
              />
            </form>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="syllabus-form" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Save Changes' : 'Create Syllabus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Class-Wide Issuance Modal */}
      <Dialog open={Boolean(distTarget)} onOpenChange={(o) => !o && setDistTarget(null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Class-Wide Syllabus Distribution</DialogTitle>
            <DialogDescription>
              Issue <strong>{distTarget?.title}</strong> ({distTarget?.code}) to every active
              member of the selected class. Creates traceable member-level issuance records.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="space-y-1.5">
              <Label>Target Class *</Label>
              <Select value={distClassId} onValueChange={setDistClassId}>
                <SelectTrigger><SelectValue placeholder="Choose active class" /></SelectTrigger>
                <SelectContent>
                  {classes.filter((c) => c.active).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.categoryName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Instructions</Label>
              <Textarea
                value={distInstructions}
                onChange={(e) => setDistInstructions(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Distribution Remarks</Label>
              <Input
                value={distRemarks}
                onChange={(e) => setDistRemarks(e.target.value)}
                placeholder="e.g., Term 1 class-wide issue"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2.5">
              <Label htmlFor="skip-dup" className="cursor-pointer">
                Skip members already issued this academic year
              </Label>
              <Switch id="skip-dup" checked={skipDuplicates} onCheckedChange={setSkipDuplicates} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDistTarget(null)} disabled={distributing}>
              Cancel
            </Button>
            <Button onClick={handleClassDistribute} disabled={distributing || !distClassId}>
              {distributing && <Loader2 className="h-4 w-4 animate-spin" />}
              Distribute to Class
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Stock Adjustment Modal */}
      <Dialog open={Boolean(stockTarget)} onOpenChange={(o) => !o && setStockTarget(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Adjust Syllabus Stock</DialogTitle>
            <DialogDescription>
              {stockTarget?.title} ({stockTarget?.code}) &middot; Current stock:{' '}
              <strong>{stockTarget?.stockQuantity ?? 0}</strong> copies
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant={stockMode === 'add' ? 'earth' : 'outline'}
                onClick={() => {
                  setStockMode('add');
                  setStockDelta(10);
                }}
              >
                Add Restock Batch
              </Button>
              <Button
                type="button"
                size="sm"
                variant={stockMode === 'set' ? 'earth' : 'outline'}
                onClick={() => {
                  setStockMode('set');
                  setStockDelta(stockTarget?.stockQuantity ?? 0);
                }}
              >
                Set Exact Count
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock-val">
                {stockMode === 'add' ? 'Copies to Add (use negative to deduct)' : 'New Stock Quantity'}
              </Label>
              <Input
                id="stock-val"
                type="number"
                min={stockMode === 'set' ? 0 : -10000}
                max={100000}
                value={stockDelta}
                onChange={(e) => setStockDelta(Number(e.target.value) || 0)}
                className="tabular-nums"
              />
              <p className="text-xs text-[#6E655F] tabular-nums">
                Resulting stock:{' '}
                <strong>
                  {Math.max(
                    0,
                    stockMode === 'add'
                      ? (stockTarget?.stockQuantity ?? 0) + stockDelta
                      : stockDelta,
                  )}
                </strong>{' '}
                copies
              </p>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStockTarget(null)} disabled={adjustingStock}>
              Cancel
            </Button>
            <Button variant="earth" onClick={handleAdjustStock} disabled={adjustingStock}>
              {adjustingStock && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete syllabus permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              Consider archiving <strong>{deleteTarget?.title}</strong> instead so historical
              records stay intact. Permanent deletion cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PdfPreviewDialog file={previewFile} onClose={() => setPreviewFile(null)} />
    </PageWrapper>
  );
}
