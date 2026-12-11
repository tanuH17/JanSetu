import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  FileText,
  BarChart3,
  Search,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { DEPARTMENTS } from '../../lib/constants';
import StatusBadge from '../../components/common/StatusBadge';

export default function AdminDashboard() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [usersCount, setUsersCount] = useState({ citizens: 0, reps: 0, depts: 0 });
  const [surveys, setSurveys] = useState([]);
  const [selectedDept, setSelectedDept] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let mounted = true;

    async function loadAdminData() {
      if (!isSupabaseConfigured) {
        return;
      }

      try {
        const [complaintsRes, surveysRes, profilesRes] = await Promise.all([
          supabase
            .from('complaints')
            .select('*, departments(name, code)')
            .order('support_count', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(100),
          supabase
            .from('surveys')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(20),
          supabase
            .from('profiles')
            .select('id, role, full_name, district, constituency, designation, is_verified')
            .limit(200),
        ]);

        if (mounted) {
          const comps = complaintsRes.data || [];
          setComplaints(comps);
          setSurveys(surveysRes.data || []);

          const profs = profilesRes.data || [];
          setUsersCount({
            citizens: profs.filter((p) => p.role === 'citizen').length,
            reps: profs.filter((p) => p.role === 'representative').length,
            depts: profs.filter((p) => p.role === 'department_official').length,
          });
        }
      } catch (err) {
        console.warn('Admin metrics error:', err);
      }
    }

    loadAdminData();
    return () => {
      mounted = false;
    };
  }, []);

  const totalComplaints = complaints.length;
  const resolvedComplaints = complaints.filter((c) => c.status === 'resolved').length;
  const resolutionRate = totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0;
  const activePolls = surveys.filter((s) => s.is_active).length;

  const filteredComplaints = complaints.filter((c) => {
    const matchesDept = selectedDept === 'all' || c.departments?.code === selectedDept;
    const matchesSearch =
      !searchQuery ||
      c.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.tracking_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.constituency?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDept && matchesSearch;
  });

  return (
    <div className="space-y-8 pb-12">
      {/* 1. Header Banner */}
      <section className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>System Administration Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Platform Governance &amp; Central Oversight
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Welcome, <span className="text-white font-semibold">{profile?.full_name || 'Administrator'}</span>.
              Review cross-department performance, audit citizen submissions, and monitor community governance metrics.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10 text-center min-w-[130px]">
              <div className="text-2xl font-black text-emerald-400">{resolutionRate}%</div>
              <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider mt-0.5">
                Resolution Rate
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Platform KPI Overview */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Grievances</span>
            <FileText className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{totalComplaints}</div>
          <p className="text-xs text-slate-500 mt-1">{resolvedComplaints} marked resolved</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Citizens</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{usersCount.citizens}</div>
          <p className="text-xs text-slate-500 mt-1">Verified resident accounts</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Representatives</span>
            <ShieldCheck className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{usersCount.reps}</div>
          <p className="text-xs text-slate-500 mt-1">Elected MLAs &amp; MPs</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Polls</span>
            <BarChart3 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{activePolls}</div>
          <p className="text-xs text-slate-500 mt-1">Live participatory surveys</p>
        </div>
      </section>

      {/* 3. Department Performance Summary */}
      <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Department Operational Audit</h2>
            <p className="text-xs text-slate-500">Live breakdown of complaints across civic departments</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDept('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                selectedDept === 'all'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Departments
            </button>
            {DEPARTMENTS.map((dept) => (
              <button
                key={dept.code}
                type="button"
                onClick={() => setSelectedDept(dept.code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  selectedDept === dept.code
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {dept.code}
              </button>
            ))}
          </div>
        </div>

        {/* Search bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter complaints by ticket, title, or constituency…"
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-200"
          />
        </div>

        {/* Table of Complaints */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Tracking Reference</th>
                <th className="py-3 px-3">Issue Title</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Constituency</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Logged Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredComplaints.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No complaints found matching current filters.
                  </td>
                </tr>
              ) : (
                filteredComplaints.slice(0, 15).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-semibold text-slate-900">
                      {c.tracking_id || c.id.slice(0, 8)}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 max-w-xs truncate">
                      {c.title}
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {c.departments?.name || 'Unassigned'}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{c.constituency || 'General'}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          c.priority === 'urgent'
                            ? 'bg-rose-100 text-rose-800'
                            : c.priority === 'high'
                            ? 'bg-orange-100 text-orange-800'
                            : c.priority === 'medium'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {c.priority}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                      {new Date(c.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
