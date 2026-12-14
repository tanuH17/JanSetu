import React, { useState } from 'react';
import { X, XCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { REJECTION_REASONS } from '../../lib/constants';
import { triggerExternalComplaintNotification } from '../../lib/notifications';
import Alert from '../common/Alert';

export default function RejectComplaintModal({ isOpen, onClose, complaint, onRejected }) {
  const [selectedReason, setSelectedReason] = useState(REJECTION_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !complaint) return null;

  const isOther = selectedReason === 'other';
  const effectiveReason = isOther ? customReason.trim() : selectedReason;

  const handleClose = () => {
    if (loading) return;
    setError(null);
    setConfirmed(false);
    setRemarks('');
    setCustomReason('');
    setSelectedReason(REJECTION_REASONS[0]);
    onClose();
  };

  const handleReject = async (e) => {
    e.preventDefault();
    setError(null);

    if (!effectiveReason) {
      setError('Please select or enter a rejection reason.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm the rejection before proceeding.');
      return;
    }
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured.');
      return;
    }

    setLoading(true);
    try {
      const updatePayload = {
        status: 'rejected',
        rejection_reason: effectiveReason,
        resolution_notes: remarks.trim() || `Rejected by representative: ${effectiveReason}`,
      };

      const { data, error: updateErr } = await supabase
        .from('complaints')
        .update(updatePayload)
        .eq('id', complaint.id)
        .select('*, departments(name, code)')
        .single();

      if (updateErr) throw updateErr;
      if (!data) throw new Error('Complaint update was not returned by the database.');

      triggerExternalComplaintNotification(data.id);
      if (onRejected) onRejected(data);
      handleClose();
    } catch (err) {
      setError(err?.message || 'Failed to reject complaint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-complaint-title"
    >
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="reject-complaint-title" className="text-base sm:text-lg font-bold text-slate-900">
                Reject / Cancel Complaint
              </h3>
              <p className="text-xs text-slate-500">
                Ticket: <span className="font-mono font-semibold text-slate-800">{complaint.tracking_id || complaint.id.slice(0, 8)}</span> — {complaint.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleReject} className="space-y-4 pt-4">
          {error && <Alert type="error" message={error} onClose={() => setError(null)} />}

          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed">
              Rejected complaints are <strong>not deleted</strong>. They are preserved in complaint history, separated from active and resolved queues, and the citizen is notified with the rejection reason.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reject-reason-select" className="block text-xs font-semibold text-slate-700">
              Rejection Reason <span className="text-rose-500">*</span>
            </label>
            <select
              id="reject-reason-select"
              value={selectedReason}
              onChange={(e) => setSelectedReason(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
            >
              {REJECTION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
              <option value="other">Other reason (specify below)</option>
            </select>
          </div>

          {isOther && (
            <div className="space-y-1.5">
              <label htmlFor="custom-reject-reason" className="block text-xs font-semibold text-slate-700">
                Specify Rejection Reason <span className="text-rose-500">*</span>
              </label>
              <input
                id="custom-reject-reason"
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Enter a clear, factual reason for rejecting this complaint"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="reject-remarks" className="block text-xs font-semibold text-slate-700">
              Additional Remarks / Explanation (Optional)
            </label>
            <textarea
              id="reject-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Provide guidance for the citizen (e.g., please re-submit with a clear photograph of the road)…"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
            />
            <span className="text-xs text-slate-700">
              I confirm rejecting this complaint and notifying the citizen with the selected reason.
            </span>
          </label>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !confirmed}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Rejecting…</span>
                </>
              ) : (
                <span>Confirm Reject Complaint</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
