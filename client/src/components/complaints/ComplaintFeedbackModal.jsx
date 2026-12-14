import React, { useState } from 'react';
import Modal from '../common/Modal';
import Alert from '../common/Alert';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { Star, CheckCircle2, Building2, Hash, Calendar } from 'lucide-react';

const RATING_LABELS = {
  1: '1 Star – Very Dissatisfied',
  2: '2 Stars – Dissatisfied',
  3: '3 Stars – Neutral',
  4: '4 Stars – Satisfied',
  5: '5 Stars – Very Satisfied',
};

export default function ComplaintFeedbackModal({
  isOpen,
  onClose,
  complaint,
  existingFeedback,
  onSubmitted,
}) {
  const { user } = useAuth();
  const [rating, setRating] = useState(existingFeedback?.rating || 0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState(existingFeedback?.feedback_comment || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [prevKey, setPrevKey] = useState('');

  const isViewOnly = Boolean(existingFeedback);
  const modalKey = isOpen ? `${complaint?.id || ''}:${existingFeedback?.id || ''}` : '';

  if (isOpen && modalKey !== prevKey) {
    setPrevKey(modalKey);
    setError(null);
    setRating(existingFeedback?.rating || 0);
    setComment(existingFeedback?.feedback_comment || '');
    setHoveredRating(0);
  }

  if (!complaint) return null;

  const activeRating = hoveredRating || rating;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isViewOnly) return;

    if (!rating || rating < 1 || rating > 5) {
      setError('Please select a star rating from 1 to 5 before submitting.');
      return;
    }

    if (!user?.id) {
      setError('You must be signed in to submit feedback.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const { data, error: insertError } = await supabase
        .from('complaint_feedback')
        .insert({
          complaint_id: complaint.id,
          citizen_id: user.id,
          rating,
          feedback_comment: comment.trim() || null,
        })
        .select('*')
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          setError('Feedback has already been submitted for this complaint.');
        } else {
          setError(insertError.message || 'Unable to submit feedback. Please try again.');
        }
        return;
      }

      if (onSubmitted) {
        onSubmitted(data);
      }
      onClose();
    } catch {
      setError('An unexpected error occurred while submitting feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isViewOnly ? 'Submitted Resolution Feedback' : 'Rate Complaint Resolution'}
    >
      <div className="space-y-5">
        {error && <Alert type="error" message={error} />}

        {/* A. Complaint Information */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Complaint Title
              </p>
              <h4 className="text-sm font-bold text-slate-900 mt-0.5">{complaint.title}</h4>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Resolved
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-200/70 text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-mono font-semibold text-blue-700">
                {complaint.tracking_id || complaint.id?.slice(0, 8)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>{complaint.departments?.name || 'Assigned Department'}</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* B. Rating */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-800">
              How satisfied are you with the resolution of your complaint?
            </label>

            <div className="flex items-center gap-2 pt-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeRating;
                return (
                  <button
                    key={star}
                    type="button"
                    disabled={isViewOnly || submitting}
                    onClick={() => !isViewOnly && setRating(star)}
                    onMouseEnter={() => !isViewOnly && setHoveredRating(star)}
                    onMouseLeave={() => !isViewOnly && setHoveredRating(0)}
                    aria-label={RATING_LABELS[star]}
                    className={`p-1.5 rounded-xl transition-transform ${
                      isViewOnly
                        ? 'cursor-default'
                        : 'cursor-pointer hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-400'
                    }`}
                  >
                    <Star
                      className={`w-7 h-7 transition-colors ${
                        filled
                          ? 'fill-amber-400 text-amber-500'
                          : 'fill-slate-100 text-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-medium text-slate-600 min-h-[1rem]">
              {activeRating ? RATING_LABELS[activeRating] : 'Select a rating (1 to 5 stars)'}
            </p>
          </div>

          {/* C. Feedback Comment */}
          <div className="space-y-1.5">
            <label
              htmlFor="feedback-comment"
              className="block text-sm font-semibold text-slate-800"
            >
              Please share your experience or suggestions about the resolution.
              {!isViewOnly && (
                <span className="text-xs font-normal text-slate-400 ml-1.5">(Optional)</span>
              )}
            </label>

            {isViewOnly ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-700 whitespace-pre-wrap">
                {existingFeedback.feedback_comment || 'No additional comment provided.'}
              </div>
            ) : (
              <textarea
                id="feedback-comment"
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                disabled={submitting}
                placeholder="Share what worked well or what could be improved..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all resize-none"
              />
            )}
          </div>

          {isViewOnly && existingFeedback?.created_at && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Submitted on {new Date(existingFeedback.created_at).toLocaleString()}
              </span>
            </div>
          )}

          {/* D. Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {isViewOnly ? 'Close' : 'Cancel'}
            </button>
            {!isViewOnly && (
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-colors shadow-xs cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            )}
          </div>
        </form>
      </div>
    </Modal>
  );
}
