import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate, Outlet, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  ClipboardList,
  BookOpenCheck,
  Library,
  HelpCircle,
  UserCircle,
  Inbox,
  BookMarked,
  GraduationCap,
  Users,
  FolderTree,
  LifeBuoy,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Menu,
  X,
  Eye,
  ChevronDown,
  Bell,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { ASSETS, APP_BRAND } from '../../constants/assets';
import { cn, getInitials } from '../../lib/utils';
import type { UserRole } from '../../types';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '../ui/primitives';

interface NavItem {
  label: string;
  shortLabel: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  superAdminOnly?: boolean;
  helpPermission?: boolean;
}

const MEMBER_NAV: NavItem[] = [
  { label: 'Dashboard', shortLabel: 'Home', to: '/member/dashboard', icon: LayoutDashboard },
  { label: 'Request Syllabus', shortLabel: 'Request', to: '/member/request-syllabus', icon: FilePlus2 },
  { label: 'My Requests', shortLabel: 'Requests', to: '/member/my-requests', icon: ClipboardList },
  { label: 'My Syllabuses', shortLabel: 'Issued', to: '/member/my-syllabuses', icon: BookOpenCheck },
  { label: 'Syllabus Catalogue', shortLabel: 'Catalogue', to: '/catalogue', icon: Library },
  { label: 'Help & FAQ', shortLabel: 'Help', to: '/help', icon: HelpCircle },
  { label: 'My Profile', shortLabel: 'Profile', to: '/member/profile', icon: UserCircle },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Dashboard', shortLabel: 'Home', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Syllabus Requests', shortLabel: 'Requests', to: '/admin/requests', icon: Inbox },
  { label: 'Syllabus Management', shortLabel: 'Syllabuses', to: '/admin/syllabuses', icon: BookMarked },
  { label: 'Syllabus Catalogue', shortLabel: 'Catalogue', to: '/catalogue', icon: Library },
  { label: 'Classes', shortLabel: 'Classes', to: '/admin/classes', icon: GraduationCap },
  { label: 'Members', shortLabel: 'Members', to: '/admin/members', icon: Users },
  { label: 'Anticipation', shortLabel: 'Anticipation', to: '/admin/anticipation', icon: ClipboardList },
  { label: 'Class Categories', shortLabel: 'Categories', to: '/admin/categories', icon: FolderTree, superAdminOnly: true },
  { label: 'Help & FAQ Management', shortLabel: 'Help CMS', to: '/admin/help-management', icon: LifeBuoy, helpPermission: true },
  { label: 'Analytics & Reports', shortLabel: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Settings', shortLabel: 'Settings', to: '/admin/settings', icon: Settings, superAdminOnly: true },
];

const ROUTE_LABELS: Record<string, string> = {
  '/member/dashboard': 'Dashboard',
  '/member/request-syllabus': 'Request Syllabus',
  '/member/my-requests': 'My Requests',
  '/member/my-syllabuses': 'My Syllabuses',
  '/member/profile': 'My Profile',
  '/admin/dashboard': 'Dashboard',
  '/admin/requests': 'Syllabus Requests',
  '/admin/syllabuses': 'Syllabus Management',
  '/admin/classes': 'Classes',
  '/admin/members': 'Members',
  '/admin/anticipation': 'Anticipation',
  '/admin/categories': 'Class Categories',
  '/admin/help-management': 'Help & FAQ Management',
  '/admin/analytics': 'Analytics & Reports',
  '/admin/settings': 'Settings',
  '/catalogue': 'Syllabus Catalogue',
  '/help': 'Help & FAQ',
};

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  app_admin: 'Application Admin',
  member: 'Class Member',
};

export function AppShell() {
  const {
    appUser,
    settings,
    effectiveRole,
    previewRole,
    setPreviewRole,
    isSuperAdmin,
    isAdminView,
    logout,
  } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const visibleNav = isAdminView
    ? ADMIN_NAV.filter((item) => {
        if (item.superAdminOnly && effectiveRole !== 'super_admin') return false;
        if (item.helpPermission && effectiveRole === 'app_admin' && !appUser?.canManageHelp) {
          return false;
        }
        return true;
      })
    : MEMBER_NAV;

  const mobileBottomItems = visibleNav.slice(0, 4);
  const brandTitle = settings.organizationName || APP_BRAND.name;
  const pageLabel = ROUTE_LABELS[location.pathname] || 'Overview';
  const portalLabel = isAdminView ? 'Admin Portal' : 'Member Portal';

  const handleRoleSwitch = (nextRole: UserRole) => {
    setPreviewRole(nextRole === 'super_admin' ? null : nextRole);
    setMobileMenuOpen(false);
    if (nextRole === 'member') {
      navigate('/member/dashboard');
      toast.info('Previewing Class Member portal');
    } else if (nextRole === 'app_admin') {
      navigate('/admin/dashboard');
      toast.info('Previewing Application Admin portal');
    } else {
      navigate('/admin/dashboard');
      toast.info('Returned to Super Admin view');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
    toast.success('Signed out safely.');
  };

  return (
    <div className="flex min-h-[100svh] w-full bg-[#FBF8F5] text-[#302A27]">
      {/* Hidayat Library Subtle Film-Grain Texture Overlay */}
      <div className="hl-noise-overlay" aria-hidden="true" />

      {/* Desktop Sidebar (Hidayat Library Warm Parchment Rail with Inset Shadow) */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-[100svh] shrink-0 border-r border-[#D1C3B5] bg-[#EEE5DA] hl-sidebar-shadow transition-[width] duration-200 z-20',
          collapsed ? 'lg:w-[88px]' : 'lg:w-[260px]',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-[#D1C3B5]/80 px-3.5',
            collapsed ? 'justify-center gap-1' : 'justify-between gap-2',
          )}
        >
          <button
            type="button"
            onClick={() => navigate(isAdminView ? '/admin/dashboard' : '/member/dashboard')}
            className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#D1C3B5] hl-medallion-shadow">
              <img
                src={ASSETS.logo}
                alt={brandTitle}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover"
              />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate font-serif text-base font-bold tracking-tight text-[#7E655D]">
                  {brandTitle}
                </span>
                <span className="block truncate text-[10px] font-medium uppercase tracking-wider text-[#7E655D]/70">
                  {portalLabel}
                </span>
              </div>
            )}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-full p-1.5 text-[#7E655D] transition-colors hover:bg-[#FBF8F5] cursor-pointer"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-2.5">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D1C3B5] bg-[#FBF8F5] text-[#7E655D] transition-colors hover:border-[#7E655D] cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <nav
          className={cn(
            'flex-1 overflow-y-auto py-4',
            collapsed ? 'flex flex-col items-center gap-2.5 px-2' : 'space-y-1.5 px-3',
          )}
          aria-label="Primary navigation"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  collapsed
                    ? cn(
                        'flex h-12 w-12 items-center justify-center rounded-full bg-[#FBF8F5] transition-all duration-150',
                        isActive
                          ? 'border-2 border-dashed border-[#7E655D] text-[#7E655D] shadow-[0_3px_10px_rgba(126,101,93,0.18)]'
                          : 'border border-transparent text-[#7E655D]/65 hover:border-2 hover:border-dashed hover:border-[#D1C3B5] hover:text-[#7E655D]',
                      )
                    : cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 whitespace-nowrap',
                        isActive
                          ? 'border-2 border-dashed border-[#7E655D]/75 bg-[#FBF8F5] font-semibold text-[#584640] shadow-[0_3px_10px_rgba(126,101,93,0.12)]'
                          : 'border-2 border-transparent text-[#584640] hover:border-dashed hover:border-[#D1C3B5] hover:bg-[#FBF8F5]/75 hover:text-[#302A27]',
                      )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex shrink-0 items-center justify-center rounded-lg transition-colors',
                        !collapsed && 'h-7 w-7',
                        !collapsed &&
                          (isActive
                            ? 'bg-[#314F6A] text-white'
                            : 'bg-[#FBF8F5]/80 text-[#7E655D]'),
                      )}
                    >
                      <Icon className={collapsed ? 'h-5 w-5' : 'h-4 w-4'} />
                    </span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Hidayat Library Support Pill + Account Footer */}
        <div className="space-y-3 border-t border-[#D1C3B5]/80 p-3">
          {collapsed ? (
            <Link
              to="/help"
              title="Support & Help Centre"
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#577A98] shadow-[0_4px_12px_rgba(49,79,106,0.28)] transition-colors hover:bg-[#314F6A]"
            >
              <Bell className="h-4.5 w-4.5 text-[#F6C582]" />
            </Link>
          ) : (
            <Link
              to="/help"
              className="group flex h-11 items-center gap-3 rounded-full bg-[#577A98] p-1.5 pr-4 text-white shadow-[0_4px_12px_rgba(49,79,106,0.22)] transition-colors hover:bg-[#314F6A]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#314F6A] transition-colors group-hover:bg-[#577A98]">
                <Bell className="h-4 w-4 text-[#F6C582]" />
              </span>
              <span className="text-xs font-semibold tracking-wide text-[#FBF8F5]">
                Support Desk
              </span>
            </Link>
          )}

          {!collapsed && (
            <div className="rounded-xl bg-[#FBF8F5]/75 px-3 py-2 border border-[#D1C3B5]/60">
              <p className="truncate text-xs font-semibold text-[#584640]">
                {appUser?.displayName || 'User'}
              </p>
              <p className="truncate text-[11px] text-[#7E655D]">
                {effectiveRole ? ROLE_LABELS[effectiveRole] : ''}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#584640] transition-colors hover:bg-[#FBF8F5] cursor-pointer',
              collapsed && 'justify-center px-0',
            )}
            title="Sign out"
          >
            <LogOut className="h-4 w-4 shrink-0 text-[#7E655D]" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-[54px] lg:h-16 items-center justify-between gap-4 border-b border-[#D1C3B5]/85 bg-[#FBF8F5]/90 px-4 backdrop-blur-md lg:px-8">
          {/* Zone 1: Mobile brand OR Desktop breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D1C3B5] bg-white p-0.5 lg:hidden">
              <img
                src={ASSETS.logo}
                alt={brandTitle}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover"
              />
            </span>
            <span className="truncate font-serif text-base font-bold text-[#7E655D] lg:hidden">
              {brandTitle}
            </span>
            <div className="hidden lg:flex items-center gap-2 text-sm text-[#7E655D]/80 whitespace-nowrap">
              <span>{portalLabel}</span>
              <span aria-hidden="true" className="text-[#D1C3B5]">/</span>
              <span className="font-serif text-base font-semibold text-[#584640]">{pageLabel}</span>
            </div>
          </div>

          {/* Zone 2: Right actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isSuperAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                      previewRole
                        ? 'border-[#F6C582] bg-[#FFDCAC]/70 text-[#584640]'
                        : 'border-[#D1C3B5] bg-white text-[#584640] hover:bg-[#EEE5DA]/70',
                    )}
                  >
                    <Eye className="h-3.5 w-3.5 text-[#7E655D]" />
                    <span className="hidden sm:inline">
                      {previewRole ? `Preview: ${ROLE_LABELS[previewRole]}` : 'Switch View'}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleRoleSwitch('super_admin')}>
                    Super Admin View {!previewRole && '· Active'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleRoleSwitch('app_admin')}>
                    Application Admin Preview {previewRole === 'app_admin' && '· Active'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleRoleSwitch('member')}>
                    Class Member Preview {previewRole === 'member' && '· Active'}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-[#D1C3B5] bg-white pl-1.5 pr-3 text-xs font-medium text-[#584640] shadow-[0_1px_3px_rgba(126,101,93,0.1)] hover:bg-[#EEE5DA]/50 cursor-pointer"
                >
                  {appUser?.photoURL ? (
                    <img
                      src={appUser.photoURL}
                      alt={appUser.displayName}
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#314F6A] text-[10px] font-semibold text-white">
                      {getInitials(appUser?.displayName)}
                    </span>
                  )}
                  <span className="hidden md:inline max-w-[140px] truncate">
                    {appUser?.displayName}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <div className="px-2.5 py-2">
                  <p className="truncate text-xs font-medium text-[#302A27]">
                    {appUser?.displayName}
                  </p>
                  <p className="truncate text-[11px] text-[#6E655F]">{appUser?.email}</p>
                </div>
                <DropdownMenuSeparator />
                {!isAdminView && (
                  <DropdownMenuItem onClick={() => navigate('/member/profile')}>
                    <UserCircle className="h-3.5 w-3.5" />
                    My Profile
                  </DropdownMenuItem>
                )}
                {isSuperAdmin && (
                  <DropdownMenuItem onClick={() => navigate('/admin/settings')}>
                    <Settings className="h-3.5 w-3.5" />
                    Settings
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => navigate('/help')}>
                  <HelpCircle className="h-3.5 w-3.5" />
                  Help & FAQ
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-[#EE6166] focus:bg-red-50 focus:text-[#DC4F54]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Active Role Preview Banner */}
        {isSuperAdmin && previewRole && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F6C582] bg-[#FFDCAC]/55 px-4 py-2 text-xs text-[#584640] lg:px-10">
            <span>
              Viewing the <strong>{ROLE_LABELS[previewRole]}</strong> experience using your Super Admin session.
            </span>
            <button
              type="button"
              onClick={() => handleRoleSwitch('super_admin')}
              className="font-semibold text-[#314F6A] underline underline-offset-2 hover:text-[#23394D] cursor-pointer"
            >
              Exit preview
            </button>
          </div>
        )}

        {/* Active Page */}
        <main className="flex flex-1 flex-col min-w-0">
          <div className="flex-1">
            <Outlet />
          </div>

          {/* Hidayat Library Signature Editorial Watermark Footer */}
          <footer className="hl-footer-bg flex flex-col items-center justify-center gap-2 border-t border-[#D1C3B5]/70 px-4 pt-8 pb-22 text-center lg:py-8">
            <p className="select-none font-sans text-3xl font-extrabold tracking-tight text-[#7E655D]/20 sm:text-5xl">
              {brandTitle}
            </p>
            <p className="text-xs font-medium text-[#314F6A]/85">
              &copy; {new Date().getFullYear()} {brandTitle} &middot;{' '}
              {settings.tagline || APP_BRAND.subtitle}
            </p>
            <img
              src={ASSETS.logo}
              alt={brandTitle}
              referrerPolicy="no-referrer"
              className="mt-1 h-10 w-10 rounded-full border border-[#D1C3B5] object-cover opacity-85"
            />
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Navigation (Hidayat Library Rounded Pill-Icon Bar) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex h-[60px] items-center justify-around border-t border-[#D1C3B5] bg-white/95 px-2 shadow-[0_-4px_14px_rgba(209,195,181,0.45)] backdrop-blur-md lg:hidden"
        aria-label="Mobile navigation"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium whitespace-nowrap transition-colors',
                  isActive ? 'text-[#7E655D] font-semibold' : 'text-[#6E655F]',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex h-7 w-10 items-center justify-center rounded-full transition-colors',
                      isActive && 'border border-dashed border-[#D1C3B5] bg-[#EEE5DA]/75',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.shortLabel}</span>
                </>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium text-[#6E655F] cursor-pointer"
        >
          <span className="flex h-7 w-10 items-center justify-center rounded-full">
            <Menu className="h-4 w-4" />
          </span>
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-[#302A27]/45 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[288px] max-w-[85vw] flex-col border-l border-[#D1C3B5] bg-[#FBF8F5] shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-[#D1C3B5] bg-[#EEE5DA]/75 px-4">
              <span className="font-serif text-base font-bold text-[#7E655D]">
                {portalLabel}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full p-1.5 text-[#584640] hover:bg-white cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'border-2 border-dashed border-[#7E655D]/75 bg-white font-semibold text-[#584640]'
                          : 'text-[#584640] hover:bg-[#EEE5DA]',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[#7E655D]" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
            <div className="border-t border-[#D1C3B5] p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#EE6166] hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
