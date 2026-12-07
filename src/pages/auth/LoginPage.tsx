import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Mail, Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { ASSETS, APP_BRAND } from '../../constants/assets';
import { memberLoginSchema, passwordResetSchema } from '../../schemas';
import { extractFriendlyError } from '../../services/firebase/errors';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/primitives';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../components/ui/dialog';
import type { z } from 'zod';

type MemberLoginValues = z.infer<typeof memberLoginSchema>;
type PasswordResetValues = z.infer<typeof passwordResetSchema>;

const FEATURE_HIGHLIGHTS = [
  {
    title: 'Curated Syllabus Catalogue',
    description: 'Browse approved Shia Islamic educational modules by class, subject, and language.',
  },
  {
    title: 'Transparent Request Tracking',
    description: 'Follow every request across a clear 10-step review and approval timeline.',
  },
  {
    title: 'Seamless PDF & Class Issuance',
    description: 'Access officially issued syllabuses, instructions, and downloads in one place.',
  },
];

export function LoginPage() {
  const {
    signInAdminWithGoogle,
    signInMemberWithEmail,
    requestPasswordReset,
    refreshProfile,
    firebaseUser,
    profileError,
    logout,
  } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [memberLoading, setMemberLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const loginForm = useForm<MemberLoginValues>({
    resolver: zodResolver(memberLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  const resetForm = useForm<PasswordResetValues>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { email: '' },
  });

  const handleMemberSubmit = async (values: MemberLoginValues) => {
    setMemberLoading(true);
    try {
      await signInMemberWithEmail(values.email, values.password);
      toast.success('Welcome back to AIM Z6 Supply.');
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setMemberLoading(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setGoogleLoading(true);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleRetryProfile = async () => {
    setRetrying(true);
    try {
      await refreshProfile();
    } finally {
      setRetrying(false);
    }
  };

  const handlePasswordReset = async (values: PasswordResetValues) => {
    setResetLoading(true);
    try {
      await requestPasswordReset(values.email);
      setResetSent(true);
      toast.success('Password reset instructions sent.');
    } catch (err) {
      toast.error(extractFriendlyError(err));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="page-wrapper-bg relative flex min-h-[100svh] flex-col items-center justify-center px-4 py-10">
      <div className="hl-noise-overlay" aria-hidden="true" />

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#D1C3B5] bg-white hl-card-shadow lg:grid-cols-12">
        {/* Left Hidayat Library Editorial Column */}
        <div className="flex flex-col justify-between bg-[#EEE5DA]/85 p-7 sm:p-9 lg:col-span-6 lg:border-r lg:border-[#D1C3B5] lg:p-10">
          <div className="space-y-6">
            <div className="flex items-center gap-3.5">
              <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full border border-[#D1C3B5] hl-medallion-shadow">
                <img
                  src={ASSETS.logo}
                  alt={APP_BRAND.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-cover"
                />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#7E655D]/75">
                  Association of Imam Mahdi (ATFS)
                </p>
                <p className="font-serif text-lg font-bold text-[#7E655D]">
                  {APP_BRAND.name}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <h1 className="font-serif text-3xl font-bold leading-tight text-[#7E655D] sm:text-4xl">
                Welcome to{' '}
                <span className="underline decoration-[#D1C3B5] decoration-2 underline-offset-4">
                  {APP_BRAND.name}
                </span>
              </h1>
              <p className="text-sm leading-relaxed text-[#584640]/90">
                Coordinate madrasa classes, request approved syllabuses, track approvals, and
                distribute multilingual curriculum materials from one unified space.
              </p>
            </div>

            {/* Hidayat Library AdInfoItem-style Feature Cards */}
            <div className="space-y-2.5 pt-2">
              {FEATURE_HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-dashed border-[#D1C3B5] bg-white/95 px-3.5 py-2.5"
                >
                  <img
                    src={ASSETS.bookIcon}
                    alt=""
                    aria-hidden="true"
                    className="mt-0.5 h-9 w-9 shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="font-serif text-sm font-bold text-[#7E655D]">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#6E655F]">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-7 hidden items-center justify-between border-t border-dashed border-[#D1C3B5] pt-4 text-xs text-[#7E655D] lg:flex">
            <span className="font-medium">Classes &middot; Requests &middot; Issuances &middot; Analytics</span>
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#584640] border border-[#D1C3B5]">
              AY {APP_BRAND.defaultAcademicYear}
            </span>
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-9 lg:col-span-6 lg:p-11">
          <div className="mb-6">
            <span className="inline-block rounded-full border border-dashed border-[#D1C3B5] bg-[#FBF8F5] px-3 py-1 text-[11px] font-medium text-[#7E655D]">
              Portal Access
            </span>
            <h2 className="mt-3 font-serif text-2xl font-bold text-[#7E655D] sm:text-3xl">
              Sign in to continue
            </h2>
            <p className="mt-1 text-sm text-[#6E655F]">
              Members and administrators can sign in with their registered email and password.
            </p>
          </div>

          {profileError && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs leading-relaxed text-red-900">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EE6166]" />
                <div className="space-y-2">
                  <p>{profileError}</p>
                  {firebaseUser && (
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={handleRetryProfile}
                        disabled={retrying}
                        className="font-medium text-[#314F6A] underline underline-offset-2 cursor-pointer disabled:opacity-60"
                      >
                        {retrying ? 'Checking access…' : 'Retry'}
                      </button>
                      <button
                        type="button"
                        onClick={() => logout()}
                        className="font-medium text-[#584640] underline underline-offset-2 cursor-pointer"
                      >
                        Sign out ({firebaseUser.email})
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={loginForm.handleSubmit(handleMemberSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="member-email">Email Address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7E655D]/70" />
                <Input
                  id="member-email"
                  type="email"
                  autoComplete="email"
                  placeholder="member@organization.org"
                  className="pl-10"
                  {...loginForm.register('email')}
                />
              </div>
              {loginForm.formState.errors.email && (
                <p className="text-xs text-[#DC4F54]">
                  {loginForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="member-password">Password</Label>
                <button
                  type="button"
                  onClick={() => {
                    setResetSent(false);
                    resetForm.setValue('email', loginForm.getValues('email') || '');
                    setResetOpen(true);
                  }}
                  className="text-xs font-medium text-[#314F6A] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7E655D]/70" />
                <Input
                  id="member-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="pl-10"
                  {...loginForm.register('password')}
                />
              </div>
              {loginForm.formState.errors.password && (
                <p className="text-xs text-[#DC4F54]">
                  {loginForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="earth"
              size="pill"
              className="mt-2 h-11 w-full"
              disabled={memberLoading || googleLoading}
            >
              {memberLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in
            </Button>

            <div className="flex flex-col items-center gap-2.5 border-t border-dashed border-[#D1C3B5] pt-4 text-center">
              <p className="text-xs text-[#6E655F]">
                Members use their provisioned login. Administrators can also use Google.
              </p>
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={handleGoogleAdminSignIn}
                disabled={googleLoading || memberLoading}
                className="rounded-full px-4"
              >
                {googleLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Login as Administrator
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Password Reset Dialog */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Enter your registered email address to receive a password reset link.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            {resetSent ? (
              <div className="flex flex-col items-center gap-2 py-4 text-center">
                <CheckCircle2 className="h-9 w-9 text-emerald-700" />
                <p className="text-sm font-medium text-[#302A27]">Reset email sent</p>
                <p className="text-xs text-[#6E655F]">
                  Please check your inbox and spam folder for the reset link.
                </p>
              </div>
            ) : (
              <form
                id="reset-pw-form"
                onSubmit={resetForm.handleSubmit(handlePasswordReset)}
                className="space-y-3"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email">Email Address</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    placeholder="member@organization.org"
                    {...resetForm.register('email')}
                  />
                  {resetForm.formState.errors.email && (
                    <p className="text-xs text-[#DC4F54]">
                      {resetForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
              </form>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              {resetSent ? 'Done' : 'Cancel'}
            </Button>
            {!resetSent && (
              <Button type="submit" form="reset-pw-form" disabled={resetLoading}>
                {resetLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Reset Link
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
