import React, { useMemo } from 'react';
import { Star, MessageSquare, ThumbsUp, ThumbsDown, BarChart3 } from 'lucide-react';
import EmptyState from '../common/EmptyState';

export default function ConstituencyFeedbackSection({ feedbackList = [], loading = false }) {
  const stats = useMemo(() => {
    const total = feedbackList.length;
    if (total === 0) {
      return {
        total: 0,
        average: '0.0',
        satisfied: 0,
        dissatisfied: 0,
      };
    }

    const sum = feedbackList.reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
    const satisfied = feedbackList.filter((item) => Number(item.rating) >= 4).length;
    const dissatisfied = feedbackList.filter((item) => Number(item.rating) <= 2).length;

    return {
      total,
      average: (sum / total).toFixed(1),
      satisfied,
      dissatisfied,
    };
  }, [feedbackList]);

  return (
    <section
      id="citizen-feedback-section"
      className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Citizen Resolution Feedback</h2>
          <p className="text-xs text-slate-500">
            Satisfaction ratings and comments submitted by citizens for resolved complaints in your constituency.
          </p>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Feedback</span>
            <MessageSquare className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">{stats.total}</p>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-amber-800">
            <span>Average Rating</span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-900 mt-1.5">
            {stats.average} <span className="text-sm font-semibold text-amber-700">/ 5</span>
          </p>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Satisfied (4–5★)</span>
            <ThumbsUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-900 mt-1.5">{stats.satisfied}</p>
        </div>

        <div className="bg-rose-50/70 border border-rose-200/80 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-rose-800">
            <span>Dissatisfied (1–2★)</span>
            <ThumbsDown className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-900 mt-1.5">{stats.dissatisfied}</p>
        </div>
      </div>

      {/* Feedback List */}
      {loading ? (
        <p className="text-sm text-slate-500">Loading citizen feedback…</p>
      ) : feedbackList.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No Citizen Feedback Yet"
          description="When citizens rate resolved complaints in your constituency, their star ratings and comments will appear here."
        />
      ) : (
        <div className="divide-y divide-slate-100">
          {feedbackList.map((fb) => {
            const complaint = fb.complaints || {};
            return (
              <div key={fb.id} className="py-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {complaint.title || 'Resolved Complaint'}
                    </span>
                    {complaint.tracking_id && (
                      <span className="font-mono text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                        {complaint.tracking_id}
                      </span>
                    )}
                    <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      {complaint.departments?.name || 'Assigned Department'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" aria-label={`${fb.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= fb.rating
                            ? 'fill-amber-400 text-amber-500'
                            : 'fill-slate-100 text-slate-300'
                        }`}
                      />
                    ))}
                    <span className="ml-1 text-xs font-bold text-slate-700">{fb.rating}/5</span>
                  </div>
                </div>

                {fb.feedback_comment && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-xl p-3">
                    {fb.feedback_comment}
                  </p>
                )}

                <p className="text-[11px] text-slate-400">
                  Submitted on {new Date(fb.created_at).toLocaleDateString()}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
