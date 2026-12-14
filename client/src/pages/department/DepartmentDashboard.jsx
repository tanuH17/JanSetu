import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { ROLES, COMPLAINT_STATUSES, DEFAULT_PRIORITY_THRESHOLDS, calculateDynamicPriority, getResolutionMetrics } from '../../lib/constants';
import { resolvePublicProjectMediaUrl } from '../../lib/media';
import RoleBadge from '../../components/common/RoleBadge';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import Alert from '../../components/common/Alert';
import UpdateComplaintModal from '../../components/complaints/UpdateComplaintModal';
import ComplaintDetailsModal from '../../components/complaints/ComplaintDetailsModal';
import ProjectDetailsModal from '../../components/projects/ProjectDetailsModal';
import AssignWorkerModal from '../../components/department/AssignWorkerModal';
import UpdateProgressModal from '../../components/department/UpdateProgressModal';
import ConstituencyHeatmap from '../../components/analytics/ConstituencyHeatmap';
import {
  Building2,
  FileText,
  Clock,
  CheckCircle2,
  FolderGit2,
  MapPin,
  Layers,
  Search,
  User,
  ShieldAlert,
  Users,
  Briefcase,
  Activity,
  Check,
} from 'lucide-react';

// Fallback department team if DB is freshly seeded or offline
function getDefaultTeam() {
  return [
    {
      id: 'member-1',
      full_name: 'Er. R. K. Srivastava',
      designation: 'Assistant Executive Engineer',
      role_type: 'manager',
      phone_number: '+91 94150 12345',
      active_tasks: 3,
    },
    {
      id: 'member-2',
      full_name: 'Sunil Verma',
      designation: 'Senior Junior Engineer (Field Works)',
      role_type: 'field_engineer',
      phone_number: '+91 98390 67890',
      active_tasks: 5,
    },
    {
      id: 'member-3',
      full_name: 'Pooja Singh',
      designation: 'Ward Inspection Supervisor',
      role_type: 'supervisor',
      phone_number: '+91 99180 54321',
      active_tasks: 2,
    },
    {
      id: 'member-4',
      full_name: 'Amitabh Tiwari',
      designation: 'Field Maintenance Technician',
      role_type: 'worker',
      phone_number: '+91 91250 98765',
      active_tasks: 4,
    },
  ];
}

export default function DepartmentDashboard() {
  const { user, profile } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [dataError, setDataError] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [workerTaskFilter, setWorkerTaskFilter] = useState('all'); // 'all' | 'pending' | 'in_progress' | 'completed' | 'overdue'
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'worker' | 'team' | 'history'
  const [searchParams, setSearchParams] = useSearchParams();

  // Modals
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [progressModalOpen, setProgressModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [detailsComplaint, setDetailsComplaint] = useState(null);
  const [deepLinkedComplaint, setDeepLinkedComplaint] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [priorityThresholds, setPriorityThresholds] = useState(DEFAULT_PRIORITY_THRESHOLDS);

  const officialName = profile?.full_name || 'Department Official';
  const designation = profile?.designation || 'Nodal Executive Officer';
  const departmentName = profile?.departments?.name || 'Department Division';
  const departmentCode = profile?.departments?.code || 'DEPT';
  const district = profile?.district || 'Lucknow';

  useEffect(() => {
    let mounted = true;

    async function fetchDepartmentData() {
      if (!isSupabaseConfigured || !user) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        if (!profile?.department_id) {
          if (mounted) {
            setComplaints([]);
            setProjects([]);
            setLoading(false);
          }
          return;
        }

        // 0. Fetch configurable priority thresholds
        const { data: cfgData } = await supabase
          .from('priority_config')
          .select('low_min, medium_min, high_min, urgent_min')
          .eq('id', 'default')
          .maybeSingle();
        if (mounted && cfgData) setPriorityThresholds(cfgData);

        // 1. Query complaints assigned to this department ordered by support count descending
        const { data: complaintsData, error: complaintsError } = await supabase
          .from('complaints')
          .select('*, departments(name, code)')
          .eq('department_id', profile.department_id)
          .order('support_count', { ascending: false })
          .order('created_at', { ascending: false });
        if (complaintsError) throw complaintsError;

        // 2. Query assignment history
        const { data: assignData, error: assignError } = await supabase
          .from('complaint_assignments')
          .select('*')
          .eq('department_id', profile.department_id)
          .order('created_at', { ascending: false });
        if (assignError) console.warn('Assignments fetch warning:', assignError.message);

        // 3. Query department team profiles
        const { data: teamData, error: teamError } = await supabase
          .from('profiles')
          .select('id, full_name, designation, role, phone_number, avatar_url')
          .eq('department_id', profile.department_id);
        if (teamError) console.warn('Team fetch warning:', teamError.message);

        // 4. Query projects assigned to this department
        const { data: projectsData, error: projectsError } = await supabase
          .from('public_projects')
          .select('*, departments(name, code)')
          .eq('department_id', profile.department_id)
          .order('created_at', { ascending: false });
        if (projectsError) throw projectsError;

        if (mounted) {
          if (complaintsData) setComplaints(complaintsData);
          if (assignData) setAssignments(assignData);
          if (teamData && teamData.length > 0) {
            setTeamMembers(teamData);
          } else {
            setTeamMembers(getDefaultTeam());
          }
          if (projectsData) setProjects(projectsData);
        }
      } catch {
        if (mounted) setDataError('Department operational records could not be loaded. Refresh to retry.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchDepartmentData();
    return () => {
      mounted = false;
    };
  }, [user, profile?.department_id, departmentCode]);

  // Handle complaint update callback
  const handleComplaintUpdated = (updatedComplaint) => {
    setComplaints((prev) =>
      prev.map((c) => (c.id === updatedComplaint.id ? updatedComplaint : c))
    );
  };

  // Handle assignment callback
  const handleComplaintAssigned = (assignedData) => {
    setComplaints((prev) =>
      prev.map((c) => (c.id === assignedData.id ? { ...c, ...assignedData } : c))
    );
    // Refresh assignments list
    setAssignments((prev) => [
      {
        id: crypto.randomUUID(),
        complaint_id: assignedData.id,
        assignee_name: assignedData.assigned_official_name,
        status: 'assigned',
        progress_percentage: 10,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  // Build map of latest assignment per complaint
  const latestAssignmentsByComplaint = {};
  assignments.forEach((a) => {
    if (!latestAssignmentsByComplaint[a.complaint_id]) {
      latestAssignmentsByComplaint[a.complaint_id] = a;
    }
  });

  // Compute dynamic support-based priority and sort by support_count descending
  const complaintsWithPriority = [...complaints]
    .map((c) => ({
      ...c,
      priority: calculateDynamicPriority(c, c.support_count || 0, priorityThresholds),
    }))
    .sort((a, b) => {
      const supA = a.support_count || 0;
      const supB = b.support_count || 0;
      if (supB !== supA) return supB - supA;
      return new Date(b.created_at) - new Date(a.created_at);
    });

  // Deep-link handling: open complaint details automatically when ?complaintId= is present
  const deepLinkedId = searchParams.get('complaintId');
  const localDeepLinkedMatch = deepLinkedId ? complaints.find((c) => c.id === deepLinkedId) : null;
  useEffect(() => {
    if (!deepLinkedId || localDeepLinkedMatch || !isSupabaseConfigured || !user) return;
    let active = true;
    supabase
      .from('complaints')
      .select('*, departments(name, code)')
      .eq('id', deepLinkedId)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data) setDeepLinkedComplaint(data);
      });
    return () => { active = false; };
  }, [deepLinkedId, localDeepLinkedMatch, user]);

  const activeDetailsComplaint =
    detailsComplaint ||
    (deepLinkedId ? localDeepLinkedMatch || (deepLinkedComplaint?.id === deepLinkedId ? deepLinkedComplaint : null) : null);

  // Filtered complaints
  const filteredComplaints = complaintsWithPriority.filter((c) => {
    const matchStatus = !filterStatus
      ? true
      : filterStatus === 'pending_triage'
      ? ['submitted', 'under_review'].includes(c.status)
      : filterStatus === 'in_progress_group'
      ? ['assigned', 'in_progress'].includes(c.status)
      : c.status === filterStatus;
    const matchPriority = !filterPriority || c.priority === filterPriority;
    const matchSearch =
      !searchQuery ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.tracking_id && c.tracking_id.toLowerCase().includes(searchQuery.toLowerCase())) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.constituency && c.constituency.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchStatus && matchPriority && matchSearch;
  });

  // Workload metrics
  const totalAssigned = complaintsWithPriority.length;
  const pendingTriage = complaintsWithPriority.filter((c) => ['submitted', 'under_review'].includes(c.status)).length;
  const activeAssigned = complaintsWithPriority.filter((c) => ['assigned', 'in_progress'].includes(c.status)).length;
  const resolvedWork = complaintsWithPriority.filter((c) => c.status === 'resolved').length;
  const urgentCount = complaintsWithPriority.filter((c) => c.priority === 'urgent' && !['resolved', 'rejected'].includes(c.status)).length;

  const handleDeptCardFilter = ({ status = '', priority = '' }) => {
    setActiveTab('queue');
    setFilterStatus(status);
    setFilterPriority(priority);
    setTimeout(() => {
      const el = document.getElementById('assigned-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  // Field Worker Tasks (tasks assigned to current user or department field assignments)
  const todayIso = new Date().toISOString().slice(0, 10);
  const myWorkerTasks = complaintsWithPriority.filter((c) => {
    const latest = latestAssignmentsByComplaint[c.id];
    const assignedToMe = c.assigned_official_id === user?.id || latest?.assigned_to === user?.id;
    // Show tasks assigned to logged-in user, or all assigned department tasks if none are specifically linked by UUID
    const hasPersonalTasks = complaintsWithPriority.some(
      (item) => item.assigned_official_id === user?.id || latestAssignmentsByComplaint[item.id]?.assigned_to === user?.id
    );
    return hasPersonalTasks ? assignedToMe : Boolean(latest || c.assigned_official_id || c.status === 'assigned' || c.status === 'in_progress');
  });

  const workerAssignedCount = myWorkerTasks.length;
  const workerPendingCount = myWorkerTasks.filter((c) => c.status === 'assigned').length;
  const workerInProgressCount = myWorkerTasks.filter((c) => c.status === 'in_progress').length;
  const workerCompletedCount = myWorkerTasks.filter((c) => {
    const latest = latestAssignmentsByComplaint[c.id];
    return c.status === 'resolved' || latest?.status === 'work_completed' || latest?.status === 'verified';
  }).length;
  const workerOverdueCount = myWorkerTasks.filter((c) => {
    const latest = latestAssignmentsByComplaint[c.id];
    return c.status !== 'resolved' && latest?.target_date && latest.target_date < todayIso;
  }).length;

  const filteredWorkerTasks = myWorkerTasks.filter((c) => {
    const latest = latestAssignmentsByComplaint[c.id];
    if (workerTaskFilter === 'pending') return c.status === 'assigned';
    if (workerTaskFilter === 'in_progress') return c.status === 'in_progress';
    if (workerTaskFilter === 'completed') {
      return c.status === 'resolved' || latest?.status === 'work_completed' || latest?.status === 'verified';
    }
    if (workerTaskFilter === 'overdue') {
      return c.status !== 'resolved' && latest?.target_date && latest.target_date < todayIso;
    }
    return true;
  });

  return (
    <div className="space-y-8 pb-12">
      {dataError && <Alert type="error" message={dataError} />}

      {/* 1. Department Identity Header */}
      <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-blue-950 rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 border-2 border-white/20 overflow-hidden flex items-center justify-center text-white flex-shrink-0 shadow-sm backdrop-blur-xs">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={officialName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-8 h-8 sm:w-10 sm:h-10 text-indigo-200" />
              )}
            </div>

            <div className="max-w-2xl space-y-1.5">
              <div className="flex items-center gap-2">
                <RoleBadge role={ROLES.DEPARTMENT} className="bg-white/10 text-white border-white/20" />
                <span className="text-xs text-indigo-200 font-semibold">Operational Workdesk &amp; Personnel Manager</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {officialName}
              </h1>

              <p className="text-xs sm:text-sm text-indigo-200 font-semibold">{designation}</p>

              <p className="text-xs text-slate-300 leading-relaxed pt-1">
                Active operations desk for <strong>{departmentName}</strong>. Forward and assign public issues to field workers, monitor repair progress, verify completed tasks, and attach resolution proof.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-indigo-200">
                <div className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-xs">
                  <Building2 className="w-3.5 h-3.5 text-indigo-300" />
                  <span>Division: {departmentCode}</span>
                </div>
                <div className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-xs">
                  <MapPin className="w-3.5 h-3.5 text-blue-300" />
                  <span>Territory: {district} Municipal Division</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <Link
              to="/department/profile"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
            >
              <User className="w-4 h-4" />
              <span>Official Profile &amp; Settings</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Clickable Operational Workload Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          { id: 'all', label: 'Total Routed', count: totalAssigned, sub: 'Department tickets', status: '', priority: '', icon: Layers, color: 'indigo', active: activeTab === 'queue' && !filterStatus && !filterPriority },
          { id: 'triage', label: 'Pending Triage', count: pendingTriage, sub: 'Ready for assignment', status: 'pending_triage', priority: '', icon: Clock, color: 'amber', active: activeTab === 'queue' && filterStatus === 'pending_triage' },
          { id: 'progress', label: 'In Progress', count: activeAssigned, sub: 'Assigned to field team', status: 'in_progress_group', priority: '', icon: Briefcase, color: 'sky', active: activeTab === 'queue' && filterStatus === 'in_progress_group' },
          { id: 'resolved', label: 'Completed & Resolved', count: resolvedWork, sub: 'Green on Issue Map', status: 'resolved', priority: '', icon: CheckCircle2, color: 'emerald', active: activeTab === 'queue' && filterStatus === 'resolved' },
          { id: 'urgent', label: 'Urgent Perils', count: urgentCount, sub: 'Immediate priority', status: '', priority: 'urgent', icon: ShieldAlert, color: 'rose', active: activeTab === 'queue' && filterPriority === 'urgent' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleDeptCardFilter({ status: card.status, priority: card.priority })}
              className={`bg-white p-5 rounded-2xl border text-left transition-all cursor-pointer hover:shadow-md ${
                card.id === 'urgent' ? 'col-span-2 sm:col-span-1' : ''
              } ${
                card.active
                  ? 'border-indigo-600 ring-2 ring-indigo-100 shadow-sm'
                  : 'border-slate-200/80 shadow-xs hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{card.label}</p>
                <Icon className={`w-4 h-4 text-${card.color}-600`} />
              </div>
              <p className={`text-2xl font-bold mt-2 ${card.id === 'resolved' ? 'text-emerald-600' : card.id === 'urgent' ? 'text-rose-600' : 'text-slate-900'}`}>
                {card.count}
              </p>
              <span className={`text-[10px] font-medium text-${card.color}-600`}>
                {card.active ? 'Filtered • Click to reset' : card.sub}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Section Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-2xl text-xs font-semibold self-start max-w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'queue'
              ? 'bg-white text-indigo-700 shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Complaints &amp; Task Queue ({filteredComplaints.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('worker')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'worker'
              ? 'bg-white text-indigo-700 shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Field Worker Tasks ({workerAssignedCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('team')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'team'
              ? 'bg-white text-indigo-700 shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Department Team &amp; Workers ({teamMembers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'bg-white text-indigo-700 shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Assignment Logs ({assignments.length})</span>
        </button>
      </div>

      {/* 4. Tab 1: Complaint & Assignment Task Queue */}
      {activeTab === 'queue' && (
        <section id="assigned-section" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Department Operational Grievance Queue</h2>
              <p className="text-xs text-slate-500">
                Forward complaints to workers, log execution milestones, and verify completed resolutions.
              </p>
            </div>

            {/* Filters & Search */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ticket, title, locality…"
                  className="text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="">All Statuses</option>
                {Object.entries(COMPLAINT_STATUSES).map(([key, cfg]) => (
                  <option key={key} value={key.toLowerCase()}>{cfg.label}</option>
                ))}
              </select>

              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="">All Priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              {(filterStatus || filterPriority || searchQuery) && (
                <button
                  onClick={() => { setFilterStatus(''); setFilterPriority(''); setSearchQuery(''); }}
                  className="text-xs text-rose-600 hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 py-6 text-center">Loading assigned department complaints…</p>
          ) : complaints.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Complaint Queue is Clear"
              description="There are currently no civic issues assigned to your department. When citizens lodge complaints categorized under your division or representatives forward them, they will populate here."
            />
          ) : filteredComplaints.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No complaints match your selected filters.{' '}
              <button
                onClick={() => { setFilterStatus(''); setFilterPriority(''); setSearchQuery(''); }}
                className="text-indigo-600 hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="p-3">Tracking ID</th>
                    <th className="p-3">Grievance Title</th>
                    <th className="p-3">Ward / Locality</th>
                    <th className="p-3">Assigned Worker &amp; Progress</th>
                    <th className="p-3">Priority</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredComplaints.map((item) => {
                    const latestAssign = latestAssignmentsByComplaint[item.id];
                    const isResolved = item.status === 'resolved';

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3">
                          <span className="font-mono text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                            {item.tracking_id || item.id.slice(0, 8)}
                          </span>
                        </td>

                        <td className="p-3 font-semibold text-slate-900 max-w-[200px]">
                          <button
                            onClick={() => setDetailsComplaint(item)}
                            className="text-left hover:text-indigo-600 line-clamp-1 cursor-pointer font-semibold"
                            title="Click to view details"
                          >
                            {item.title}
                          </button>
                          <span className="text-[11px] text-slate-400 block font-normal">
                            {item.category} · {item.support_count || 0} supports · {getResolutionMetrics(item).resolutionLabel}
                          </span>
                        </td>

                        <td className="p-3 text-slate-500 truncate max-w-[130px]">
                          {item.landmark || item.constituency}
                        </td>

                        {/* Assigned Employee & Progress Bar */}
                        <td className="p-3 min-w-[170px]">
                          {latestAssign ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-800 truncate max-w-[110px]">
                                  {latestAssign.assignee_name}
                                </span>
                                <span className="text-[10px] text-indigo-600 font-semibold">
                                  {latestAssign.progress_percentage}%
                                </span>
                              </div>
                              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    isResolved || latestAssign.progress_percentage === 100
                                      ? 'bg-emerald-500'
                                      : 'bg-indigo-600'
                                  }`}
                                  style={{ width: `${isResolved ? 100 : latestAssign.progress_percentage}%` }}
                                />
                              </div>
                            </div>
                          ) : item.assigned_official_id ? (
                            <span className="text-[11px] text-slate-600 font-medium">Assigned to Official</span>
                          ) : (
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              Unassigned (Pending)
                            </span>
                          )}
                        </td>

                        {/* Priority Badge */}
                        <td className="p-3">
                          {isResolved ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-max">
                              <Check className="w-3 h-3 text-emerald-600" />
                              Resolved
                            </span>
                          ) : (
                            <span
                              className={`uppercase font-bold text-[10px] px-2 py-0.5 rounded-full border ${
                                item.priority === 'urgent'
                                  ? 'bg-rose-100 text-rose-800 border-rose-200'
                                  : item.priority === 'high'
                                  ? 'bg-orange-100 text-orange-800 border-orange-200'
                                  : item.priority === 'medium'
                                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {item.priority}
                            </span>
                          )}
                        </td>

                        {/* Status Badge */}
                        <td className="p-3">
                          <StatusBadge status={item.status} />
                        </td>

                        {/* Workflow Actions */}
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {/* Assign / Reassign Button */}
                            {!isResolved && (
                              <button
                                onClick={() => {
                                  setSelectedComplaint(item);
                                  setAssignModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                                title="Forward or assign to worker/manager"
                              >
                                {latestAssign ? 'Reassign' : 'Assign'}
                              </button>
                            )}

                            {/* Progress Update Button */}
                            {!isResolved && latestAssign && (
                              <button
                                onClick={() => {
                                  setSelectedComplaint({
                                    ...item,
                                    progress: latestAssign.progress_percentage,
                                    assigned_official_name: latestAssign.assignee_name,
                                  });
                                  setProgressModalOpen(true);
                                }}
                                className="px-2 py-1 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
                                title="Update worker execution progress"
                              >
                                Progress
                              </button>
                            )}

                            {/* Verify & Resolve Button */}
                            <button
                              onClick={() => {
                                setSelectedComplaint(item);
                                setUpdateModalOpen(true);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                isResolved
                                  ? 'text-slate-600 bg-slate-100 hover:bg-slate-200'
                                  : 'text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs'
                              }`}
                              title="Update resolution status or mark resolved"
                            >
                              {isResolved ? 'Edit Resolution' : 'Verify & Resolve'}
                            </button>

                            <button
                              onClick={() => setDetailsComplaint(item)}
                              className="text-xs text-slate-400 hover:text-slate-700 underline cursor-pointer px-1"
                            >
                              Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 5. Tab 2: Department Personnel & Available Team */}
      {activeTab === 'team' && (
        <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Department Team &amp; Field Workforce
              </h2>
              <p className="text-xs text-slate-500">
                Engineers, supervisors, and field workers operating under {departmentName}.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {teamMembers.map((member) => (
              <div
                key={member.id}
                className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-sm">
                    {member.full_name?.[0]?.toUpperCase() || 'E'}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {member.full_name}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {member.designation || 'Field Engineer'}
                  </p>
                  {member.phone_number && (
                    <p className="text-[11px] text-slate-400 font-mono">
                      {member.phone_number}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Available for Dispatch
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Tab 3: Assignment History & Activity Logs */}
      {activeTab === 'history' && (
        <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">Task Assignment &amp; Dispatch History</h2>
            <p className="text-xs text-slate-500">
              Audit log of employee task assignments, targets, and progress updates.
            </p>
          </div>

          {assignments.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No worker assignments recorded yet. Use the "Assign" button on any complaint in the queue to dispatch a task.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="p-3">Assigned Employee</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Progress</th>
                    <th className="p-3">Target Date</th>
                    <th className="p-3">Instructions / Notes</th>
                    <th className="p-3">Dispatched On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3 font-bold text-slate-900">{log.assignee_name}</td>
                      <td className="p-3 capitalize">{log.assignee_role?.replace('_', ' ') || 'Engineer'}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {log.status}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-indigo-600">{log.progress_percentage}%</td>
                      <td className="p-3">{log.target_date || 'Standard'}</td>
                      <td className="p-3 max-w-xs truncate text-slate-500">{log.instructions || log.work_notes || '—'}</td>
                      <td className="p-3 text-slate-400 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Field Worker Tasks Tab */}
      {activeTab === 'worker' && (
        <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Field Worker Task Dashboard</h2>
              <p className="text-xs text-slate-500">
                Click any task status card below to filter assigned field work and update progress.
              </p>
            </div>
            {workerTaskFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setWorkerTaskFilter('all')}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 cursor-pointer self-start"
              >
                Show All ({workerAssignedCount})
              </button>
            )}
          </div>

          {/* 5 Clickable Field Worker Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { key: 'all', label: 'Assigned Tasks', count: workerAssignedCount, color: 'indigo' },
              { key: 'pending', label: 'Pending Tasks', count: workerPendingCount, color: 'amber' },
              { key: 'in_progress', label: 'In Progress', count: workerInProgressCount, color: 'sky' },
              { key: 'completed', label: 'Completed Tasks', count: workerCompletedCount, color: 'emerald' },
              { key: 'overdue', label: 'Overdue Tasks', count: workerOverdueCount, color: 'rose' },
            ].map((card) => {
              const isActive = workerTaskFilter === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setWorkerTaskFilter(card.key)}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    isActive
                      ? 'border-indigo-600 ring-2 ring-indigo-100 bg-indigo-50/40'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{card.label}</div>
                  <div className={`text-2xl font-bold mt-1 text-${card.color}-600`}>{card.count}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{isActive ? 'Active filter' : 'Click to filter'}</div>
                </button>
              );
            })}
          </div>

          {filteredWorkerTasks.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No tasks match the selected worker filter.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredWorkerTasks.map((task) => {
                const latestAssign = latestAssignmentsByComplaint[task.id];
                const resMetrics = getResolutionMetrics(task);
                return (
                  <div key={task.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                          {task.tracking_id || task.id.slice(0, 8)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailsComplaint(task)}
                          className="text-sm font-bold text-slate-900 hover:text-indigo-600 cursor-pointer text-left"
                        >
                          {task.title}
                        </button>
                        <StatusBadge status={task.status} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {task.formatted_address || task.landmark || task.constituency} · Duration: <strong>{resMetrics.resolutionLabel}</strong>
                        {latestAssign?.target_date ? ` · Target: ${latestAssign.target_date}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {task.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => { setSelectedComplaint(task); setProgressModalOpen(true); }}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
                        >
                          Update Progress
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDetailsComplaint(task)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 7. Department Territorial Issue Map (With Green Resolved Pins) */}
      <section id="department-heatmap-section">
        <ConstituencyHeatmap
          complaints={complaintsWithPriority}
          constituency={district}
          onSelectComplaint={(c) => setDetailsComplaint(c)}
        />
      </section>

      {/* 8. Department Public Projects Section */}
      <section id="projects-section" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Capital Works &amp; Public Projects</h2>
            <p className="text-xs text-slate-500">Public projects assigned to {departmentCode}.</p>
          </div>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderGit2}
            title="No Capital Projects Synchronized"
            description="Capital development works assigned to your department will be synchronized here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((proj) => {
              const firstPhoto =
                (Array.isArray(proj.media_paths) && proj.media_paths.find((p) => !/\.(mp4|webm)(\?|$)/i.test(p))) ||
                proj.project_image_url;
              const photoUrl = resolvePublicProjectMediaUrl(firstPhoto);

              return (
                <div
                  key={proj.id}
                  onClick={() => setSelectedProject(proj)}
                  className="rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-indigo-300 transition-all overflow-hidden cursor-pointer flex flex-col justify-between"
                >
                  {photoUrl && (
                    <img src={photoUrl} alt={proj.title} className="w-full h-36 object-cover" />
                  )}
                  <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900 leading-snug">{proj.title}</h4>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase flex-shrink-0">
                          {proj.sanction_status || proj.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{proj.description}</p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500">
                      <span>Constituency: {proj.constituency}</span>
                      {proj.budget_inr && (
                        <span className="font-semibold text-slate-800">
                          ₹{(Number(proj.budget_inr) / 100000).toFixed(1)} Lakhs
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modals */}
      <UpdateComplaintModal
        isOpen={updateModalOpen}
        onClose={() => { setUpdateModalOpen(false); setSelectedComplaint(null); }}
        complaint={selectedComplaint}
        onUpdated={handleComplaintUpdated}
      />

      <AssignWorkerModal
        isOpen={assignModalOpen}
        onClose={() => { setAssignModalOpen(false); setSelectedComplaint(null); }}
        complaint={selectedComplaint}
        onAssigned={handleComplaintAssigned}
      />

      <UpdateProgressModal
        isOpen={progressModalOpen}
        onClose={() => { setProgressModalOpen(false); setSelectedComplaint(null); }}
        complaint={selectedComplaint}
        onProgressUpdated={(updated) => {
          handleComplaintAssigned(updated);
        }}
      />

      <ComplaintDetailsModal
        isOpen={Boolean(activeDetailsComplaint)}
        onClose={() => {
          setDetailsComplaint(null);
          setDeepLinkedComplaint(null);
          if (searchParams.has('complaintId')) {
            searchParams.delete('complaintId');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        complaint={activeDetailsComplaint}
      />

      <ProjectDetailsModal
        isOpen={Boolean(selectedProject)}
        onClose={() => setSelectedProject(null)}
        project={selectedProject}
      />
    </div>
  );
}
