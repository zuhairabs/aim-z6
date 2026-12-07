import { useState, useEffect } from 'react';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { updateMemberRecord, updateUserDoc } from '../../services/firestore';
import { extractFriendlyError } from '../../services/firebase/errors';
import { PageWrapper } from '../../components/layout/PageWrapper';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/primitives';
import { CloudinarySingleUploader } from '../../components/forms/CloudinaryUploader';
import type { StoredFileMeta } from '../../types';

export function MyProfilePage() {
  const { appUser, memberProfile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [photo, setPhoto] = useState<StoredFileMeta | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(memberProfile?.fullName || appUser?.displayName || '');
    setMobile(memberProfile?.mobile || '');
    const url = memberProfile?.photoURL || appUser?.photoURL;
    setPhoto(
      url
        ? {
            name: 'Profile Photo',
            url,
            fileId: memberProfile?.photoFileId || appUser?.photoFileId,
          }
        : null,
    );
  }, [memberProfile, appUser]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser) return;
    if (fullName.trim().length < 2) {
      toast.error('Please enter your full name.');
      return;
    }
    setSaving(true);
    try {
      await updateUserDoc(appUser.uid, {
        displayName: fullName.trim(),
        photoURL: photo?.url || '',
        photoFileId: photo?.fileId || '',
      });
      if (memberProfile) {
        await updateMemberRecord(memberProfile.id, {
          fullName: fullName.trim(),
          mobile: mobile.trim(),
          photoURL: photo?.url || '',
          photoFileId: photo?.fileId || '',
        });
      }
      await refreshProfile();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageWrapper
      title="My Profile"
      description="Manage your personal contact information and profile photo."
      maxWidthClass="max-w-2xl"
    >
      <Card>
        <CardHeader>
          <CardTitle>Account & Class Information</CardTitle>
          <CardDescription>
            Class assignments and Member IDs are managed by your administrator.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            <CloudinarySingleUploader
              label="Profile Photo"
              folder="/members"
              kind="image"
              value={photo}
              onChange={setPhoto}
              helperText="Square headshot recommended"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">Full Name</Label>
                <Input
                  id="prof-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-email">Email Address</Label>
                <Input id="prof-email" value={appUser?.email || ''} disabled />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-mobile">Mobile Number</Label>
                <Input
                  id="prof-mobile"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="+1 555-0123"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Member ID</Label>
                <Input value={memberProfile?.memberId || '—'} disabled className="tabular-nums" />
              </div>
              <div className="space-y-1.5">
                <Label>Assigned Class</Label>
                <Input value={memberProfile?.className || 'Not assigned'} disabled />
              </div>
              <div className="space-y-1.5">
                <Label>Class Category · Academic Year</Label>
                <Input
                  value={
                    memberProfile
                      ? `${memberProfile.classCategoryName || '—'} · ${memberProfile.academicYear}`
                      : '—'
                  }
                  disabled
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </PageWrapper>
  );
}
