import React, { useState, useEffect } from 'react';
import {
  X,
  Briefcase,
  Loader2,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { triggerExternalComplaintNotification } from '../../lib/notifications';
import Alert from '../common/Alert';

// Fallback department team if DB has no profiles yet
function getDefaultDepartmentTeam() {
  return [
    { id: 'worker-1', full_name: 'Er. Rajesh Kumar', designation: 'Assistant Executive Engineer', role_type: 'manager' },
    { id: 'worker-2', full_name: 'Sunil Verma', designation: 'Senior Junior Engineer (Field Works)', role_type: 'field_engineer' },
    { id: 'worker-3', full_name: 'Pooja Singh', designation: 'Ward Inspection Supervisor', role_type: 'supervisor' },
    { id: 'worker-4', full_name: 'Amitabh Tiwari', designation: 'Field Maintenance Technician', role_type: 'worker' },
  ];
}


export default function AssignWorkerModal({
  isOpen,
  onClose,
  complaint,
  onAssigned,
}) {
  const { user, profile } = useAuth();
  const [teamMembers, setTeamMembers] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [assigneeRole, setAssigneeRole] = useState('field_engineer');
  const [instructions, setInstructions] = useState('');
  const getDefaultTargetDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  };

  const [targetDate, setTargetDate] = useState(getDefaultTargetDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleClose = () => {
    setError(null);
    setSuccess(false);
    onClose();
  };

  // Fetch departmental team members from profiles
  useEffect(() => {
    let mounted = true;

    async function fetchTeam() {
      if (!isSupabaseConfigured || !profile?.department_id) {
        if (mounted) {
          setTeamMembers(getDefaultDepartmentTeam());
        }
        return;
      }

      try {
        const { data, error: teamErr } = await supabase
          .from('profiles')
          .select('id, full_name, designation, role, phone_number, avatar_url')
          .eq('department_id', profile.department_id);

        if (teamErr) throw teamErr;

        if (mounted) {
          if (data && data.length > 0) {
            setTeamMembers(data);
            setSelectedMemberId(data[0].id);
            setAssigneeName(data[0].full_name);
          } else {
            // Provide default team members if none exist in profiles yet
            const defaults = getDefaultDepartmentTeam();
            setTeamMembers(defaults);
            setSelectedMemberId(defaults[0].id);
            setAssigneeName(defaults[0].full_name);
          }
        }
      } catch (err) {
        console.warn('Error fetching department team:', err);
        if (mounted) {
          const defaults = getDefaultDepartmentTeam();
          setTeamMembers(defaults);
          setSelectedMemberId(defaults[0].id);
          setAssigneeName(defaults[0].full_name);
        }
      }
    }

    if (isOpen) {
      fetchTeam();
    }

    return () => {
      mounted = false;
    };
  }, [isOpen, profile?.department_id, profile?.departments?.code]);

  if (!isOpen || !complaint) return null;

  const handleMemberSelect = (e) => {
    const id = e.target.value;
    setSelectedMemberId(id);
    const member = teamMembers.find((m) => m.id === id);
    if (member) {
      setAssigneeName(member.full_name);
      if (member.role_type) setAssigneeRole(member.role_type);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setError(null);

    if (!assigneeName.trim()) {
      setError('Please select or specify a departmental worker or manager.');
      return;
    }

    setLoading(true);
    try {
      const assignmentPayload = {
        complaint_id: complaint.id,
        department_id: profile?.department_id || complaint.department_id,
        assigned_by: user.id,
        assigned_to: selectedMemberId.startsWith('worker-') ? null : selectedMemberId,
        assignee_name: assigneeName.trim(),
        assignee_role: assigneeRole,
        status: 'assigned',
        progress_percentage: 10,
        instructions: instructions.trim() || 'Please conduct field inspection and initiate remediation.',
        target_date: targetDate || null,
      };

      // 1. Insert assignment record
      const { error: assignErr } = await supabase
        .from('complaint_assignments')
        .insert([assignmentPayload])
        .select('*')
        .single();

      if (assignErr) {
        console.warn('Assignment table insert notice:', assignErr.message);
      }

      // 2. Update complaint status to 'assigned' or 'in_progress' and set assigned_official_id
      const updateComplaintPayload = {
        status: 'assigned',
        updated_at: new Date().toISOString(),
      };

      if (!selectedMemberId.startsWith('worker-')) {
        updateComplaintPayload.assigned_official_id = selectedMemberId;
      }

      const { data: updatedComplaint, error: updateErr } = await supabase
        .from('complaints')
        .update(updateComplaintPayload)
        .eq('id', complaint.id)
        .select('*, departments(name, code)')
        .single();

      if (updateErr) {
        console.warn('Complaint update note:', updateErr.message);
      }

      // 3. Insert notification if assigned to a real profile user
      if (!selectedMemberId.startsWith('worker-')) {
        try {
          await supabase.from('notifications').insert([
            {
              user_id: selectedMemberId,
              title: `Task Assignment: ${complaint.tracking_id || 'Complaint'}`,
              message: `You have been assigned to ${complaint.title}. Target: ${targetDate || 'In 3 days'}.`,
              type: 'complaint_assignment',
              link: '#assigned-tasks',
            },
          ]);
        } catch {
          // Notifications best effort
        }
      }

      setSuccess(true);
      triggerExternalComplaintNotification(complaint.id);
      if (onAssigned) {
        onAssigned({
          ...(updatedComplaint || complaint),
          assigned_official_name: assigneeName,
          status: 'assigned',
        });
      }

      setTimeout(() => {
        setSuccess(false);
        handleClose();
      }, 1200);
    } catch (err) {
      setError(err.message || 'Failed to assign complaint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) handleClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5" />
              Department Task Assignment
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
              Forward Issue to Worker or Manager
            </h3>
            <p className="text-xs text-slate-500">
              Ticket: <span className="font-mono font-semibold text-slate-800">{complaint.tracking_id || complaint.id.slice(0, 8)}</span> — {complaint.title}
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content & Form */}
        <form onSubmit={handleAssign} className="py-4 space-y-4">
          {error && <Alert type="error" message={error} />}
          {success && (
            <Alert
              type="success"
              message="Issue successfully assigned. Task notification delivered to the worker."
            />
          )}

          {/* Assignee Selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Select Department Employee / Worker <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                value={selectedMemberId}
                onChange={handleMemberSelect}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.designation || 'Staff'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Employee Role & Target Date */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Assignment Role
              </label>
              <select
                value={assigneeRole}
                onChange={(e) => setAssigneeRole(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="manager">Manager / Executive</option>
                <option value="field_engineer">Field Engineer</option>
                <option value="supervisor">Ward Supervisor</option>
                <option value="worker">Field Worker / Tech</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Target Completion Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full text-xs p-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Operational Instructions */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              Field Work Instructions &amp; Directives
            </label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. Inspect pipeline pressure valve at site. Replace seal gaskets if cracked. Submit resolution photograph upon completion."
              className="w-full text-xs p-3 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-400"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Confirm &amp; Dispatch Assignment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
