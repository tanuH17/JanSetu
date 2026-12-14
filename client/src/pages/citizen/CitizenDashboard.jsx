import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { ROLES, DEFAULT_PRIORITY_THRESHOLDS, calculateDynamicPriority, getResolutionMetrics } from '../../lib/constants';
import { resolvePublicProjectMediaUrl } from '../../lib/media';
import RoleBadge from '../../components/common/RoleBadge';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';
import Alert from '../../components/common/Alert';
import LodgeComplaintModal from '../../components/complaints/LodgeComplaintModal';
import ComplaintDetailsModal from '../../components/complaints/ComplaintDetailsModal';
import ComplaintFeedbackModal from '../../components/complaints/ComplaintFeedbackModal';
import ProjectDetailsModal from '../../components/projects/ProjectDetailsModal';
import SurveyPollWidget from '../../components/surveys/SurveyPollWidget';
import SchemesModal from '../../components/common/SchemesModal';
import EmergencyAssistanceModal from '../../components/emergency/EmergencyAssistanceModal';
import ConstituencyHeatmap from '../../components/analytics/ConstituencyHeatmap';
import {
  FileText,
  PlusCircle,
  FolderGit2,
  Bell,
  MapPin,
  Clock,
  User,
  ShieldCheck,
  Building2,
  ThumbsUp,
  BookOpen,
  Users,
  ShieldAlert,
  Check,
  Star,
  XCircle,
} from 'lucide-react';

export default function CitizenDashboard() {
  const { user, profile } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [communityComplaints, setCommunityComplaints] = useState([]);
  const [upvotes, setUpvotes] = useState({}); // { complaint_id: { count: number, userVoted: boolean } }
  const [priorityThresholds, setPriorityThresholds] = useState(DEFAULT_PRIORITY_THRESHOLDS);
  const [projects, setProjects] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState(null);

  const [lodgeModalOpen, setLodgeModalOpen] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [deepLinkedComplaint, setDeepLinkedComplaint] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [schemesModalOpen, setSchemesModalOpen] = useState(false);
  const [feedbackByComplaint, setFeedbackByComplaint] = useState({});
  const [feedbackComplaint, setFeedbackComplaint] = useState(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();

  const handleComplaintSubmitted = (newComplaint) => {
    setComplaints((prev) => [newComplaint, ...prev]);
  };

  const citizenName = profile?.full_name || user?.email?.split('@')[0] || 'Citizen';
  const constituency = profile?.constituency || '';
  const district = profile?.district || '';

  // Load database data
  useEffect(() => {
    let mounted = true;

    async function loadDashboardData() {
      if (!isSupabaseConfigured || !user) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        // 0. Fetch configurable priority thresholds
        const { data: cfgData } = await supabase
          .from('priority_config')
          .select('low_min, medium_min, high_min, urgent_min')
          .eq('id', 'default')
          .maybeSingle();
        if (mounted && cfgData) {
          setPriorityThresholds(cfgData);
        }

        // 1. Fetch citizen's own complaints
        const { data: complaintsData, error: complaintsError } = await supabase
          .from('complaints')
          .select('*, departments(name, code)')
          .eq('citizen_id', user.id)
          .order('support_count', { ascending: false })
          .order('created_at', { ascending: false });
        if (complaintsError) throw complaintsError;

        // 2. Fetch community complaints in their constituency/district (ordered by support count)
        const { data: commData, error: communityError } = await supabase
          .from('public_complaint_feed')
          .select('*')
          .order('support_count', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(20);
        if (communityError) throw communityError;

        // 3. Fetch upvote counts for community + own complaints
        const allIds = Array.from(
          new Set([...(commData || []).map((c) => c.id), ...(complaintsData || []).map((c) => c.id)])
        );
        if (allIds.length > 0) {
          const upvoteMap = {};
          allIds.forEach((id) => {
            upvoteMap[id] = { count: 0, userVoted: false };
          });
          const { data: voteCounts, error: voteError } = await supabase.rpc('get_complaint_upvote_counts', { p_complaint_ids: allIds.slice(0, 100) });
          if (voteError) throw voteError;
          (voteCounts || []).forEach((row) => {
            upvoteMap[row.complaint_id] = { count: Number(row.vote_count), userVoted: row.viewer_has_voted };
          });
          if (mounted) {
            setUpvotes(upvoteMap);
            setCommunityComplaints(commData || []);
          }
        } else if (mounted) {
          setCommunityComplaints(commData || []);
        }

        // 4. Fetch public projects in their district
        const { data: projectsData, error: projectsError } = await supabase
          .from('public_projects')
          .select('*, departments(name, code)')
          .order('created_at', { ascending: false })
          .limit(4);
        if (projectsError) throw projectsError;

        // 5. Fetch announcements
        const { data: announcementsData, error: announcementsError } = await supabase
          .from('announcements')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(4);
        if (announcementsError) throw announcementsError;

        if (mounted) {
          if (complaintsData) setComplaints(complaintsData);
          if (projectsData) setProjects(projectsData);
          if (announcementsData) setAnnouncements(announcementsData);
        }

        // 6. Fetch citizen's own submitted feedback
        const { data: feedbackData, error: feedbackError } = await supabase
          .from('complaint_feedback')
          .select('*')
          .eq('citizen_id', user.id);
        if (!feedbackError && mounted && feedbackData) {
          const fbMap = {};
          feedbackData.forEach((fb) => {
            fbMap[fb.complaint_id] = fb;
          });
          setFeedbackByComplaint(fbMap);
        }
      } catch {
        if (mounted) setDataError('Some dashboard records could not be loaded. Refresh to try again.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      mounted = false;
    };
  }, [user, constituency, district]);

  // Toggle upvote on a community complaint
  const handleToggleUpvote = async (complaintId, e) => {
    e.stopPropagation();
    if (!user || !isSupabaseConfigured) return;

    const current = upvotes[complaintId] || { count: 0, userVoted: false };

    if (current.userVoted) {
      // Remove upvote
      const { error } = await supabase
        .from('complaint_upvotes')
        .delete()
        .eq('complaint_id', complaintId)
        .eq('citizen_id', user.id);
      if (error) { setDataError('Your support could not be removed. Please try again.'); return; }
    } else {
      // Add upvote
      const { error } = await supabase
        .from('complaint_upvotes')
        .insert([{ complaint_id: complaintId, citizen_id: user.id }]);
      if (error) { setDataError('Your support could not be saved. Please try again.'); return; }
    }
    setUpvotes((prev) => ({ ...prev, [complaintId]: { count: Math.max(0, current.count + (current.userVoted ? -1 : 1)), userVoted: !current.userVoted } }));
  };

  // Deep-link handling: open complaint details automatically when ?complaintId= is present
  const deepLinkedId = searchParams.get('complaintId');
  const localDeepLinkedMatch = deepLinkedId
    ? complaints.find((c) => c.id === deepLinkedId) || communityComplaints.find((c) => c.id === deepLinkedId)
    : null;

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
    return () => {
      active = false;
    };
  }, [deepLinkedId, localDeepLinkedMatch, user]);

  const activeDetailsComplaint =
    selectedComplaint ||
    (deepLinkedId ? localDeepLinkedMatch || (deepLinkedComplaint?.id === deepLinkedId ? deepLinkedComplaint : null) : null);

  // Metrics
  const submittedCount = complaints.filter((c) => c.status === 'submitted').length;
  const awaitingVerificationCount = complaints.filter((c) => c.status === 'under_review').length;
  const pendingCount = complaints.filter((c) => ['submitted', 'under_review'].includes(c.status)).length;
  const inProgressCount = complaints.filter((c) => ['assigned', 'in_progress'].includes(c.status)).length;
  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;
  const rejectedCount = complaints.filter((c) => c.status === 'rejected').length;

  const handleCardFilter = (nextFilter) => {
    setStatusFilter((prev) => (prev === nextFilter ? '' : nextFilter));
    const el = document.getElementById('my-complaints');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const filteredMyComplaints = useMemo(() => {
    if (!statusFilter) return complaints;
    if (statusFilter === 'pending') {
      return complaints.filter((c) => ['submitted', 'under_review'].includes(c.status));
    }
    if (statusFilter === 'in_progress_group') {
      return complaints.filter((c) => ['assigned', 'in_progress'].includes(c.status));
    }
    return complaints.filter((c) => c.status === statusFilter);
  }, [complaints, statusFilter]);

  // Sorted community complaints by unique citizen support count descending
  const sortedCommunityComplaints = useMemo(() => {
    return [...communityComplaints].sort((a, b) => {
      const countA = upvotes[a.id]?.count ?? a.support_count ?? 0;
      const countB = upvotes[b.id]?.count ?? b.support_count ?? 0;
      if (countB !== countA) return countB - countA;
      return new Date(b.created_at) - new Date(a.created_at);
    });
  }, [communityComplaints, upvotes]);

  // Deduplicated Ward complaints with dynamically computed support-based priority for map
  const allWardComplaints = useMemo(() => {
    const map = new Map();
    complaints.forEach((c) => map.set(c.id, c));
    communityComplaints.forEach((c) => map.set(c.id, c));
    return Array.from(map.values()).map((c) => {
      const supportCount = upvotes[c.id]?.count ?? c.support_count ?? 0;
      return {
        ...c,
        support_count: supportCount,
        priority: calculateDynamicPriority(c, supportCount, priorityThresholds),
      };
    });
  }, [complaints, communityComplaints, upvotes, priorityThresholds]);

  return (
    <div className="space-y-8">
      {dataError && <Alert type="error" message={dataError} />}

      {/* 1. Welcome Header */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-900 rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 relative z-10">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 border-2 border-white/20 overflow-hidden flex items-center justify-center text-white flex-shrink-0 shadow-sm backdrop-blur-xs">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={citizenName}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-8 h-8 sm:w-10 sm:h-10 text-blue-200" />
            )}
          </div>

          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2">
              <RoleBadge role={ROLES.CITIZEN} className="bg-white/10 text-white border-white/20" />
              <span className="text-xs text-blue-200">Resident Citizen Dashboard</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Namaste, {citizenName}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Welcome to your JanSetu civic workspace. Report localized community concerns, upvote urgent neighborhood issues, participate in polls, and track resolution timelines.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-blue-200">
              <div className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-xs">
                <MapPin className="w-3.5 h-3.5 text-blue-300" />
                <span>
                  {constituency}, {district}
                </span>
              </div>
              {profile?.is_verified && (
                <div className="flex items-center gap-1 bg-white/10 px-3 py-1.5 rounded-xl">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Verified account</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Clickable Status Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { key: 'submitted', label: 'Submitted', count: submittedCount, sub: 'New tickets', color: 'amber', icon: FileText },
          { key: 'under_review', label: 'Awaiting Verification', count: awaitingVerificationCount, sub: 'Under review', color: 'blue', icon: Clock },
          { key: 'pending', label: 'Pending', count: pendingCount, sub: 'Awaiting action', color: 'indigo', icon: Clock },
          { key: 'in_progress_group', label: 'In Progress', count: inProgressCount, sub: 'Active work', color: 'sky', icon: Building2 },
          { key: 'resolved', label: 'Resolved', count: resolvedCount, sub: 'Completed', color: 'emerald', icon: ShieldCheck },
          { key: 'rejected', label: 'Rejected', count: rejectedCount, sub: 'Cancelled', color: 'rose', icon: XCircle },
        ].map((card) => {
          const Icon = card.icon;
          const isActive = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleCardFilter(card.key)}
              className={`bg-white p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 hover:shadow-md ${
                isActive
                  ? 'border-blue-600 ring-2 ring-blue-100 shadow-sm'
                  : 'border-slate-200/80 shadow-xs hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider leading-tight">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 text-${card.color}-600 flex-shrink-0`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">{card.count}</p>
                <span className={`text-[10px] font-medium text-${card.color}-600`}>
                  {isActive ? 'Filtered • Click to reset' : card.sub}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Quick Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => setLodgeModalOpen(true)}
          type="button"
          className="p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-300 hover:shadow-md transition-all text-left flex items-start gap-3.5 group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
            <PlusCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
              Lodge New Grievance
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Report road issues, water drainage, waste collection, or power breakdowns with photos.
            </p>
          </div>
        </button>

        <button
          onClick={() => setEmergencyModalOpen(true)}
          type="button"
          className="p-5 rounded-2xl bg-white border border-rose-200 hover:border-rose-300 hover:shadow-md transition-all text-left flex items-start gap-3.5 group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0 group-hover:bg-rose-600 group-hover:text-white transition-colors">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-rose-600 transition-colors">
              Emergency &amp; Hazard Desk
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              112, 1090 helplines and immediate alert dispatch for live electric wires or cave-ins.
            </p>
          </div>
        </button>

        <button
          onClick={() => setSchemesModalOpen(true)}
          type="button"
          className="p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-300 hover:shadow-md transition-all text-left flex items-start gap-3.5 group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
              Welfare Schemes
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Explore national and state welfare schemes (PMAY, Ayushman Bharat, Har Ghar Jal).
            </p>
          </div>
        </button>

        <Link
          to="/citizen/profile"
          className="p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-purple-300 hover:shadow-md transition-all text-left flex items-start gap-3.5 group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0 group-hover:bg-purple-600 group-hover:text-white transition-colors">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-purple-600 transition-colors">
              Profile &amp; Settings
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Update photo, registered locality ward, notification alerts, and password security.
            </p>
          </div>
        </Link>
      </div>

      {/* 4. My Complaints Section */}
      <section id="my-complaints" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              My Registered Complaints ({filteredMyComplaints.length})
            </h2>
            <p className="text-xs text-slate-500">
              Personal grievances submitted by your account and secured by PostgreSQL Row Level Security.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {statusFilter && (
              <button
                type="button"
                onClick={() => setStatusFilter('')}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer"
              >
                Show All ({complaints.length})
              </button>
            )}
            <button
              onClick={() => setLodgeModalOpen(true)}
              type="button"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Lodge Complaint</span>
            </button>
          </div>
        </div>

        {feedbackSuccess && (
          <Alert type="success" message={feedbackSuccess} />
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Loading your complaints…</p>
        ) : complaints.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No Complaints Submitted Yet"
            description="You have not reported any civic issues yet. When you submit a complaint, its lifecycle status, assigned department official, and resolution updates will appear here."
            actionLabel="Lodge a Civic Issue"
            onAction={() => setLodgeModalOpen(true)}
          />
        ) : filteredMyComplaints.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 space-y-2">
            <p>No complaints match the selected status filter.</p>
            <button
              type="button"
              onClick={() => setStatusFilter('')}
              className="text-blue-600 font-semibold hover:underline cursor-pointer"
            >
              Clear filter &amp; view all complaints
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredMyComplaints.map((item) => {
              const resMetrics = getResolutionMetrics(item);
              return (
              <div
                key={item.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 rounded-xl px-2 -mx-2 transition-colors"
                onClick={() => setSelectedComplaint(item)}
                title="Click to view complaint details and timeline"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">{item.title}</span>
                    {item.tracking_id && (
                      <span className="font-mono text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                        {item.tracking_id}
                      </span>
                    )}
                    <StatusBadge status={item.status} />
                    {item.status === 'resolved' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-600" />
                        Resolved
                      </span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          item.priority === 'urgent'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : item.priority === 'high'
                            ? 'bg-orange-100 text-orange-800 border border-orange-200'
                            : item.priority === 'medium'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {item.priority}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>
                  {item.status === 'rejected' && item.rejection_reason && (
                    <p className="text-[11px] text-rose-700 font-medium">
                      Rejection Reason: {item.rejection_reason}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1">
                    <span>Department: {item.departments?.name || 'Assigned Division'}</span>
                    <span>•</span>
                    <span>Date: {new Date(item.created_at).toLocaleDateString()}</span>
                    <span>•</span>
                    <span className="font-medium text-slate-600">
                      Resolution: {resMetrics.resolutionLabel}
                    </span>
                  </div>
                </div>

                {item.status === 'resolved' && (
                  <div
                    className="flex items-center gap-2.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {feedbackByComplaint[item.id] ? (
                      <>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          {feedbackByComplaint[item.id].rating}/5
                        </span>
                        <button
                          type="button"
                          onClick={() => setFeedbackComplaint(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
                        >
                          View Feedback
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFeedbackComplaint(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-colors cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-500" />
                        Rate Resolution
                      </button>
                    )}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Community Complaints & Upvoting Section */}
      <section id="community-grievances" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Community Concerns in {constituency}
            </h2>
            <p className="text-xs text-slate-500">
              Support localized issues raised by fellow residents to highlight collective urgency to representatives.
            </p>
          </div>
        </div>

        {sortedCommunityComplaints.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No community issues logged in this ward yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedCommunityComplaints.map((item) => {
              const upvoteState = upvotes[item.id] || { count: item.support_count || 0, userVoted: false };
              const dynamicPriority = calculateDynamicPriority(item, upvoteState.count, priorityThresholds);

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedComplaint(item)}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 transition-all flex flex-col justify-between cursor-pointer space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900 line-clamp-1">{item.title}</h3>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {item.status === 'resolved' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-600" />
                            Resolved
                          </span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              dynamicPriority === 'urgent'
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : dynamicPriority === 'high'
                                ? 'bg-orange-100 text-orange-800 border border-orange-200'
                                : dynamicPriority === 'medium'
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {dynamicPriority}
                          </span>
                        )}
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{item.description}</p>
                    <div className="text-[10px] text-slate-400 flex items-center gap-2">
                      <span>{item.category}</span>
                      <span>•</span>
                      <span>{item.landmark || item.constituency}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                    <span className="text-[10px] text-slate-400 font-mono">
                      {item.tracking_id || item.id.slice(0, 8)}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => handleToggleUpvote(item.id, e)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        upvoteState.userVoted
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50 hover:text-blue-600'
                      }`}
                    >
                      <ThumbsUp className={`w-3.5 h-3.5 ${upvoteState.userVoted ? 'fill-current' : ''}`} />
                      <span>{upvoteState.count} {upvoteState.count === 1 ? 'Support' : 'Supports'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5.5. Constituency Geographical Heatmap */}
      <section id="ward-heatmap-section">
        <ConstituencyHeatmap
          complaints={allWardComplaints}
          constituency={constituency}
          privacyPrecision={3}
          onSelectComplaint={(c) => setSelectedComplaint(c)}
        />
      </section>

      {/* 6. Surveys & Polls Section */}
      <section id="surveys-section" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Public Consensus Polls</h2>
            <p className="text-xs text-slate-500">
              Participate in surveys initiated by your constituency representative.
            </p>
          </div>
          <span className="text-xs font-semibold text-purple-600 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
            Citizen Voting
          </span>
        </div>

        <SurveyPollWidget constituency={constituency} />
      </section>

      {/* 7. Public Projects Section */}
      <section id="public-projects" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Public Works &amp; Infrastructure Projects</h2>
            <p className="text-xs text-slate-500">
              Government civic projects underway in {constituency} and {district}.
            </p>
          </div>
          <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
            Transparency Feed
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.length > 0 ? (
            projects.map((proj) => {
              const firstPhoto =
                (Array.isArray(proj.media_paths) && proj.media_paths.find((p) => !/\.(mp4|webm)(\?|$)/i.test(p))) ||
                proj.project_image_url;
              const photoUrl = resolvePublicProjectMediaUrl(firstPhoto);

              return (
                <div
                  key={proj.id}
                  onClick={() => setSelectedProject(proj)}
                  className="rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-blue-300 transition-all overflow-hidden cursor-pointer flex flex-col justify-between"
                >
                  {photoUrl && (
                    <div className="h-36 w-full bg-slate-200 overflow-hidden">
                      <img src={photoUrl} alt={proj.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 line-clamp-1">{proj.title}</span>
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 flex-shrink-0">
                          {proj.sanction_status || proj.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{proj.description}</p>
                      {proj.location_text && (
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {proj.location_text}
                        </p>
                      )}
                    </div>
                    <div className="pt-2 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-200/60">
                      <span>Budget: ₹{Number(proj.budget_inr || 0).toLocaleString('en-IN')}</span>
                      <span>Target: {proj.target_completion || 'Scheduled 2026'}</span>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-2">
              <EmptyState
                icon={FolderGit2}
                title="Public Project Tracking Active"
                description="Infrastructure projects registered for this constituency will appear here with budgets and deadlines."
              />
            </div>
          )}
        </div>
      </section>

      {/* 8. Announcements Section */}
      <section id="announcements" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Official Bulletins</h2>
            <p className="text-xs text-slate-500">
              Verified announcements published by elected representatives and municipal departments.
            </p>
          </div>
          <Bell className="w-5 h-5 text-slate-400" />
        </div>

        {announcements.length > 0 ? (
          <div className="space-y-3">
            {announcements.map((item) => (
              <article key={item.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.content}</p>
                <p className="text-[11px] text-slate-400 mt-2">
                  {item.category} · {new Date(item.created_at).toLocaleDateString()}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Bell}
            title="No public announcements yet"
            description="Official notices will appear here when representatives or departments publish bulletins for your ward."
          />
        )}
      </section>

      {/* Modals */}
      <LodgeComplaintModal
        isOpen={lodgeModalOpen}
        onClose={() => setLodgeModalOpen(false)}
        onSuccess={handleComplaintSubmitted}
      />

      <ComplaintDetailsModal
        isOpen={!!activeDetailsComplaint}
        complaint={activeDetailsComplaint}
        supportCount={activeDetailsComplaint ? (upvotes[activeDetailsComplaint.id]?.count ?? activeDetailsComplaint.support_count ?? 0) : 0}
        userSupported={activeDetailsComplaint ? Boolean(upvotes[activeDetailsComplaint.id]?.userVoted) : false}
        onToggleSupport={activeDetailsComplaint && activeDetailsComplaint.citizen_id !== user?.id ? handleToggleUpvote : undefined}
        onClose={() => {
          setSelectedComplaint(null);
          setDeepLinkedComplaint(null);
          if (searchParams.has('complaintId')) {
            searchParams.delete('complaintId');
            setSearchParams(searchParams, { replace: true });
          }
        }}
      />

      <ProjectDetailsModal
        isOpen={!!selectedProject}
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />

      <SchemesModal
        isOpen={schemesModalOpen}
        onClose={() => setSchemesModalOpen(false)}
      />

      <EmergencyAssistanceModal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        onHazardReported={(ticket) => setComplaints((prev) => [ticket, ...prev])}
      />

      <ComplaintFeedbackModal
        isOpen={!!feedbackComplaint}
        complaint={feedbackComplaint}
        existingFeedback={feedbackComplaint ? feedbackByComplaint[feedbackComplaint.id] : null}
        onClose={() => setFeedbackComplaint(null)}
        onSubmitted={(savedFeedback) => {
          setFeedbackByComplaint((prev) => ({
            ...prev,
            [savedFeedback.complaint_id]: savedFeedback,
          }));
          setFeedbackSuccess('Thank you! Your resolution feedback has been submitted.');
          setTimeout(() => setFeedbackSuccess(null), 5000);
        }}
      />
    </div>
  );
}
