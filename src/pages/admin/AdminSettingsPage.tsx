import { useEffect, useState, useCallback } from 'react';
import { Save, Database, Trash2, Loader2, Shield, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import {
  saveApplicationSettings,
  listUsers,
  updateUserDoc,
  upsertUserDoc,
  seedDemoDataset,
  clearDemoDataset,
} from '../../services/firestore';
import { createEmailPasswordAuthAccount } from '../../services/firebase/config';
import { extractFriendlyError } from '../../services/firebase/errors';
import { ACADEMIC_YEARS } from '../../constants/assets';
import type { AppUser, UserRole } from '../../types';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../components/ui/dialog';
import { Label, Switch, ActiveStatusLabel } from '../../components/ui/primitives';

export function AdminSettingsPage() {
  const { appUser, settings, refreshSettings } = useAuth();
  const [orgName, setOrgName] = useState(settings.organizationName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [supportHours, setSupportHours] = useState(settings.supportHours);
  const [defaultYear, setDefaultYear] = useState(settings.defaultAcademicYear);
  const [reqPrefix, setReqPrefix] = useState(settings.requestIdPrefix);
  const [allowNoClass, setAllowNoClass] = useState(settings.allowMembersWithoutClass);
  const [saving, setSaving] = useState(false);

  const [users, setUsers] = useState<AppUser[]>([]);
  const [seeding, setSeeding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [adminDialogOpen, setAdminDialogOpen] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminRole, setAdminRole] = useState<'app_admin' | 'super_admin'>('app_admin');

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await listUsers());
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  }, []);

  useEffect(() => {
    setOrgName(settings.organizationName);
    setTagline(settings.tagline);
    setSupportEmail(settings.supportEmail);
    setSupportPhone(settings.supportPhone);
    setSupportHours(settings.supportHours);
    setDefaultYear(settings.defaultAcademicYear);
    setReqPrefix(settings.requestIdPrefix);
    setAllowNoClass(settings.allowMembersWithoutClass);
  }, [settings]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveApplicationSettings({
        organizationName: orgName.trim() || 'AIM Z6 Supply',
        tagline: tagline.trim(),
        supportEmail: supportEmail.trim(),
        supportPhone: supportPhone.trim(),
        supportHours: supportHours.trim(),
        defaultAcademicYear: defaultYear,
        requestIdPrefix: reqPrefix.trim().toUpperCase() || 'REQ',
        allowMembersWithoutClass: allowNoClass,
      });
      await refreshSettings();
      toast.success('Application settings saved.');
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (user: AppUser, nextRole: UserRole) => {
    if (user.uid === appUser?.uid) {
      toast.error('You cannot change your own Super Admin role.');
      return;
    }
    try {
      await updateUserDoc(user.uid, { role: nextRole });
      toast.success(`Updated ${user.displayName}'s role.`);
      await loadUsers();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const resetAdminForm = () => {
    setAdminName('');
    setAdminEmail('');
    setAdminPassword('');
    setAdminRole('app_admin');
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = adminName.trim();
    const email = adminEmail.trim().toLowerCase();
    if (!name || !email || adminPassword.length < 6) {
      toast.error('Enter a name, valid email, and password of at least 6 characters.');
      return;
    }

    setAdminSaving(true);
    try {
      const { uid } = await createEmailPasswordAuthAccount(email, adminPassword, true);
      await upsertUserDoc(
        uid,
        {
          uid,
          email,
          displayName: name,
          role: adminRole,
          photoURL: '',
          assignedClassIds: [],
          canManageHelp: adminRole === 'super_admin',
          active: true,
        },
        true,
      );
      toast.success(`${name} was added as ${adminRole === 'super_admin' ? 'a Super Admin' : 'an Application Admin'}.`);
      setAdminDialogOpen(false);
      resetAdminForm();
      await loadUsers();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setAdminSaving(false);
    }
  };

  const handleToggleHelpPerm = async (user: AppUser) => {
    try {
      await updateUserDoc(user.uid, { canManageHelp: !user.canManageHelp });
      toast.success('Updated Help CMS permission.');
      await loadUsers();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await seedDemoDataset(appUser?.displayName || 'Super Admin');
      await refreshSettings();
      toast.success(`Seeded ${res.created} demo records (tagged isDemo: true).`);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      const res = await clearDemoDataset();
      await refreshSettings();
      toast.success(`Removed ${res.deleted} demo records. Production data untouched.`);
      setConfirmClearOpen(false);
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setClearing(false);
    }
  };

  return (
    <PageWrapper
      title="Settings"
      description="Configure organization defaults, manage administrator permissions, and manage demo data."
      maxWidthClass="max-w-4xl"
    >
      {/* General Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Organization & Defaults</CardTitle>
          <CardDescription>Displayed in headers, Help Centre support, and new forms.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Organization Name</Label>
                <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Tagline</Label>
                <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Support Email</Label>
                <Input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Support Phone</Label>
                <Input value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Support Hours</Label>
                <Input value={supportHours} onChange={(e) => setSupportHours(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Default Academic Year</Label>
                <Select value={defaultYear} onValueChange={setDefaultYear}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACADEMIC_YEARS.map((y) => (
                      <SelectItem key={y} value={y}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Request Reference Prefix</Label>
                <Input
                  value={reqPrefix}
                  onChange={(e) => setReqPrefix(e.target.value.toUpperCase())}
                  maxLength={10}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] px-3 py-2 self-end h-10">
                <Label className="cursor-pointer">Allow members without active class</Label>
                <Switch checked={allowNoClass} onCheckedChange={setAllowNoClass} />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Settings
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Role & Admin Access Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Users & Administrator Roles
          </CardTitle>
          <CardDescription>
            Promote Application Admins or grant Help & FAQ Management permissions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E8E0D8] bg-[#FBF8F5] p-3">
            <p className="text-xs text-[#6E655F]">
              Add an administrator with email/password access without signing yourself out.
            </p>
            <Button type="button" size="sm" onClick={() => setAdminDialogOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Add Administrator
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E8E0D8] text-[#6E655F]">
                <tr>
                  <th className="py-2">User</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Help CMS</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E0D8]">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-[#302A27]">{u.displayName}</p>
                      <p className="text-[11px] text-[#6E655F]">{u.email}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Select
                        value={u.role}
                        onValueChange={(v) => handleRoleChange(u, v as UserRole)}
                        disabled={u.uid === appUser?.uid}
                      >
                        <SelectTrigger className="h-8 w-[160px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="super_admin">Super Admin</SelectItem>
                          <SelectItem value="app_admin">Application Admin</SelectItem>
                          <SelectItem value="member">Class Member</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Switch
                        checked={u.role === 'super_admin' || u.canManageHelp}
                        disabled={u.role !== 'app_admin'}
                        onCheckedChange={() => handleToggleHelpPerm(u)}
                      />
                    </td>
                    <td className="py-2.5">
                      <ActiveStatusLabel active={u.active} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={adminDialogOpen}
        onOpenChange={(open) => {
          setAdminDialogOpen(open);
          if (!open && !adminSaving) resetAdminForm();
        }}
      >
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Add Administrator</DialogTitle>
            <DialogDescription>
              Create an email/password login and assign its administrator role.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAdmin}>
            <DialogBody className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-name">Full name</Label>
                <Input id="admin-name" value={adminName} onChange={(e) => setAdminName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-email">Email address</Label>
                <Input id="admin-email" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-password">Temporary password</Label>
                <Input id="admin-password" type="password" minLength={6} value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} required />
                <p className="text-[11px] text-[#807873]">A password reset email will be sent after creation.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-role">Role</Label>
                <Select value={adminRole} onValueChange={(value) => setAdminRole(value as 'app_admin' | 'super_admin')}>
                  <SelectTrigger id="admin-role"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="app_admin">Application Admin</SelectItem>
                    <SelectItem value="super_admin">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdminDialogOpen(false)} disabled={adminSaving}>
                Cancel
              </Button>
              <Button type="submit" disabled={adminSaving}>
                {adminSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {adminSaving ? 'Creating…' : 'Create Administrator'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>


      {/* Demo Data Seeder & Cleaner */}
      <Card>
        <CardHeader>
          <CardTitle>Demo Dataset (Isolated from Production)</CardTitle>
          <CardDescription>
            Every sample document is tagged <code>isDemo: true</code> so you can explore the full
            workflow and remove sample records without affecting real data.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button onClick={handleSeed} disabled={seeding || clearing}>
            {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
            Seed Demo Data
          </Button>
          <Button
            variant="outline"
            className="text-[#EE6166] hover:bg-red-50 hover:text-[#DC4F54]"
            onClick={() => setConfirmClearOpen(true)}
            disabled={seeding || clearing}
          >
            <Trash2 className="h-4 w-4" />
            Clear Demo Data
          </Button>
        </CardContent>
      </Card>

      <AlertDialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove all tagged demo records?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes only records flagged <code>isDemo: true</code> across categories,
              classes, members, syllabuses, requests, issuances, guides, FAQs, and announcements.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clearing}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={clearing} onClick={handleClear}>
              {clearing ? 'Removing…' : 'Remove Demo Data'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageWrapper>
  );
}
