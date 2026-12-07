import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, ensureFirestoreOnline } from '../services/firebase/config';
import {
  getUserDoc,
  upsertUserDoc,
  getMemberByUid,
  getApplicationSettings,
  DEFAULT_SETTINGS,
} from '../services/firestore';
import { APP_BRAND } from '../constants/assets';
import { extractFriendlyError } from '../services/firebase/errors';
import type { AppUser, ApplicationSettings, MemberRecord, UserRole } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  appUser: AppUser | null;
  memberProfile: MemberRecord | null;
  settings: ApplicationSettings;
  authReady: boolean;
  loadingProfile: boolean;
  profileError: string | null;
  /** Real role from Firestore (used for authorization) */
  actualRole: UserRole | null;
  /** Effective role shown in UI (allows Super Admin to preview Member / App Admin portals) */
  effectiveRole: UserRole | null;
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
  isSuperAdmin: boolean;
  isAdminView: boolean;
  signInAdminWithGoogle: () => Promise<void>;
  signInMemberWithEmail: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshSettings: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [memberProfile, setMemberProfile] = useState<MemberRecord | null>(null);
  const [settings, setSettings] = useState<ApplicationSettings>(DEFAULT_SETTINGS);
  const [authReady, setAuthReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [previewRole, setPreviewRoleState] = useState<UserRole | null>(null);

  const refreshSettings = useCallback(async () => {
    const s = await getApplicationSettings();
    setSettings(s);
  }, []);

  const loadUserProfile = useCallback(async (user: User) => {
    setLoadingProfile(true);
    setProfileError(null);
    try {
      await user.getIdToken();
      await ensureFirestoreOnline();

      let existing: AppUser | null = null;
      try {
        existing = await getUserDoc(user.uid);
      } catch (firstErr) {
        const firstMsg = firstErr instanceof Error ? firstErr.message.toLowerCase() : '';
        if (firstMsg.includes('client is offline') || firstMsg.includes('unavailable')) {
          await new Promise((r) => setTimeout(r, 1200));
          await ensureFirestoreOnline();
          existing = await getUserDoc(user.uid);
        } else {
          throw firstErr;
        }
      }

      const isBootstrapOwner =
        user.email?.toLowerCase() === APP_BRAND.ownerEmail.toLowerCase();

      if (!existing && isBootstrapOwner) {
        await upsertUserDoc(
          user.uid,
          {
            uid: user.uid,
            email: user.email || APP_BRAND.ownerEmail,
            displayName: user.displayName || 'Super Administrator',
            role: 'super_admin',
            photoURL: user.photoURL || '',
            assignedClassIds: [],
            canManageHelp: true,
            active: true,
          },
          true,
        );
        existing = await getUserDoc(user.uid);
      }

      if (!existing) {
        // Fallback check: maybe an admin created a member profile linked by uid
        const member = await getMemberByUid(user.uid);
        if (member) {
          existing = {
            id: user.uid,
            uid: user.uid,
            email: member.email,
            displayName: member.fullName,
            role: 'member',
            photoURL: member.photoURL || '',
            assignedClassIds: [],
            canManageHelp: false,
            active: member.status === 'active',
            memberDocId: member.id,
          };
          setMemberProfile(member);
        } else {
          setAppUser(null);
          setMemberProfile(null);
          setProfileError(
            'No AIM Z6 Supply account record was found for this email. Please ask your Super Administrator to grant access.',
          );
          return;
        }
      } else {
        const member = await getMemberByUid(user.uid).catch(() => null);
        setMemberProfile(member);
      }

      if (!existing.active) {
        setAppUser(null);
        setMemberProfile(null);
        setProfileError(
          'Your account has been deactivated. Contact your administrator for assistance.',
        );
        return;
      }

      setAppUser(existing);
      await getApplicationSettings().then(setSettings).catch(() => {});
    } catch (error) {
      console.error('Error loading profile:', error);
      const raw = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      const isOffline = raw.includes('client is offline') || raw.includes('unavailable');
      const isPermissionDenied = raw.includes('permission') || raw.includes('permission_denied');
      const isBootstrapOwner =
        user.email?.toLowerCase() === APP_BRAND.ownerEmail.toLowerCase();

      if (isOffline) {
        setProfileError(
          'Signed in with Google, but Firestore could not be reached (client is offline). Make sure a Cloud Firestore database is created in your aim-z6-supply Firebase Console (default database) and no firewall/extension is blocking firestore.googleapis.com.',
        );
      } else if (isPermissionDenied && isBootstrapOwner) {
        setProfileError(
          'Signed in with Google, but Firestore denied access. Please publish the generated firestore.rules in your aim-z6-supply Firebase Console.',
        );
      } else {
        setProfileError(extractFriendlyError(error));
      }
      setAppUser(null);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadUserProfile(user);
      } else {
        setAppUser(null);
        setMemberProfile(null);
        setPreviewRoleState(null);
        setProfileError(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserProfile]);

  const setPreviewRole = useCallback(
    (role: UserRole | null) => {
      if (appUser?.role !== 'super_admin') {
        setPreviewRoleState(null);
        return;
      }
      setPreviewRoleState(role === 'super_admin' ? null : role);
    },
    [appUser?.role],
  );

  const signInAdminWithGoogle = useCallback(async () => {
    setProfileError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setProfileError(extractFriendlyError(err));
      throw err;
    }
  }, []);

  const signInMemberWithEmail = useCallback(async (email: string, password: string) => {
    setProfileError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setProfileError(extractFriendlyError(err));
      throw err;
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    setPreviewRoleState(null);
    setAppUser(null);
    setMemberProfile(null);
    setProfileError(null);
    await signOut(auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadUserProfile(auth.currentUser);
    }
  }, [loadUserProfile]);

  const actualRole = appUser?.role ?? null;
  const effectiveRole =
    actualRole === 'super_admin' && previewRole ? previewRole : actualRole;
  const isSuperAdmin = actualRole === 'super_admin';
  const isAdminView = effectiveRole === 'super_admin' || effectiveRole === 'app_admin';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        memberProfile,
        settings,
        authReady,
        loadingProfile,
        profileError,
        actualRole,
        effectiveRole,
        previewRole,
        setPreviewRole,
        isSuperAdmin,
        isAdminView,
        signInAdminWithGoogle,
        signInMemberWithEmail,
        requestPasswordReset,
        logout,
        refreshProfile,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
