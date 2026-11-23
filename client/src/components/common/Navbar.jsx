import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ROLE_CONFIG } from '../../lib/constants';
import RoleBadge from './RoleBadge';
import TrackRequestModal from './TrackRequestModal';
import {
  Menu,
  X,
  User,
  Shield,
  Building2,
  LogOut,
  LayoutDashboard,
  Search,
  Globe,
  UserPlus,
} from 'lucide-react';

export default function Navbar() {
  const { user, profile, signOut } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    const confirmed = window.confirm('Sign out of JanSetu?');
    if (!confirmed) return;
    await signOut();
    navigate('/');
  };

  const getDashboardPath = () => {
    if (!profile?.role) return '/citizen/dashboard';
    return ROLE_CONFIG[profile.role]?.dashboardPath || '/citizen/dashboard';
  };

  return (
    <>
      <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo & Brand */}
            <div className="flex items-center gap-6">
              <Link to="/" className="flex items-center gap-2.5 group">
                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-extrabold text-lg shadow-sm shadow-blue-500/30 group-hover:bg-blue-700 transition-colors">
                  JS
                </div>
                <div className="flex flex-col">
                  <span className="text-xl font-black text-slate-900 tracking-tight leading-none">
                    {t.appName}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 mt-0.5 tracking-wide">
                    {t.appTagline}
                  </span>
                </div>
              </Link>

              {/* Desktop Navigation Links */}
              <div className="hidden lg:flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Link
                  to="/"
                  className={`px-3 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors ${
                    location.pathname === '/' ? 'text-blue-600 font-bold' : ''
                  }`}
                >
                  Home
                </Link>
                <a
                  href="/#services"
                  className="px-3 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  Services
                </a>
                <a
                  href="/#about"
                  className="px-3 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  About
                </a>
                <Link
                  to="/contact"
                  className={`px-3 py-1.5 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors ${
                    location.pathname === '/contact' ? 'text-blue-600 font-bold' : ''
                  }`}
                >
                  Help Desk
                </Link>
              </div>
            </div>

            {/* Right Actions / Unmistakable Portals & Language */}
            <div className="hidden md:flex items-center gap-2.5">
              {/* Language Switcher Pill */}
              <button
                onClick={toggleLanguage}
                type="button"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 transition-all cursor-pointer"
                title="Switch language (English / ಕನ್ನಡ)"
                aria-label="Switch language"
              >
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>{lang === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
              </button>

              {/* Track Request Button */}
              <button
                onClick={() => setTrackModalOpen(true)}
                type="button"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-blue-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <span>{t.trackRequest}</span>
              </button>

              {user ? (
                /* Authenticated User Menu */
                <div className="flex items-center gap-2 pl-1 border-l border-slate-200">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                      {(profile?.full_name || user.email)?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-xs font-semibold text-slate-900 truncate max-w-[110px]">
                        {profile?.full_name || user.email.split('@')[0]}
                      </span>
                    </div>
                    {profile?.role && (
                      <RoleBadge role={profile.role} showIcon={false} className="text-[9px] py-0 px-1" />
                    )}
                  </div>

                  <Link
                    to={getDashboardPath()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-2xs transition-colors cursor-pointer"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Dashboard
                  </Link>

                  <button
                    onClick={handleSignOut}
                    title="Sign out from JanSetu"
                    type="button"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                /* Unauthenticated: Three Dedicated Role Portals + Separate Registration */
                <div className="flex items-center gap-2">
                  {/* Citizen Sign In */}
                  <Link
                    to="/citizen/sign-in"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                  >
                    <User className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.citizenSignIn}</span>
                  </Link>

                  {/* Representative Sign In */}
                  <Link
                    to="/representative/sign-in"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors"
                  >
                    <Shield className="w-3.5 h-3.5 text-blue-600" />
                    <span>{t.representativeSignIn}</span>
                  </Link>

                  {/* Department Sign In */}
                  <Link
                    to="/department/sign-in"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                  >
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{t.departmentSignIn}</span>
                  </Link>

                  {/* Separate Register Button */}
                  <Link
                    to="/citizen/sign-up"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-2xs transition-all cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Register</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile menu & Language Toggle */}
            <div className="md:hidden flex items-center gap-2">
              <button
                onClick={toggleLanguage}
                type="button"
                className="px-2 py-1 text-xs font-semibold text-slate-700 border border-slate-200 rounded-md"
              >
                {lang === 'en' ? 'ಕನ್ನಡ' : 'EN'}
              </button>

              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                type="button"
                className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setTrackModalOpen(true);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200"
            >
              <Search className="w-4 h-4" />
              <span>{t.trackRequest}</span>
            </button>

            <div className="flex flex-col space-y-1 text-sm font-medium text-slate-700">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100"
              >
                Home
              </Link>
              <a
                href="/#services"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100"
              >
                Services
              </a>
              <a
                href="/#about"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100"
              >
                About
              </a>
              <Link
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-100"
              >
                Contact
              </Link>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              {user ? (
                <>
                  <div className="px-3 py-2 bg-slate-50 rounded-xl flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{profile?.full_name || user.email}</div>
                      {profile?.role && <RoleBadge role={profile.role} className="mt-1" />}
                    </div>
                  </div>
                  <Link
                    to={getDashboardPath()}
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600"
                  >
                    <LayoutDashboard className="w-4 h-4" /> Go to Dashboard
                  </Link>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleSignOut();
                    }}
                    type="button"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-600 bg-rose-50 border border-rose-200"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/citizen/sign-in"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-center py-2.5 px-2 text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-xl border border-emerald-200"
                    >
                      {t.citizenSignIn}
                    </Link>
                    <Link
                      to="/representative/sign-in"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-center py-2.5 px-2 text-xs font-semibold text-blue-800 bg-blue-50 rounded-xl border border-blue-200"
                    >
                      {t.representativeSignIn}
                    </Link>
                  </div>
                  <Link
                    to="/department/sign-in"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                  >
                    <Building2 className="w-4 h-4 text-indigo-600" />
                    <span>{t.departmentSignIn}</span>
                  </Link>
                  <Link
                    to="/citizen/sign-up"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800"
                  >
                    {t.registerCitizen}
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Quick Track Modal */}
      <TrackRequestModal isOpen={trackModalOpen} onClose={() => setTrackModalOpen(false)} />
    </>
  );
}
