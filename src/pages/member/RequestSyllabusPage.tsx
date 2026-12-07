import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Loader2,
  FileText,
  Users,
  UserCheck,
  User,
  Boxes,
} from 'lucide-react';
import { toast } from 'sonner';
import type { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import {
  listClassCategories,
  listClasses,
  listMembers,
  listSyllabuses,
  submitSyllabusRequest,
} from '../../services/firestore';
import { syllabusRequestSchema } from '../../schemas';
import {
  ACADEMIC_YEARS,
  SYLLABUS_LANGUAGES,
  SYLLABUS_LEVELS,
  SYLLABUS_SUBJECTS,
} from '../../constants/assets';
import { extractFriendlyError } from '../../services/firebase/errors';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input, Textarea } from '../../components/ui/input';
import { Label } from '../../components/ui/primitives';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '../../components/ui/select';
import { CloudinaryMultiUploader } from '../../components/forms/CloudinaryUploader';
import type {
  ClassCategory,
  ClassRecord,
  MemberRecord,
  RequestScope,
  StoredFileMeta,
  SyllabusRecord,
} from '../../types';

type FormValues = z.input<typeof syllabusRequestSchema>;

export function RequestSyllabusPage() {
  const { appUser, memberProfile, settings, actualRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedSyllabusId = searchParams.get('syllabusId') || '';

  const isPrivileged = actualRole === 'super_admin' || actualRole === 'app_admin';

  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>(memberProfile?.classId || '');
  const [classRoster, setClassRoster] = useState<MemberRecord[]>([]);
  const [selectedStudentNames, setSelectedStudentNames] = useState<string[]>([]);
  const [manualStudentNames, setManualStudentNames] = useState('');

  const [catalogue, setCatalogue] = useState<SyllabusRecord[]>([]);
  const [attachments, setAttachments] = useState<StoredFileMeta[]>([]);
  const [step, setStep] = useState<'form' | 'review' | 'success'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [createdRef, setCreatedRef] = useState<string>('');

  const form = useForm<FormValues>({
    resolver: zodResolver(syllabusRequestSchema),
    defaultValues: {
      syllabusCategory: memberProfile?.classCategoryName || '',
      syllabusId: preselectedSyllabusId,
      syllabusTitle: '',
      subject: '',
      language: 'English',
      level: 'Intermediate',
      academicYear: memberProfile?.academicYear || settings.defaultAcademicYear || '2026-2027',
      requestScope: 'all_students',
      quantity: 1,
      description: '',
    },
  });

  useEffect(() => {
    Promise.all([listClassCategories(true), listClasses(true), listSyllabuses(true)])
      .then(([cats, cls, sylls]) => {
        setCategories(cats);
        setClasses(cls);
        setCatalogue(sylls.filter((s) => s.publicationStatus === 'published'));

        const defaultClassId =
          memberProfile?.classId && cls.some((c) => c.id === memberProfile.classId)
            ? memberProfile.classId
            : cls[0]?.id || '';
        setSelectedClassId((prev) => prev || defaultClassId);

        if (preselectedSyllabusId) {
          const match = sylls.find((s) => s.id === preselectedSyllabusId);
          if (match) {
            form.setValue('syllabusId', match.id);
            form.setValue('syllabusTitle', match.title);
            form.setValue(
              'syllabusCategory',
              match.classCategoryName || memberProfile?.classCategoryName || '',
            );
            form.setValue('subject', match.subject);
            form.setValue('language', match.language);
            form.setValue('level', match.level);
            form.setValue('academicYear', match.academicYear);
            if (match.classId && isPrivileged) {
              setSelectedClassId(match.classId);
            }
          }
        } else if (memberProfile?.classCategoryName && !form.getValues('syllabusCategory')) {
          form.setValue('syllabusCategory', memberProfile.classCategoryName);
        } else if (cats[0] && !form.getValues('syllabusCategory')) {
          form.setValue('syllabusCategory', cats[0].name);
        }
      })
      .catch((err) => toast.error(extractFriendlyError(err)));
  }, [preselectedSyllabusId, memberProfile?.classCategoryName, memberProfile?.classId, isPrivileged]);

  // Load class student roster if privileged admin is submitting/previewing
  useEffect(() => {
    if (!selectedClassId || !isPrivileged) {
      setClassRoster([]);
      setSelectedStudentNames([]);
      return;
    }
    listMembers(selectedClassId)
      .then((mems) => {
        const active = mems.filter((m) => m.status === 'active');
        setClassRoster(active);
        setSelectedStudentNames([]);
      })
      .catch(() => setClassRoster([]));
  }, [selectedClassId, isPrivileged]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId],
  );

  const classStudentCount = useMemo(() => {
    if (!activeClass) return 0;
    const configured = activeClass.studentCount ?? 0;
    return Math.max(configured, classRoster.length);
  }, [activeClass, classRoster.length]);

  const values = form.watch();
  const requestScope = (values.requestScope || 'all_students') as RequestScope;

  const selectedCatalogueItem = useMemo(
    () => catalogue.find((s) => s.id === values.syllabusId) || null,
    [catalogue, values.syllabusId],
  );

  // Sync quantity automatically when scope = 'all_students' or student checkboxes change
  useEffect(() => {
    if (requestScope === 'all_students' && classStudentCount > 0) {
      form.setValue('quantity', classStudentCount, { shouldValidate: true });
    }
  }, [requestScope, classStudentCount, form]);

  const handleScopeChange = (scope: RequestScope) => {
    form.setValue('requestScope', scope, { shouldValidate: true });
    if (scope === 'all_students') {
      form.setValue('quantity', Math.max(1, classStudentCount), { shouldValidate: true });
      setSelectedStudentNames([]);
    } else if (scope === 'partial_students') {
      const half = Math.max(1, Math.ceil((classStudentCount || 2) / 2));
      form.setValue('quantity', half, { shouldValidate: true });
    } else {
      form.setValue('quantity', 1, { shouldValidate: true });
    }
  };

  const toggleRosterStudent = (fullName: string) => {
    setSelectedStudentNames((prev) => {
      const next = prev.includes(fullName)
        ? prev.filter((n) => n !== fullName)
        : [...prev, fullName];
      if (next.length > 0) {
        form.setValue('quantity', next.length, { shouldValidate: true });
      }
      return next;
    });
  };

  const handleCataloguePick = (syllabusId: string) => {
    if (syllabusId === '__custom__') {
      form.setValue('syllabusId', '');
      return;
    }
    const found = catalogue.find((s) => s.id === syllabusId);
    if (!found) return;
    form.setValue('syllabusId', found.id);
    form.setValue('syllabusTitle', found.title, { shouldValidate: true });
    if (found.classCategoryName) {
      form.setValue('syllabusCategory', found.classCategoryName, { shouldValidate: true });
    }
    form.setValue('subject', found.subject, { shouldValidate: true });
    form.setValue('language', found.language, { shouldValidate: true });
    form.setValue('level', found.level, { shouldValidate: true });
    form.setValue('academicYear', found.academicYear, { shouldValidate: true });
  };

  const handleProceedToReview = form.handleSubmit(() => {
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  const resolvedStudentNames = useMemo(() => {
    if (requestScope !== 'partial_students') return [];
    if (selectedStudentNames.length > 0) return selectedStudentNames;
    return manualStudentNames
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 200);
  }, [requestScope, selectedStudentNames, manualStudentNames]);

  const handleFinalSubmit = async () => {
    if (!appUser) return;
    const parsed = syllabusRequestSchema.parse(form.getValues());
    setSubmitting(true);
    try {
      const res = await submitSyllabusRequest({
        memberDocId: memberProfile?.id || appUser.memberDocId || appUser.uid,
        memberId: memberProfile?.memberId || `USR-${appUser.uid.slice(0, 6).toUpperCase()}`,
        memberUid: appUser.uid,
        memberName: memberProfile?.fullName || appUser.displayName,
        classId: activeClass?.id || memberProfile?.classId || '',
        className: activeClass?.name || memberProfile?.className || 'Unassigned',
        classCategoryId: activeClass?.categoryId || memberProfile?.classCategoryId || '',
        classCategoryName:
          activeClass?.categoryName || memberProfile?.classCategoryName || parsed.syllabusCategory,
        syllabusCategory: parsed.syllabusCategory,
        syllabusId: parsed.syllabusId || '',
        syllabusTitle: parsed.syllabusTitle,
        subject: parsed.subject,
        language: parsed.language,
        level: parsed.level,
        academicYear: parsed.academicYear,
        quantity: parsed.quantity,
        requestScope: parsed.requestScope,
        classStudentCount: classStudentCount || undefined,
        requestedStudentNames: resolvedStudentNames.length > 0 ? resolvedStudentNames : undefined,
        description: parsed.description,
        attachments,
        requestPrefix: settings.requestIdPrefix,
      });
      setCreatedRef(res.requestId);
      setStep('success');
      toast.success(`Request ${res.requestId} submitted successfully.`);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const memberName = memberProfile?.fullName || appUser?.displayName || '—';
  const memberId = memberProfile?.memberId || 'Pending Assignment';
  const displayClassName = activeClass?.name || memberProfile?.className || 'Not Assigned';
  const classCategory = activeClass?.categoryName || memberProfile?.classCategoryName || '—';

  if (step === 'success') {
    return (
      <PageWrapper maxWidthClass="max-w-2xl">
        <Card className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-[#7E655D]">
            Syllabus Request Submitted
          </h1>
          <p className="mt-2 text-sm text-[#6E655F]">
            Your request has been logged and routed to the administration team for review.
          </p>
          <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full border border-dashed border-[#D1C3B5] bg-[#FBF8F5] px-5 py-2 text-sm">
            <span className="text-[#6E655F]">Reference Number:</span>
            <span className="font-bold text-[#314F6A] tabular-nums">{createdRef}</span>
          </div>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button variant="earth" size="pill" onClick={() => navigate('/member/my-requests')}>
              View in My Requests
            </Button>
            <Button
              variant="soft"
              size="pill"
              onClick={() => {
                form.reset();
                setAttachments([]);
                setSelectedStudentNames([]);
                setManualStudentNames('');
                setCreatedRef('');
                setStep('form');
              }}
            >
              Submit Another Request
            </Button>
          </div>
        </Card>
      </PageWrapper>
    );
  }

  const scopeLabel =
    requestScope === 'all_students'
      ? `All Class Students (${classStudentCount || values.quantity} students)`
      : requestScope === 'partial_students'
        ? `Partial Class Supply (${values.quantity}${classStudentCount ? ` of ${classStudentCount}` : ''} students)`
        : `Custom / Individual (${values.quantity} ${Number(values.quantity) === 1 ? 'copy' : 'copies'})`;

  return (
    <PageWrapper
      title="Request Syllabus"
      description={
        step === 'review'
          ? 'Review every detail below before confirming your submission.'
          : 'Request syllabuses for all students in your class, a partial group, or individual copies.'
      }
      maxWidthClass="max-w-3xl"
      actions={
        <Button variant="soft" size="sm" className="rounded-full px-4" asChild>
          <Link to="/catalogue">Browse Catalogue</Link>
        </Button>
      }
    >
      {/* Auto-populated Member & Class Student Strength Summary */}
      <Card variant="tinted">
        <CardContent className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium text-[#6E655F]">Requester</p>
            <p className="mt-0.5 text-sm font-semibold text-[#584640]">{memberName}</p>
            <p className="text-[11px] text-[#7E655D] tabular-nums">{memberId}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#6E655F]">Class</p>
            <p className="mt-0.5 text-sm font-semibold text-[#584640]">{displayClassName}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#6E655F]">Class Category</p>
            <p className="mt-0.5 text-sm font-semibold text-[#584640]">{classCategory}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#6E655F]">Class Students</p>
            <p className="mt-0.5 font-serif text-lg font-bold text-[#7E655D] tabular-nums">
              {classStudentCount > 0 ? `${classStudentCount} Students` : 'Not Set'}
            </p>
          </div>
        </CardContent>
      </Card>

      {step === 'review' ? (
        <Card>
          <CardHeader>
            <CardTitle>Review Request Details</CardTitle>
            <CardDescription>
              Confirm syllabus details, class student scope, and requested quantity.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <dl className="grid gap-4 border-y border-dashed border-[#D1C3B5] py-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#6E655F]">Syllabus Category</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#302A27]">{values.syllabusCategory}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E655F]">Syllabus Title</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#302A27]">{values.syllabusTitle}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E655F]">Subject / Topic</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#302A27]">{values.subject}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E655F]">Language &middot; Level</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#302A27]">
                  {values.language} &middot; {values.level}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E655F]">Request Scope</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#7E655D]">{scopeLabel}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E655F]">Academic Year &middot; Quantity</dt>
                <dd className="mt-0.5 text-sm font-bold text-[#314F6A] tabular-nums">
                  {values.academicYear} &middot; {String(values.quantity)}{' '}
                  {Number(values.quantity) === 1 ? 'copy' : 'copies'}
                </dd>
              </div>
              {resolvedStudentNames.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6E655F]">
                    Selected / Listed Students ({resolvedStudentNames.length})
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {resolvedStudentNames.map((name, idx) => (
                      <span
                        key={idx}
                        className="rounded-md border border-[#D1C3B5] bg-[#FBF8F5] px-2 py-0.5 text-xs text-[#584640]"
                      >
                        {name}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              {values.description && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6E655F]">Description / Additional Notes</dt>
                  <dd className="mt-1 whitespace-pre-wrap rounded-xl bg-[#FBF8F5] p-3 text-sm text-[#302A27]">
                    {values.description}
                  </dd>
                </div>
              )}
              {attachments.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6E655F]">Attachments ({attachments.length})</dt>
                  <dd className="mt-1 space-y-1">
                    {attachments.map((a, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-[#314F6A]">
                        <FileText className="h-3.5 w-3.5" />
                        <span>{a.name}</span>
                      </div>
                    ))}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button type="button" variant="outline" onClick={() => setStep('form')} disabled={submitting}>
                <ArrowLeft className="h-4 w-4" />
                Back to Edit
              </Button>
              <Button type="button" variant="earth" size="pill" onClick={handleFinalSubmit} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm &amp; Submit Request
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Syllabus &amp; Class Supply Details</CardTitle>
            <CardDescription>
              Pick an existing published syllabus to check current stock, then choose whether to
              request for all class students or a partial batch.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProceedToReview} className="space-y-5">
              {/* Target Class Selector (for admins or members without assigned class) */}
              {classes.length > 0 && (isPrivileged || !memberProfile?.classId) && (
                <div className="space-y-1.5">
                  <Label>Target Class for Supply</Label>
                  <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name} ({c.categoryName} &middot; {c.studentCount ?? 0} students)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Optional quick-select from published catalogue */}
              {catalogue.length > 0 && (
                <div className="space-y-2">
                  <Label>Select from Published Catalogue (Optional)</Label>
                  <Select
                    value={values.syllabusId || '__custom__'}
                    onValueChange={handleCataloguePick}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a syllabus or enter custom details" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__custom__">Custom / New syllabus request</SelectItem>
                      {catalogue.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.title} ({s.code} &middot; {s.language}
                          {typeof s.stockQuantity === 'number'
                            ? ` · ${s.stockQuantity} in stock`
                            : ''}
                          )
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Live Current Syllabus Stock Strip */}
                  {selectedCatalogueItem && typeof selectedCatalogueItem.stockQuantity === 'number' && (
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed px-3.5 py-2 text-xs ${
                        selectedCatalogueItem.stockQuantity === 0
                          ? 'border-red-300 bg-red-50/70 text-red-900'
                          : selectedCatalogueItem.stockQuantity < Number(values.quantity || 0)
                            ? 'border-[#F6C582] bg-[#FFDCAC]/45 text-amber-950'
                            : 'border-emerald-300 bg-emerald-50/70 text-emerald-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Boxes className="h-3.5 w-3.5" />
                        Current Syllabus Stock:{' '}
                        <strong className="tabular-nums">{selectedCatalogueItem.stockQuantity}</strong>{' '}
                        copies available
                      </span>
                      {selectedCatalogueItem.stockQuantity < Number(values.quantity || 0) && (
                        <span className="text-[11px] font-medium">
                          Partial supply may be issued first ({selectedCatalogueItem.stockQuantity}{' '}
                          available now)
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Class Supply Scope: All vs Partial vs Custom */}
              <div className="space-y-2.5 rounded-2xl border border-dashed border-[#D1C3B5] bg-[#FBF8F5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs font-semibold text-[#584640]">
                    Supply Scope (As Per Class Students) *
                  </Label>
                  {classStudentCount > 0 && (
                    <span className="text-[11px] font-medium text-[#7E655D] tabular-nums">
                      Class strength: {classStudentCount} students
                    </span>
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => handleScopeChange('all_students')}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      requestScope === 'all_students'
                        ? 'border-2 border-[#7E655D] bg-white shadow-xs'
                        : 'border-[#D1C3B5] bg-white/70 hover:border-[#7E655D]/60'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#584640]">
                      <Users className="h-3.5 w-3.5 text-[#7E655D]" />
                      All Class Students
                    </div>
                    <p className="text-[11px] text-[#6E655F] tabular-nums">
                      {classStudentCount > 0
                        ? `Full class (${classStudentCount} copies)`
                        : '1 copy per student'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleScopeChange('partial_students')}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      requestScope === 'partial_students'
                        ? 'border-2 border-[#7E655D] bg-white shadow-xs'
                        : 'border-[#D1C3B5] bg-white/70 hover:border-[#7E655D]/60'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#584640]">
                      <UserCheck className="h-3.5 w-3.5 text-[#577A98]" />
                      Partial Students
                    </div>
                    <p className="text-[11px] text-[#6E655F]">
                      Select subset or number of students
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleScopeChange('custom')}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      requestScope === 'custom'
                        ? 'border-2 border-[#7E655D] bg-white shadow-xs'
                        : 'border-[#D1C3B5] bg-white/70 hover:border-[#7E655D]/60'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#584640]">
                      <User className="h-3.5 w-3.5 text-[#314F6A]" />
                      Individual / Custom
                    </div>
                    <p className="text-[11px] text-[#6E655F]">
                      Single or custom copy count
                    </p>
                  </button>
                </div>

                {/* Partial Students Controls */}
                {requestScope === 'partial_students' && (
                  <div className="space-y-3 border-t border-dashed border-[#D1C3B5] pt-3">
                    {classStudentCount > 1 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-[#6E655F]">Quick split:</span>
                        {[0.25, 0.5, 0.75].map((pct) => {
                          const qty = Math.max(1, Math.round(classStudentCount * pct));
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() =>
                                form.setValue('quantity', qty, { shouldValidate: true })
                              }
                              className="rounded-full border border-[#D1C3B5] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#584640] hover:border-[#7E655D] cursor-pointer"
                            >
                              {Math.round(pct * 100)}% ({qty})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {classRoster.length > 0 ? (
                      <div className="space-y-1.5">
                        <Label className="text-[11px]">
                          Select Specific Students ({selectedStudentNames.length} selected)
                        </Label>
                        <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-lg border border-[#D1C3B5] bg-white p-2.5 sm:grid-cols-2">
                          {classRoster.map((m) => {
                            const checked = selectedStudentNames.includes(m.fullName);
                            return (
                              <label
                                key={m.id}
                                className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-[#302A27] hover:bg-[#FBF8F5] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRosterStudent(m.fullName)}
                                  className="accent-[#7E655D]"
                                />
                                <span className="truncate">{m.fullName}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Label htmlFor="partial-names" className="text-[11px]">
                          Student Names / Subset Notes (Optional, comma-separated)
                        </Label>
                        <Input
                          id="partial-names"
                          value={manualStudentNames}
                          onChange={(e) => setManualStudentNames(e.target.value)}
                          placeholder="e.g., Amina Jaffer, Kumail Zaidi (or new admissions)"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="syllabusTitle">Requested Syllabus Title *</Label>
                  <Input
                    id="syllabusTitle"
                    placeholder="e.g., Foundations of Ja'fari Fiqh — Term 1"
                    {...form.register('syllabusTitle')}
                  />
                  {form.formState.errors.syllabusTitle && (
                    <p className="text-xs text-[#DC4F54]">
                      {form.formState.errors.syllabusTitle.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Syllabus Category *</Label>
                  <Controller
                    control={form.control}
                    name="syllabusCategory"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories.map((c) => (
                            <SelectItem key={c.id} value={c.name}>
                              {c.name} ({c.code})
                            </SelectItem>
                          ))}
                          {categories.length === 0 && (
                            <SelectItem value="General">General</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.syllabusCategory && (
                    <p className="text-xs text-[#DC4F54]">
                      {form.formState.errors.syllabusCategory.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Subject / Topic *</Label>
                  <Controller
                    control={form.control}
                    name="subject"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select subject" />
                        </SelectTrigger>
                        <SelectContent>
                          {SYLLABUS_SUBJECTS.map((subj) => (
                            <SelectItem key={subj} value={subj}>
                              {subj}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.subject && (
                    <p className="text-xs text-[#DC4F54]">
                      {form.formState.errors.subject.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Language *</Label>
                  <Controller
                    control={form.control}
                    name="language"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select language" />
                        </SelectTrigger>
                        <SelectContent>
                          {SYLLABUS_LANGUAGES.map((lang) => (
                            <SelectItem key={lang} value={lang}>
                              {lang}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.language && (
                    <p className="text-xs text-[#DC4F54]">
                      {form.formState.errors.language.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Level *</Label>
                  <Controller
                    control={form.control}
                    name="level"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select level" />
                        </SelectTrigger>
                        <SelectContent>
                          {SYLLABUS_LEVELS.map((lvl) => (
                            <SelectItem key={lvl} value={lvl}>
                              {lvl}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.level && (
                    <p className="text-xs text-[#DC4F54]">
                      {form.formState.errors.level.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Academic Year *</Label>
                  <Controller
                    control={form.control}
                    name="academicYear"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select academic year" />
                        </SelectTrigger>
                        <SelectContent>
                          {ACADEMIC_YEARS.map((yr) => (
                            <SelectItem key={yr} value={yr}>
                              {yr}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="quantity">
                    Quantity (Copies){' '}
                    {requestScope === 'all_students' && classStudentCount > 0
                      ? '— Auto-matched to Class Students'
                      : '*'}
                  </Label>
                  <Input
                    id="quantity"
                    type="number"
                    min={1}
                    max={500}
                    readOnly={requestScope === 'all_students' && classStudentCount > 0}
                    className="tabular-nums"
                    {...form.register('quantity')}
                  />
                  {form.formState.errors.quantity && (
                    <p className="text-xs text-[#DC4F54]">
                      {form.formState.errors.quantity.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Request Description / Additional Notes</Label>
                <Textarea
                  id="description"
                  placeholder="Share preferred delivery dates, chapter focus, or special notes for the administrator…"
                  {...form.register('description')}
                />
              </div>

              <CloudinaryMultiUploader
                label="Supporting Attachments (Optional)"
                folder="/requests"
                value={attachments}
                onChange={setAttachments}
                maxFiles={5}
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" variant="earth" size="pill" className="w-full sm:w-auto">
                  Review Request
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </PageWrapper>
  );
}
