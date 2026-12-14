import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Users, Shield, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLES, dashboardPathForRole } from '../../lib/constants';
import AuthCard from '../../components/auth/AuthCard';
import SignInForm from '../../components/auth/SignInForm';

export default function UnifiedSignInPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedRole, setSelectedRole] = useState('all');

  const roleHints = {
    all: 'Enter your verified JanSetu credentials. You will be routed automatically to your authorized dashboard.',
    citizen: 'Access your citizen portal for grievance tracking, surveys, and neighborhood updates.',
    representative: 'Sign in to access your constituency oversight dashboard and official bulletins.',
    department_official: 'Sign in to your municipal department queue to manage and resolve civic works.',
    admin: 'Access system governance, department configurations, and role audit registries.',
  };

  return (
    <div className="py-12 px-4 sm:px-6 lg:px-8">
      <AuthCard
        title="Sign In to JanSetu"
        subtitle={roleHints[selectedRole]}
        role={selectedRole === 'all' ? null : selectedRole}
        footerLink="/citizen/sign-up"
        footerLinkText="Register here"
        footerPrompt="Are you a citizen without an account?"
      >
        {/* Role Portal Quick Tabs */}
        <div className="mb-6 grid grid-cols-4 gap-1.5 p-1 bg-slate-100/80 rounded-2xl border border-slate-200/80 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSelectedRole('all')}
            className={`py-2 px-2 rounded-xl transition-all text-center ${
              selectedRole === 'all'
                ? 'bg-white text-blue-600 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Roles
          </button>
          <button
            type="button"
            onClick={() => setSelectedRole(ROLES.CITIZEN)}
            className={`py-2 px-2 rounded-xl transition-all text-center ${
              selectedRole === ROLES.CITIZEN
                ? 'bg-white text-emerald-600 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Citizen
          </button>
          <button
            type="button"
            onClick={() => setSelectedRole(ROLES.REPRESENTATIVE)}
            className={`py-2 px-2 rounded-xl transition-all text-center ${
              selectedRole === ROLES.REPRESENTATIVE
                ? 'bg-white text-blue-600 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Representative
          </button>
          <button
            type="button"
            onClick={() => setSelectedRole(ROLES.DEPARTMENT)}
            className={`py-2 px-2 rounded-xl transition-all text-center ${
              selectedRole === ROLES.DEPARTMENT
                ? 'bg-white text-indigo-600 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Department
          </button>
        </div>

        <SignInForm
          submitLabel={
            selectedRole === 'all'
              ? 'Sign in to JanSetu'
              : selectedRole === ROLES.CITIZEN
              ? 'Sign in as Citizen'
              : selectedRole === ROLES.REPRESENTATIVE
              ? 'Sign in as Representative'
              : selectedRole === ROLES.DEPARTMENT
              ? 'Sign in as Official'
              : 'Sign in as Administrator'
          }
          emailPlaceholder={
            selectedRole === ROLES.REPRESENTATIVE
              ? 'mla.lucknow@jansetu.local'
              : selectedRole === ROLES.DEPARTMENT
              ? 'official.pwd@jansetu.local'
              : 'citizen@example.com'
          }
          onSubmit={async ({ email, password }) => {
            const { profile, error } = await signIn({
              email,
              password,
              // If a specific role tab was selected (other than 'all'), verify role matches
              expectedRole: selectedRole !== 'all' ? selectedRole : undefined,
            });

            if (error) return { error: error.message };

            // Determine redirect target (preserving deep link search params)
            const from = location.state?.from;
            const fromPath = from?.pathname ? `${from.pathname}${from.search || ''}` : null;
            const targetPath = fromPath || dashboardPathForRole(profile?.role);
            navigate(targetPath, { replace: true });
            return {};
          }}
        />

        {/* Dedicated portal quick links */}
        <div className="mt-8 pt-6 border-t border-slate-100 space-y-2">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center">
            Dedicated Sign-In Portals
          </p>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <Link
              to="/citizen/sign-in"
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 transition-colors font-medium text-center"
            >
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>Citizen</span>
            </Link>
            <Link
              to="/representative/sign-in"
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-800 border border-slate-200 transition-colors font-medium text-center"
            >
              <Shield className="w-3.5 h-3.5 text-blue-600" />
              <span>Representative</span>
            </Link>
            <Link
              to="/department/sign-in"
              className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 border border-slate-200 transition-colors font-medium text-center"
            >
              <Building2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>Department</span>
            </Link>
          </div>
        </div>
      </AuthCard>
    </div>
  );
}
