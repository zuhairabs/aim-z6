import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Papa from 'papaparse';
import {
  Plus,
  Search,
  Pencil,
  Eye,
  Upload,
  Users,
  Loader2,
  ArrowRightLeft,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import type { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { createMemberAuthAccount } from '../../services/firebase/config';
import {
  listMembers,
  listClasses,
  listSyllabusRequests,
  listSyllabusIssuances,
  createMemberRecord,
  updateMemberRecord,
  upsertUserDoc,
  updateUserDoc,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { memberFormSchema } from '../../schemas';
import { ACADEMIC_YEARS } from '../../constants/assets';
import { downloadCsv, formatDate, getInitials } from '../../lib/utils';
import type {
  ClassRecord,
  MemberRecord,
  StoredFileMeta,
  SyllabusIssuance,
  SyllabusRequest,
} from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { CloudinarySingleUploader } from '../../components/forms/CloudinaryUploader';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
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
  Label,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  ActiveStatusLabel,
  RequestStatusLabel,
  EmptyState,
  Skeleton,
} from '../../components/ui/primitives';

type FormValues = z.input<typeof memberFormSchema>;

interface CsvRowPreview {
  fullName: string;
  memberId: string;
  email: string;
  mobile: string;
  classCode: string;
  academicYear: string;
  temporaryPassword: string;
  error?: string;
}

export function AdminMembersPage() {
  const { settings } = useAuth();
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [requests, setRequests] = useState<SyllabusRequest[]>([]);
  const [issuances, setIssuances] = useState<SyllabusIssuance[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemberRecord | null>(null);
  const [photo, setPhoto] = useState<StoredFileMeta | null>(null);
  const [createAuthLogin, setCreateAuthLogin] = useState(true);
  const [sendResetEmail, setSendResetEmail] = useState(false);
  const [saving, setSaving] = useState(false);

  const [detailMember, setDetailMember] = useState<MemberRecord | null>(null);
  const [transferTarget, setTransferTarget] = useState<MemberRecord | null>(null);
  const [transferClassId, setTransferClassId] = useState('');

  // Bulk CSV Import
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvRows, setCsvRows] = useState<CsvRowPreview[]>([]);
  const [importingCsv, setImportingCsv] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: {
      fullName: '',
      memberId: '',
      email: '',
      mobile: '',
      classId: '',
      academicYear: settings.defaultAcademicYear || '2026-2027',
      status: 'active',
      joiningDate: new Date().toISOString().slice(0, 10),
      temporaryPassword: '',
    },
  });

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

  const openCreate = () => {
    setEditing(null);
    setPhoto(null);
    setCreateAuthLogin(true);
    setSendResetEmail(false);
    form.reset({
      fullName: '',
      memberId: `AIM-${1000 + members.length + 1}`,
      email: '',
      mobile: '',
      classId: classes.find((c) => c.active)?.id || '',
      academicYear: settings.defaultAcademicYear || '2026-2027',
      status: 'active',
      joiningDate: new Date().toISOString().slice(0, 10),
      temporaryPassword: '',
    });
    setModalOpen(true);
  };

  const openEdit = (m: MemberRecord) => {
    setEditing(m);
    setPhoto(m.photoURL ? { name: m.fullName, url: m.photoURL, fileId: m.photoFileId } : null);
    setCreateAuthLogin(false);
    form.reset({
      fullName: m.fullName,
      memberId: m.memberId,
      email: m.email,
      mobile: m.mobile || '',
      classId: m.classId || '',
      academicYear: m.academicYear,
      status: m.status,
      joiningDate: m.joiningDate || new Date().toISOString().slice(0, 10),
      temporaryPassword: '',
    });
    setModalOpen(true);
  };

  const onSubmit = form.handleSubmit(async (raw) => {
    const values = memberFormSchema.parse(raw);
    if (!values.classId && !settings.allowMembersWithoutClass) {
      toast.error('Every member must belong to an active class (configurable in Settings).');
      return;
    }
    const cls = classes.find((c) => c.id === values.classId);

    setSaving(true);
    try {
      if (editing) {
        await updateMemberRecord(editing.id, {
          fullName: values.fullName,
          memberId: values.memberId.toUpperCase(),
          email: values.email.toLowerCase(),
          mobile: values.mobile,
          classId: cls?.id || '',
          className: cls?.name || '',
          classCategoryId: cls?.categoryId || '',
          classCategoryName: cls?.categoryName || '',
          academicYear: values.academicYear,
          status: values.status,
          joiningDate: values.joiningDate,
          photoURL: photo?.url || '',
          photoFileId: photo?.fileId || '',
        });
        if (editing.uid) {
          await updateUserDoc(editing.uid, {
            displayName: values.fullName,
            active: values.status === 'active',
            photoURL: photo?.url || '',
          }).catch(() => {});
        }
        toast.success(`Updated member ${values.fullName}.`);
      } else {
        let authUid = '';
        if (createAuthLogin) {
          if (!values.temporaryPassword || values.temporaryPassword.length < 6) {
            toast.error('Enter a temporary password (at least 6 characters) to create member login.');
            setSaving(false);
            return;
          }
          const created = await createMemberAuthAccount(
            values.email,
            values.temporaryPassword,
            sendResetEmail,
          );
          authUid = created.uid;
        }

        const memberDocId = await createMemberRecord({
          uid: authUid || undefined,
          memberId: values.memberId.toUpperCase(),
          fullName: values.fullName,
          email: values.email.toLowerCase(),
          mobile: values.mobile,
          classId: cls?.id || '',
          className: cls?.name || '',
          classCategoryId: cls?.categoryId || '',
          classCategoryName: cls?.categoryName || '',
          academicYear: values.academicYear,
          photoURL: photo?.url || '',
          photoFileId: photo?.fileId || '',
          status: values.status,
          joiningDate: values.joiningDate,
        });

        if (authUid) {
          await upsertUserDoc(
            authUid,
            {
              uid: authUid,
              email: values.email.toLowerCase(),
              displayName: values.fullName,
              role: 'member',
              photoURL: photo?.url || '',
              photoFileId: photo?.fileId || '',
              assignedClassIds: [],
              canManageHelp: false,
              active: values.status === 'active',
              memberDocId,
            },
            true,
          );
        }

        toast.success(
          authUid
            ? `Registered ${values.fullName} with Email/Password login.`
            : `Added member profile ${values.fullName} (no login created yet).`,
        );
      }

      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  });

  const handleTransfer = async () => {
    if (!transferTarget || !transferClassId) return;
    const cls = classes.find((c) => c.id === transferClassId);
    if (!cls) return;
    try {
      await updateMemberRecord(transferTarget.id, {
        classId: cls.id,
        className: cls.name,
        classCategoryId: cls.categoryId,
        classCategoryName: cls.categoryName,
      });
      toast.success(`Transferred ${transferTarget.fullName} to ${cls.name}.`);
      setTransferTarget(null);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const toggleStatus = async (m: MemberRecord) => {
    const next = m.status === 'active' ? 'inactive' : 'active';
    try {
      await updateMemberRecord(m.id, { status: next });
      if (m.uid) {
        await updateUserDoc(m.uid, { active: next === 'active' }).catch(() => {});
      }
      toast.success(`${m.fullName} marked ${next}.`);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  // CSV Import Handler
  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsed: CsvRowPreview[] = results.data.slice(0, 100).map((row) => {
          const fullName = (row.fullName || row['Full Name'] || '').trim();
          const memberId = (row.memberId || row['Member ID'] || '').trim();
          const email = (row.email || row.Email || '').trim().toLowerCase();
          const mobile = (row.mobile || row.Mobile || '').trim();
          const classCode = (row.classCode || row['Class Code'] || '').trim().toUpperCase();
          const academicYear = (
            row.academicYear ||
            row['Academic Year'] ||
            settings.defaultAcademicYear ||
            '2026-2027'
          ).trim();
          const temporaryPassword = (row.password || row.temporaryPassword || '').trim();

          let error: string | undefined;
          if (!fullName) error = 'Missing full name';
          else if (!memberId) error = 'Missing member ID';
          else if (!email || !email.includes('@')) error = 'Invalid email';
          else if (classCode && !classes.some((c) => c.code.toUpperCase() === classCode)) {
            error = `Unknown class code ${classCode}`;
          } else if (temporaryPassword && temporaryPassword.length < 6) {
            error = 'Password < 6 chars';
          }

          return { fullName, memberId, email, mobile, classCode, academicYear, temporaryPassword, error };
        });
        setCsvRows(parsed);
        setCsvOpen(true);
      },
      error: () => toast.error('Could not parse CSV file.'),
    });
  };

  const handleImportCsv = async () => {
    const valid = csvRows.filter((r) => !r.error);
    if (!valid.length) return;
    setImportingCsv(true);
    let imported = 0;
    let failed = 0;
    for (const row of valid) {
      try {
        const cls = classes.find((c) => c.code.toUpperCase() === row.classCode);
        let authUid = '';
        if (row.temporaryPassword) {
          const created = await createMemberAuthAccount(row.email, row.temporaryPassword, false);
          authUid = created.uid;
        }
        const memberDocId = await createMemberRecord({
          uid: authUid || undefined,
          memberId: row.memberId.toUpperCase(),
          fullName: row.fullName,
          email: row.email,
          mobile: row.mobile,
          classId: cls?.id || '',
          className: cls?.name || '',
          classCategoryId: cls?.categoryId || '',
          classCategoryName: cls?.categoryName || '',
          academicYear: row.academicYear,
          status: 'active',
          joiningDate: new Date().toISOString().slice(0, 10),
        });
        if (authUid) {
          await upsertUserDoc(
            authUid,
            {
              uid: authUid,
              email: row.email,
              displayName: row.fullName,
              role: 'member',
              assignedClassIds: [],
              canManageHelp: false,
              active: true,
              memberDocId,
            },
            true,
          );
        }
        imported += 1;
      } catch {
        failed += 1;
      }
    }
    setImportingCsv(false);
    setCsvOpen(false);
    toast.success(`Imported ${imported} member(s)${failed ? ` (${failed} failed)` : ''}.`);
    await load();
  };

  const downloadSampleCsv = () => {
    downloadCsv('aim_z6_members_template.csv', [
      {
        fullName: 'Fatima Al-Zahra',
        memberId: 'AIM-2001',
        email: 'fatima@example.org',
        mobile: '+1 555-0190',
        classCode: classes[0]?.code || 'PRI-04',
        academicYear: settings.defaultAcademicYear || '2026-2027',
        temporaryPassword: 'ChangeMe123!',
      },
    ]);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (classFilter !== 'all' && m.classId !== classFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.mobile || '').toLowerCase().includes(q)
      );
    });
  }, [members, search, classFilter, statusFilter]);

  const memberRequests = detailMember
    ? requests.filter((r) => r.memberUid === detailMember.uid || r.memberDocId === detailMember.id)
    : [];
  const memberIssuances = detailMember
    ? issuances.filter((i) => i.memberUid === detailMember.uid || i.memberDocId === detailMember.id)
    : [];

  return (
    <PageWrapper
      title="Member Management"
      description="Register class members with Email & Password accounts, transfer classes, upload photos, or bulk import via CSV."
      actions={
        <>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleCsvFile}
          />
          <Button variant="outline" size="sm" onClick={downloadSampleCsv}>
            <Download className="h-3.5 w-3.5" />
            CSV Template
          </Button>
          <Button variant="soft" size="sm" onClick={() => csvInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Member
          </Button>
        </>
      }
    >
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#807873]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, member ID, email, or mobile…"
              className="pl-9"
            />
          </div>
          <div className="sm:col-span-3">
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No members registered yet"
          description="Add individual members with Email & Password sign-in or import a CSV roster."
          action={<Button onClick={openCreate}>Add Member</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 font-medium text-[#584640]">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Member ID</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Class / Category</th>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Login</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FBF8F5]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {m.photoURL ? (
                          <img
                            src={m.photoURL}
                            alt={m.fullName}
                            referrerPolicy="no-referrer"
                            className="h-8 w-8 rounded-full object-cover border border-[#D1C3B5]"
                          />
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEE5DA] text-[11px] font-semibold text-[#584640]">
                            {getInitials(m.fullName)}
                          </span>
                        )}
                        <span className="font-medium text-[#302A27]">{m.fullName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#314F6A] tabular-nums whitespace-nowrap">
                      {m.memberId}
                    </td>
                    <td className="px-4 py-3 text-[#6E655F]">
                      <p>{m.email}</p>
                      {m.mobile && <p className="text-[11px] tabular-nums">{m.mobile}</p>}
                    </td>
                    <td className="px-4 py-3 text-[#584640]">
                      <p>{m.className || 'Unassigned'}</p>
                      {m.classCategoryName && (
                        <p className="text-[11px] text-[#807873]">{m.classCategoryName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#6E655F] tabular-nums whitespace-nowrap">
                      {m.academicYear}
                    </td>
                    <td className="px-4 py-3 text-[#6E655F] whitespace-nowrap">
                      {m.uid ? 'Linked' : 'Profile only'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleStatus(m)}
                        className="cursor-pointer"
                        title="Toggle active status"
                      >
                        <ActiveStatusLabel active={m.status === 'active'} />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button size="icon" variant="ghost" onClick={() => setDetailMember(m)} title="View profile & history">
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setTransferTarget(m);
                          setTransferClassId(m.classId || '');
                        }}
                        title="Transfer class"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => openEdit(m)} title="Edit">
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add / Edit Member Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Member' : 'Register Class Member'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Update member details and class assignment.'
                : 'Creates the member profile and optionally provisions their Email & Password login without signing you out.'}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <form id="member-form" onSubmit={onSubmit} className="space-y-4">
              <CloudinarySingleUploader
                label="Profile Photo (Optional)"
                folder="/members"
                kind="image"
                value={photo}
                onChange={setPhoto}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mem-name">Full Name *</Label>
                  <Input id="mem-name" {...form.register('fullName')} />
                  {form.formState.errors.fullName && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.fullName.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mem-id">Member ID *</Label>
                  <Input id="mem-id" className="tabular-nums" {...form.register('memberId')} />
                  {form.formState.errors.memberId && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.memberId.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mem-email">Email Address *</Label>
                  <Input id="mem-email" type="email" {...form.register('email')} />
                  {form.formState.errors.email && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mem-mobile">Mobile Number</Label>
                  <Input id="mem-mobile" {...form.register('mobile')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Assigned Class {!settings.allowMembersWithoutClass && '*'}</Label>
                  <Controller
                    control={form.control}
                    name="classId"
                    render={({ field }) => (
                      <Select
                        value={field.value || '__none__'}
                        onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                      >
                        <SelectTrigger><SelectValue placeholder="Select active class" /></SelectTrigger>
                        <SelectContent>
                          {settings.allowMembersWithoutClass && (
                            <SelectItem value="__none__">Unassigned</SelectItem>
                          )}
                          {classes.filter((c) => c.active).map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name} ({c.categoryName})
                            </SelectItem>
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
                  <Label htmlFor="mem-join">Joining Date *</Label>
                  <Input id="mem-join" type="date" {...form.register('joiningDate')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Controller
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              {!editing && (
                <div className="space-y-3 rounded-lg border border-[#D1C3B5] bg-[#FBF8F5] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="create-auth" className="cursor-pointer">
                        Create Firebase Email & Password Login
                      </Label>
                      <p className="text-[11px] text-[#6E655F]">
                        Requires Email/Password enabled in your aim-z6-supply Firebase Console.
                      </p>
                    </div>
                    <Switch
                      id="create-auth"
                      checked={createAuthLogin}
                      onCheckedChange={setCreateAuthLogin}
                    />
                  </div>
                  {createAuthLogin && (
                    <div className="space-y-3 pt-1">
                      <div className="space-y-1.5">
                        <Label htmlFor="mem-pw">Temporary Password *</Label>
                        <Input
                          id="mem-pw"
                          type="password"
                          placeholder="Minimum 6 characters"
                          {...form.register('temporaryPassword')}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label htmlFor="send-reset" className="cursor-pointer font-normal text-[#6E655F]">
                          Also email a password reset link immediately
                        </Label>
                        <Switch
                          id="send-reset"
                          checked={sendResetEmail}
                          onCheckedChange={setSendResetEmail}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </form>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="member-form" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Save Changes' : 'Register Member'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Class Modal */}
      <Dialog open={Boolean(transferTarget)} onOpenChange={(o) => !o && setTransferTarget(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Transfer Member</DialogTitle>
            <DialogDescription>
              Move <strong>{transferTarget?.fullName}</strong> to another active class.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="space-y-1.5">
              <Label>Destination Class</Label>
              <Select value={transferClassId} onValueChange={setTransferClassId}>
                <SelectTrigger><SelectValue placeholder="Choose class" /></SelectTrigger>
                <SelectContent>
                  {classes.filter((c) => c.active).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.categoryName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferTarget(null)}>Cancel</Button>
            <Button onClick={handleTransfer} disabled={!transferClassId}>Confirm Transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Member Detail & History Modal */}
      <Dialog open={Boolean(detailMember)} onOpenChange={(o) => !o && setDetailMember(null)}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{detailMember?.fullName}</DialogTitle>
            <DialogDescription>
              {detailMember?.memberId} · {detailMember?.email} · {detailMember?.className || 'Unassigned'}
            </DialogDescription>
          </DialogHeader>
          {detailMember && (
            <DialogBody>
              <Tabs defaultValue="requests">
                <TabsList>
                  <TabsTrigger value="requests">Requests ({memberRequests.length})</TabsTrigger>
                  <TabsTrigger value="issued">Issued Syllabuses ({memberIssuances.length})</TabsTrigger>
                </TabsList>
                <TabsContent value="requests">
                  {memberRequests.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#807873]">No requests submitted.</p>
                  ) : (
                    <ul className="divide-y divide-[#E8E0D8] rounded-lg border border-[#E8E0D8]">
                      {memberRequests.map((r) => (
                        <li key={r.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-medium text-[#302A27]">{r.syllabusTitle}</p>
                            <p className="text-[#6E655F] tabular-nums">
                              {r.requestId} · {formatDate(r.submittedAt || r.createdAt)}
                            </p>
                          </div>
                          <RequestStatusLabel status={r.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
                <TabsContent value="issued">
                  {memberIssuances.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#807873]">No syllabuses issued.</p>
                  ) : (
                    <ul className="divide-y divide-[#E8E0D8] rounded-lg border border-[#E8E0D8]">
                      {memberIssuances.map((iss) => (
                        <li key={iss.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-medium text-[#302A27]">{iss.syllabusTitle}</p>
                            <p className="text-[#6E655F]">
                              {iss.syllabusCode} · {iss.language}
                            </p>
                          </div>
                          <span className="text-[#6E655F] tabular-nums">
                            {formatDate(iss.issuedAt || iss.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
              </Tabs>
            </DialogBody>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailMember(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk CSV Preview Dialog */}
      <Dialog open={csvOpen} onOpenChange={setCsvOpen}>
        <DialogContent size="xl">
          <DialogHeader>
            <DialogTitle>Preview Bulk CSV Import</DialogTitle>
            <DialogDescription>
              {csvRows.filter((r) => !r.error).length} valid row(s),{' '}
              {csvRows.filter((r) => r.error).length} row(s) with errors (skipped).
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="overflow-x-auto rounded-lg border border-[#E8E0D8]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E8E0D8] bg-[#EEE5DA]/60 text-[#584640]">
                  <tr>
                    <th className="px-3 py-2">Full Name</th>
                    <th className="px-3 py-2">Member ID</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Class Code</th>
                    <th className="px-3 py-2">Auth Login</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E0D8]">
                  {csvRows.map((row, idx) => (
                    <tr key={idx} className={row.error ? 'bg-red-50/60' : ''}>
                      <td className="px-3 py-2">{row.fullName}</td>
                      <td className="px-3 py-2 tabular-nums">{row.memberId}</td>
                      <td className="px-3 py-2">{row.email}</td>
                      <td className="px-3 py-2">{row.classCode || '—'}</td>
                      <td className="px-3 py-2">{row.temporaryPassword ? 'Yes' : 'Profile only'}</td>
                      <td className="px-3 py-2">
                        {row.error ? (
                          <span className="text-[#DC4F54]">{row.error}</span>
                        ) : (
                          <span className="text-emerald-700">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCsvOpen(false)} disabled={importingCsv}>
              Cancel
            </Button>
            <Button
              onClick={handleImportCsv}
              disabled={importingCsv || csvRows.filter((r) => !r.error).length === 0}
            >
              {importingCsv && <Loader2 className="h-4 w-4 animate-spin" />}
              Import Valid Members
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageWrapper>
  );
}
