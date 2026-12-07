import { useEffect, useState, useMemo, useCallback } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  GraduationCap,
  UserPlus,
  UserMinus,
  Loader2,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import type { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import {
  listClasses,
  listClassCategories,
  listMembers,
  listUsers,
  listSyllabusRequests,
  listSyllabusIssuances,
  createClassRecord,
  updateClassRecord,
  deleteClassRecord,
  updateMemberRecord,
} from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { classRecordSchema } from '../../schemas';
import { ACADEMIC_YEARS } from '../../constants/assets';
import { formatDate } from '../../lib/utils';
import type {
  AppUser,
  ClassCategory,
  ClassRecord,
  MemberRecord,
  SyllabusIssuance,
  SyllabusRequest,
} from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { KpiCard } from '../../components/dashboard/KpiCard';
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
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  ActiveStatusLabel,
  RequestStatusLabel,
  EmptyState,
  Skeleton,
} from '../../components/ui/primitives';

type FormValues = z.input<typeof classRecordSchema>;

export function AdminClassesPage() {
  const { isSuperAdmin, settings } = useAuth();
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [categories, setCategories] = useState<ClassCategory[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [admins, setAdmins] = useState<AppUser[]>([]);
  const [requests, setRequests] = useState<SyllabusRequest[]>([]);
  const [issuances, setIssuances] = useState<SyllabusIssuance[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClassRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClassRecord | null>(null);

  const [detailClass, setDetailClass] = useState<ClassRecord | null>(null);
  const [assignMemberId, setAssignMemberId] = useState('');

  const form = useForm<FormValues>({
    resolver: zodResolver(classRecordSchema),
    defaultValues: {
      name: '',
      code: '',
      categoryId: '',
      description: '',
      academicYear: settings.defaultAcademicYear || '2026-2027',
      coordinatorName: '',
      assignedAdminUid: '',
      studentCount: 0,
      active: true,
    },
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, cats, mems, usrs, reqs, iss] = await Promise.all([
        listClasses(),
        listClassCategories(),
        listMembers(),
        listUsers(),
        listSyllabusRequests(),
        listSyllabusIssuances(),
      ]);
      setClasses(cls);
      setCategories(cats);
      setMembers(mems);
      setAdmins(usrs.filter((u) => u.active && (u.role === 'super_admin' || u.role === 'app_admin')));
      setRequests(reqs);
      setIssuances(iss);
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
    form.reset({
      name: '',
      code: '',
      categoryId: categories.find((c) => c.active)?.id || categories[0]?.id || '',
      description: '',
      academicYear: settings.defaultAcademicYear || '2026-2027',
      coordinatorName: '',
      assignedAdminUid: '',
      studentCount: 0,
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (cl: ClassRecord) => {
    setEditing(cl);
    form.reset({
      name: cl.name,
      code: cl.code,
      categoryId: cl.categoryId,
      description: cl.description || '',
      academicYear: cl.academicYear,
      coordinatorName: cl.coordinatorName || '',
      assignedAdminUid: cl.assignedAdminUid || '',
      studentCount: cl.studentCount ?? 0,
      active: cl.active,
    });
    setModalOpen(true);
  };

  const onSubmit = form.handleSubmit(async (raw) => {
    const values = classRecordSchema.parse(raw);
    const cat = categories.find((c) => c.id === values.categoryId);
    const admin = admins.find((a) => a.uid === values.assignedAdminUid);
    const payload = {
      name: values.name,
      code: values.code.toUpperCase(),
      categoryId: values.categoryId,
      categoryName: cat?.name || '',
      description: values.description,
      academicYear: values.academicYear,
      coordinatorName: values.coordinatorName,
      assignedAdminUid: values.assignedAdminUid || '',
      assignedAdminName: admin?.displayName || '',
      studentCount: values.studentCount,
      active: values.active,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateClassRecord(editing.id, payload);
        toast.success(`Updated class ${payload.name}.`);
      } else {
        await createClassRecord(payload);
        toast.success(`Created class ${payload.name}.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  });

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const assignedCount = members.filter((m) => m.classId === deleteTarget.id).length;
    if (assignedCount > 0) {
      toast.error(
        `Cannot delete ${deleteTarget.name} while ${assignedCount} member(s) are assigned. Transfer or deactivate instead.`,
      );
      setDeleteTarget(null);
      return;
    }
    try {
      await deleteClassRecord(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const handleAssignMember = async () => {
    if (!detailClass || !assignMemberId) return;
    try {
      await updateMemberRecord(assignMemberId, {
        classId: detailClass.id,
        className: detailClass.name,
        classCategoryId: detailClass.categoryId,
        classCategoryName: detailClass.categoryName,
      });
      setAssignMemberId('');
      toast.success('Member assigned to class.');
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const handleRemoveMember = async (member: MemberRecord) => {
    try {
      await updateMemberRecord(member.id, {
        classId: '',
        className: '',
        classCategoryId: '',
        classCategoryName: '',
      });
      toast.success(`Removed ${member.fullName} from class.`);
      await load();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes.filter((c) => {
      if (catFilter !== 'all' && c.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.coordinatorName.toLowerCase().includes(q)
      );
    });
  }, [classes, search, catFilter]);

  const detailMembers = detailClass ? members.filter((m) => m.classId === detailClass.id) : [];
  const otherMembers = detailClass ? members.filter((m) => m.classId !== detailClass.id) : [];
  const detailRequests = detailClass ? requests.filter((r) => r.classId === detailClass.id) : [];
  const detailIssuances = detailClass ? issuances.filter((i) => i.classId === detailClass.id) : [];

  return (
    <PageWrapper
      title="Classes"
      description="Manage educational classes, assigned coordinators and administrators, member rosters, and class-wise syllabus distributions."
      actions={
        isSuperAdmin ? (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Class
          </Button>
        ) : undefined
      }
    >
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#807873]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by class name, code, or coordinator…"
              className="pl-9"
            />
          </div>
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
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
          icon={<GraduationCap className="h-5 w-5" />}
          title="No classes found"
          description="Create a class category first, then add educational classes."
          action={isSuperAdmin ? <Button onClick={openCreate}>Add Class</Button> : undefined}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D1C3B5] bg-[#EEE5DA]/60 font-medium text-[#584640]">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Class Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Academic Year</th>
                  <th className="px-4 py-3">Coordinator</th>
                  <th className="px-4 py-3 text-right">Students</th>
                  <th className="px-4 py-3 text-right">Members</th>
                  <th className="px-4 py-3 text-right">Requests</th>
                  <th className="px-4 py-3 text-right">Issued</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {filtered.map((cl) => {
                  const mCount = members.filter((m) => m.classId === cl.id).length;
                  const rCount = requests.filter((r) => r.classId === cl.id).length;
                  const iCount = issuances.filter((i) => i.classId === cl.id).length;
                  return (
                    <tr key={cl.id} className="hover:bg-[#FBF8F5]">
                      <td className="px-4 py-3 font-medium text-[#314F6A] tabular-nums whitespace-nowrap">
                        {cl.code}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#302A27]">{cl.name}</td>
                      <td className="px-4 py-3 text-[#6E655F] whitespace-nowrap">
                        {cl.categoryName}
                      </td>
                      <td className="px-4 py-3 text-[#6E655F] tabular-nums whitespace-nowrap">
                        {cl.academicYear}
                      </td>
                      <td className="px-4 py-3 text-[#584640]">{cl.coordinatorName || '—'}</td>
                      <td className="px-4 py-3 text-right font-medium text-[#7E655D] tabular-nums">
                        {cl.studentCount ?? mCount}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{mCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{rCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-[#314F6A]">
                        {iCount}
                      </td>
                      <td className="px-4 py-3">
                        <ActiveStatusLabel active={cl.active} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          className="mr-1"
                          onClick={() => setDetailClass(cl)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => openEdit(cl)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        {isSuperAdmin && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-[#EE6166] hover:bg-red-50"
                            onClick={() => setDeleteTarget(cl)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Class' : 'Add Educational Class'}</DialogTitle>
            <DialogDescription>Assign category, coordinator, and academic year.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <form id="class-form" onSubmit={onSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="cls-name">Class Name *</Label>
                  <Input id="cls-name" placeholder="Primary Grade 4 — Al-Kauthar" {...form.register('name')} />
                  {form.formState.errors.name && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.name.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cls-code">Code *</Label>
                  <Input id="cls-code" placeholder="PRI-04" {...form.register('code')} />
                  {form.formState.errors.code && (
                    <p className="text-xs text-[#DC4F54]">{form.formState.errors.code.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Class Category *</Label>
                  <Controller
                    control={form.control}
                    name="categoryId"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                        <SelectContent>
                          {categories.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name} ({c.code})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.categoryId && (
                    <p className="text-xs text-[#DC4F54]">
                      {form.formState.errors.categoryId.message}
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
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cls-coord">Class Coordinator</Label>
                  <Input id="cls-coord" placeholder="Br. / Sr. Name" {...form.register('coordinatorName')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cls-students">Class Students *</Label>
                  <Input
                    id="cls-students"
                    type="number"
                    min={0}
                    max={5000}
                    className="tabular-nums"
                    {...form.register('studentCount')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Assigned Administrator</Label>
                  <Controller
                    control={form.control}
                    name="assignedAdminUid"
                    render={({ field }) => (
                      <Select
                        value={field.value || '__none__'}
                        onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                      >
                        <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Unassigned</SelectItem>
                          {admins.map((a) => (
                            <SelectItem key={a.uid} value={a.uid}>{a.displayName}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cls-desc">Description</Label>
                <Textarea id="cls-desc" {...form.register('description')} />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2.5">
                <Label htmlFor="cls-active" className="cursor-pointer">Active Class</Label>
                <Controller
                  control={form.control}
                  name="active"
                  render={({ field }) => (
                    <Switch id="cls-active" checked={field.value} onCheckedChange={field.onChange} />
                  )}
                />
              </div>
            </form>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="class-form" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Save Changes' : 'Create Class'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Class Details Dialog */}
      <Dialog open={Boolean(detailClass)} onOpenChange={(o) => !o && setDetailClass(null)}>
        <DialogContent size="xl">
          <DialogHeader>
            <DialogTitle>{detailClass?.name}</DialogTitle>
            <DialogDescription>
              {detailClass?.code} · {detailClass?.categoryName} · {detailClass?.academicYear}
              {detailClass?.coordinatorName ? ` · Coordinator: ${detailClass.coordinatorName}` : ''}
            </DialogDescription>
          </DialogHeader>
          {detailClass && (
            <DialogBody className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <KpiCard label="Assigned Members" value={detailMembers.length} tone="warm" />
                <KpiCard label="Class Requests" value={detailRequests.length} tone="slate" />
                <KpiCard label="Syllabuses Issued" value={detailIssuances.length} tone="success" />
              </div>

              <Tabs defaultValue="members">
                <TabsList>
                  <TabsTrigger value="members">Members ({detailMembers.length})</TabsTrigger>
                  <TabsTrigger value="requests">Requests ({detailRequests.length})</TabsTrigger>
                  <TabsTrigger value="issuances">Distributions ({detailIssuances.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="members" className="space-y-4">
                  {otherMembers.length > 0 && (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Select value={assignMemberId} onValueChange={setAssignMemberId}>
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="Assign or transfer existing member…" />
                        </SelectTrigger>
                        <SelectContent>
                          {otherMembers.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.fullName} ({m.memberId}) {m.className ? `— from ${m.className}` : '— unassigned'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button size="sm" onClick={handleAssignMember} disabled={!assignMemberId}>
                        <UserPlus className="h-3.5 w-3.5" />
                        Assign
                      </Button>
                    </div>
                  )}

                  {detailMembers.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#807873]">
                      No members assigned to this class yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E8E0D8] rounded-lg border border-[#E8E0D8]">
                      {detailMembers.map((m) => (
                        <li key={m.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-medium text-[#302A27]">{m.fullName}</p>
                            <p className="text-[#6E655F] tabular-nums">
                              {m.memberId} · {m.email}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-[#EE6166] hover:bg-red-50"
                            onClick={() => handleRemoveMember(m)}
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            Remove
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>

                <TabsContent value="requests">
                  {detailRequests.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#807873]">No requests from this class.</p>
                  ) : (
                    <ul className="divide-y divide-[#E8E0D8] rounded-lg border border-[#E8E0D8]">
                      {detailRequests.map((r) => (
                        <li key={r.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-medium text-[#302A27]">{r.syllabusTitle}</p>
                            <p className="text-[#6E655F] tabular-nums">
                              {r.requestId} · {r.memberName} · {formatDate(r.submittedAt || r.createdAt)}
                            </p>
                          </div>
                          <RequestStatusLabel status={r.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>

                <TabsContent value="issuances">
                  {detailIssuances.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#807873]">
                      No syllabuses issued to this class yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E8E0D8] rounded-lg border border-[#E8E0D8]">
                      {detailIssuances.map((iss) => (
                        <li key={iss.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                          <div>
                            <p className="font-medium text-[#302A27]">{iss.syllabusTitle}</p>
                            <p className="text-[#6E655F]">
                              {iss.memberName} · {iss.issuanceType === 'class_wide' ? 'Class-wide' : 'Individual'}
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
            <Button variant="outline" onClick={() => setDetailClass(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete class?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete <strong>{deleteTarget?.name}</strong>?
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
    </PageWrapper>
  );
}
