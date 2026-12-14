import React, { useState } from 'react';
import {
  X,
  Loader2,
  Activity,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { triggerExternalComplaintNotification } from '../../lib/notifications';
import Alert from '../common/Alert';

export default function UpdateProgressModal({
  isOpen,
  onClose,
  complaint,
  onProgressUpdated,
}) {
  const [progress, setProgress] = useState(complaint?.progress || 50);
  const [taskStatus, setTaskStatus] = useState(
    complaint?.status === 'assigned' ? 'in_progress' : complaint?.status || 'in_progress'
  );
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen || !complaint) return null;

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError(null);

    setLoading(true);
    try {
      const isWorkFinished = progress === 100 || taskStatus === 'work_completed';

      // 1. Insert assignment activity update
      await supabase.from('complaint_assignments').insert([
        {
          complaint_id: complaint.id,
          department_id: complaint.department_id,
          assignee_name: complaint.assigned_official_name || 'Assigned Field Team',
          status: isWorkFinished ? 'work_completed' : 'in_progress',
          progress_percentage: progress,
          work_notes: notes.trim() || 'Task execution milestone updated.',
          completed_at: isWorkFinished ? new Date().toISOString() : null,
        },
      ]);

      // 2. Update complaint status
      const nextComplaintStatus = isWorkFinished ? 'in_progress' : 'in_progress';
      const { error: compErr } = await supabase
        .from('complaints')
        .update({
          status: nextComplaintStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', complaint.id)
        .select('*')
        .single();

      if (compErr) console.warn('Complaint progress sync notice:', compErr.message);

      setSuccess(true);
      triggerExternalComplaintNotification(complaint.id);
      if (onProgressUpdated) {
        onProgressUpdated({
          ...complaint,
          progress: progress,
          task_status: isWorkFinished ? 'Work Completed' : 'In Progress',
          notes: notes,
        });
      }

      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1000);
    } catch (err) {
      setError(err.message || 'Failed to update task progress.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between pb-3 border-b border-slate-100">
          <div>
            <span className="text-[11px] font-bold text-sky-600 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              Task Execution Progress
            </span>
            <h3 className="text-base font-bold text-slate-900 leading-snug">
              Update Work Progress
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              {complaint.tracking_id || complaint.id.slice(0, 8)}: {complaint.title}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleUpdate} className="py-4 space-y-4 text-xs">
          {error && <Alert type="error" message={error} />}
          {success && <Alert type="success" message="Progress updated successfully." />}

          {/* Progress Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-semibold">
              <span className="text-slate-700">Completion Milestone</span>
              <span className="text-blue-600 font-bold text-sm">{progress}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>0% Assigned</span>
              <span>50% In Progress</span>
              <span>100% Work Completed</span>
            </div>
          </div>

          {/* Execution Status */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">Work Stage</label>
            <select
              value={taskStatus}
              onChange={(e) => setTaskStatus(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="in_progress">Field Execution in Progress</option>
              <option value="work_completed">Field Work Completed (Pending Verification)</option>
              <option value="delayed">Delayed / Awaiting Material Supplies</option>
            </select>
          </div>

          {/* Progress Notes */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">Progress Log &amp; Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Completed initial excavation. Fitted replacement conduit. Surface repaving scheduled for tomorrow."
              className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Progress</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
