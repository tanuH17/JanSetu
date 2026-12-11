import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, ROLE_CONFIG } from '../../lib/constants';
import RoleBadge from '../common/RoleBadge';
import SupabaseSetupNotice from '../common/SupabaseSetupNotice';
import NotificationBell from '../notifications/NotificationBell';
import PullToRefresh from '../common/PullToRefresh';
import { triggerAppRefresh } from '../../lib/mobile';
import { resolvePrivateMediaUrl } from '../../lib/media';
import {
  LayoutDashboard,
  FileText,
  FolderGit2,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Home,
  CheckCircle2,
  Users,
  Briefcase,
} from 'lucide-react';

export default function DashboardLayout() {
  const { user, profile, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [avatarView, setAvatarView] = useState({ source: null, url: null });
  const mainScrollRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    if (!profile?.avatar_url) return () => { active = false; };
    resolvePrivateMediaUrl('avatars', profile.avatar_url)
      .then((url) => { if (active) setAvatarView({ source: profile.avatar_url, url }); })
      .catch(() => { if (active) setAvatarView({ source: profile.avatar_url, url: null }); });
    return () => { active = false; };
  }, [profile?.avatar_url]);
  const avatarUrl = avatarView.source === profile?.avatar_url ? avatarView.url : null;

  const userRole = profile?.role;
  const config = ROLE_CONFIG[userRole] || ROLE_CONFIG[ROLES.CITIZEN];

  const handleSignOut = async () => {
    const confirmed = window.confirm('Sign out of JanSetu?');
    if (!confirmed) return;
    await signOut();
    navigate('/');
  };

  // Role-specific navigation items
  const getNavLinks = () => {
    switch (userRole) {
      case ROLES.REPRESENTATIVE:
        return [
          { name: 'Constituency Overview', path: '/representative/dashboard', icon: LayoutDashboard },
          { name: 'Complaints Monitoring', path: '#complaints-section', icon: FileText, isSection: true },
          { name: 'Community Concerns', path: '#community-section', icon: Users, isSection: true },
          { name: 'Public Projects', path: '#projects-section', icon: FolderGit2, isSection: true },
          { name: 'Official Bulletins', path: '#announcements-section', icon: Bell, isSection: true },
          { name: 'Profile & Settings', path: '/representative/profile', icon: User },
        ];
      case ROLES.DEPARTMENT:
        return [
          { name: 'Department Workdesk', path: '/department/dashboard', icon: LayoutDashboard },
          { name: 'Assigned Complaints', path: '#assigned-section', icon: FileText, isSection: true },
          { name: 'Resolution History', path: '#history-section', icon: CheckCircle2, isSection: true },
          { name: 'Department Projects', path: '#projects-section', icon: FolderGit2, isSection: true },
          { name: 'Profile & Settings', path: '/department/profile', icon: User },
        ];
      case ROLES.CITIZEN:
      default:
        return [
          { name: 'My Dashboard', path: '/citizen/dashboard', icon: LayoutDashboard },
          { name: 'My Complaints', path: '#my-complaints', icon: FileText, isSection: true },
          { name: 'Community Concerns', path: '#community-grievances', icon: Users, isSection: true },
          { name: 'Surveys & Polls', path: '#surveys-section', icon: CheckCircle2, isSection: true },
          { name: 'Public Works', path: '#public-projects', icon: FolderGit2, isSection: true },
          { name: 'Official Bulletins', path: '#announcements', icon: Bell, isSection: true },
          { name: 'Profile & Settings', path: '/citizen/profile', icon: User },
        ];
    }
  };

  const navLinks = getNavLinks();
  const dashboardPath = config?.dashboardPath || '/citizen/dashboard';

  const handleSectionNav = (e, sectionHash) => {
    e.preventDefault();
    const targetId = sectionHash?.replace('#', '');
    if (location.pathname !== dashboardPath) {
      navigate(dashboardPath);
      if (targetId) {
        setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
        }, 250);
      }
      return;
    }
    if (targetId) {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="h-dvh flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      <SupabaseSetupNotice />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200">
          {/* Brand header */}
          <div className="h-16 flex items-center px-6 border-b border-slate-200 gap-3">
            <Link to="/" className="flex items-center gap-2 group">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-xs">
                JS
              </div>
              <span className="font-bold text-slate-900 tracking-tight">JanSetu</span>
            </Link>
            {config && (
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                {config.name.split(' ')[0]}
              </span>
            )}
          </div>

          {/* User profile capsule in sidebar */}
          <div className="p-4 mx-3 my-3 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-sm overflow-hidden flex-shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile.full_name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (profile?.full_name || user?.email)?.[0]?.toUpperCase() || 'U'
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {profile?.full_name || user?.email?.split('@')[0]}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between">
              <RoleBadge role={userRole} className="text-[10px]" />
              <span className="text-[10px] text-slate-400 truncate max-w-[100px]">
                {profile?.constituency || profile?.district || 'Lucknow'}
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;

              if (item.isSection) {
                return (
                  <a
                    key={item.name}
                    href={item.path}
                    className="flex items-center gap-3 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-colors"
                  >
                    <Icon className="w-4 h-4 text-slate-400" />
                    <span>{item.name}</span>
                  </a>
                );
              }

              return (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span>{item.name}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-blue-500" />}
                </Link>
              );
            })}
          </nav>

          {/* Bottom actions */}
          <div className="p-3 border-t border-slate-200 space-y-1">
            <Link
              to="/"
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-xl transition-colors"
            >
              <Home className="w-4 h-4 text-slate-400" />
              <span>JanSetu Public Portal</span>
            </Link>
            <button
              onClick={handleSignOut}
              type="button"
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {sidebarOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white">
              <div className="h-16 flex items-center justify-between px-6 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm">
                    JS
                  </div>
                  <span className="font-bold text-slate-900">JanSetu</span>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-sm overflow-hidden flex-shrink-0">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (profile?.full_name || user?.email)?.[0]?.toUpperCase() || 'U'
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {profile?.full_name || user?.email}
                  </p>
                  <RoleBadge role={userRole} className="mt-1" />
                </div>
              </div>

              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navLinks.map((item) => {
                  const Icon = item.icon;
                  if (item.isSection) {
                    return (
                      <a
                        key={item.name}
                        href={item.path}
                        onClick={() => setSidebarOpen(false)}
                        className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl"
                      >
                        <Icon className="w-4 h-4 text-slate-500" />
                        <span>{item.name}</span>
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      onClick={() => setSidebarOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl"
                    >
                      <Icon className="w-4 h-4 text-slate-500" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-slate-200 space-y-2">
                <button
                  onClick={() => {
                    setSidebarOpen(false);
                    handleSignOut();
                  }}
                  type="button"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl cursor-pointer"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Top header (Fixed) */}
          <header className="h-14 sm:h-16 shrink-0 bg-white border-b border-slate-200 px-3 sm:px-8 flex items-center justify-between z-30">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                type="button"
                className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
                aria-label="Open sidebar"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
                  {config?.name || 'Account'} portal
                </h2>
                <p className="text-[11px] text-slate-500 hidden sm:block truncate">
                  Verified Jurisdiction: {profile?.constituency || profile?.district || 'Lucknow, Uttar Pradesh'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Database-backed Notification Bell */}
              <NotificationBell />

              <div className="hidden xs:block sm:block">
                <RoleBadge role={userRole} />
              </div>

              {/* Profile Avatar Quick Link in Top Header */}
              <Link
                to={config?.profilePath || '/department/profile'}
                className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs overflow-hidden flex-shrink-0 hover:ring-2 hover:ring-blue-500 transition-all border border-slate-200"
                title="View Profile & Settings"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile?.full_name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (profile?.full_name || user?.email)?.[0]?.toUpperCase() || 'U'
                )}
              </Link>

              <button
                onClick={handleSignOut}
                type="button"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          {/* Dynamic Content (Independently Scrollable) */}
          <main ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-3 sm:p-8 pb-6 md:pb-8 max-w-7xl w-full mx-auto">
            <PullToRefresh
              scrollContainerRef={mainScrollRef}
              onRefresh={() => triggerAppRefresh('pull')}
            >
              <Outlet />
            </PullToRefresh>
          </main>

          {/* Mobile Bottom Navigation Bar (Fixed 5-tab) */}
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden shrink-0 z-40 bg-white border-t border-slate-200 shadow-lg"
          >
            <div className="grid grid-cols-5 h-16">
              <Link
                to={dashboardPath}
                className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  location.pathname === dashboardPath
                    ? 'text-blue-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Home className="w-5 h-5" />
                <span>Home</span>
              </Link>
              <button
                type="button"
                onClick={(e) => handleSectionNav(e, navLinks.find((l) => l.isSection)?.path || '#my-complaints')}
                className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <FileText className="w-5 h-5" />
                <span>Complaints</span>
              </button>
              <button
                type="button"
                onClick={(e) => handleSectionNav(e, '#public-projects')}
                className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <Briefcase className="w-5 h-5" />
                <span>Services</span>
              </button>
              <button
                type="button"
                onClick={(e) => handleSectionNav(e, '#announcements')}
                className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                <span>Alerts</span>
              </button>
              <Link
                to={config?.profilePath || '/citizen/profile'}
                className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  location.pathname === (config?.profilePath || '/citizen/profile')
                    ? 'text-blue-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <User className="w-5 h-5" />
                <span>Profile</span>
              </Link>
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
