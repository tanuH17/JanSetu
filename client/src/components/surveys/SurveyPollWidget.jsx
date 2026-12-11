import React, { useState, useEffect } from 'react';
import {
  BarChart2,
  CheckCircle2,
  Clock,
  RotateCcw,
  Lock,
  Loader2,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../lib/constants';

export default function SurveyPollWidget({ constituency, onOpenCreateModal }) {
  const { user, profile } = useAuth();
  const [surveys, setSurveys] = useState([]);
  const [userVotes, setUserVotes] = useState({}); // { [surveyId]: selected_option_index }
  const [voteCounts, setVoteCounts] = useState({}); // { [surveyId]: { [optIndex]: count, total: count } }
  const [isChangingVote, setIsChangingVote] = useState({}); // { [surveyId]: boolean }
  const [votingId, setVotingId] = useState(null);
  const [closingId, setClosingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isCitizen = profile?.role === ROLES.CITIZEN;
  const isRepresentative = profile?.role === ROLES.REPRESENTATIVE;
  const isDeptOfficial = profile?.role === ROLES.DEPARTMENT;
  const isAdmin = profile?.role === ROLES.ADMIN;
  const canCreate = isRepresentative || isDeptOfficial || isAdmin;

  // Load surveys and vote counts
  useEffect(() => {
    let mounted = true;

    async function loadSurveysAndVotes() {
      if (!isSupabaseConfigured) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        let query = supabase
          .from('surveys')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(6);

        if (constituency) {
          query = query.or(`constituency.eq.${constituency},constituency.is.null`);
        }

        const { data: surveysData, error: sErr } = await query;
        if (sErr) throw sErr;

        if (!surveysData || surveysData.length === 0) {
          if (mounted) {
            setSurveys([]);
            setLoading(false);
          }
          return;
        }

        if (mounted) setSurveys(surveysData);
        const surveyIds = surveysData.map((s) => s.id);

        // Fetch vote aggregations and user's own vote
        const promises = [
          supabase.rpc('get_survey_vote_counts', { p_survey_ids: surveyIds }),
        ];

        if (user) {
          promises.push(
            supabase
              .from('survey_votes')
              .select('survey_id, selected_option_index')
              .eq('citizen_id', user.id)
              .in('survey_id', surveyIds)
          );
        }

        const [countsRes, ownRes] = await Promise.all(promises);

        const counts = {};
        (countsRes.data || []).forEach((vote) => {
          if (!counts[vote.survey_id]) counts[vote.survey_id] = { total: 0 };
          counts[vote.survey_id][vote.selected_option_index] = Number(vote.vote_count);
          counts[vote.survey_id].total += Number(vote.vote_count);
        });

        const myVotes = {};
        if (ownRes?.data) {
          ownRes.data.forEach((v) => {
            myVotes[v.survey_id] = v.selected_option_index;
          });
        }

        if (mounted) {
          setVoteCounts(counts);
          setUserVotes(myVotes);
        }
      } catch (err) {
        console.warn('Poll load note:', err);
        if (mounted) setError('Poll results could not be fully synchronized. Refresh to retry.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadSurveysAndVotes();
    return () => {
      mounted = false;
    };
  }, [constituency, user]);

  /**
   * Cast or Change a citizen vote (WhatsApp / YouTube poll style).
   * Atomically replaces the previous vote without duplicate counting.
   */
  const handleVoteOrChange = async (survey, optionIndex) => {
    if (!user) {
      alert('Please sign in as a citizen to vote in constituency polls.');
      return;
    }
    if (!isCitizen) {
      alert('Poll voting is reserved for verified citizens.');
      return;
    }

    // Check if survey is expired or closed
    const isClosed =
      !survey.is_active ||
      survey.closed_at !== null ||
      (survey.expires_at && new Date(survey.expires_at) <= new Date());

    if (isClosed) {
      alert('This poll has been closed. Voting is no longer accepted.');
      return;
    }

    const previousVoteIndex = userVotes[survey.id];
    // If clicking the same option they already voted for, just exit edit mode
    if (previousVoteIndex === optionIndex) {
      setIsChangingVote((prev) => ({ ...prev, [survey.id]: false }));
      return;
    }

    setVotingId(survey.id);
    setError('');

    try {
      // 1. Attempt using secure atomic RPC
      const { error: rpcErr } = await supabase.rpc('cast_or_change_survey_vote', {
        p_survey_id: survey.id,
        p_option_index: optionIndex,
      });

      // 2. If RPC is missing or fails, fallback to direct upsert
      if (rpcErr) {
        const { error: upsertErr } = await supabase.from('survey_votes').upsert(
          {
            survey_id: survey.id,
            citizen_id: user.id,
            selected_option_index: optionIndex,
          },
          { onConflict: 'survey_id,citizen_id' }
        );
        if (upsertErr) throw upsertErr;
      }

      // 3. Update local state dynamically (replace previous vote)
      setUserVotes((prev) => ({ ...prev, [survey.id]: optionIndex }));
      setIsChangingVote((prev) => ({ ...prev, [survey.id]: false }));

      setVoteCounts((prev) => {
        const current = prev[survey.id] || { total: 0 };
        const updated = { ...current };

        if (previousVoteIndex !== undefined) {
          // Replaced existing vote: decrement previous option, increment new option, total stays same
          updated[previousVoteIndex] = Math.max(0, (updated[previousVoteIndex] || 1) - 1);
          updated[optionIndex] = (updated[optionIndex] || 0) + 1;
        } else {
          // New vote: increment option and total
          updated[optionIndex] = (updated[optionIndex] || 0) + 1;
          updated.total = (updated.total || 0) + 1;
        }

        return { ...prev, [survey.id]: updated };
      });
    } catch (err) {
      console.warn('Voting error:', err);
      setError(err.message || 'Unable to record your vote. Please try again.');
    } finally {
      setVotingId(null);
    }
  };

  /**
   * Close a poll manually (for poll author, representative or admin)
   */
  const handleClosePoll = async (surveyId) => {
    const confirmed = window.confirm('Are you sure you want to close this poll? Further voting will be permanently disabled.');
    if (!confirmed) return;

    setClosingId(surveyId);
    try {
      const { error: closeErr } = await supabase
        .from('surveys')
        .update({ is_active: false, closed_at: new Date().toISOString() })
        .eq('id', surveyId);

      if (closeErr) throw closeErr;

      setSurveys((prev) =>
        prev.map((s) => (s.id === surveyId ? { ...s, is_active: false, closed_at: new Date().toISOString() } : s))
      );
    } catch (err) {
      alert(err.message || 'Failed to close poll.');
    } finally {
      setClosingId(null);
    }
  };

  if (loading) {
    return <p className="text-xs text-slate-400 py-4">Loading active constituency polls…</p>;
  }

  if (error) {
    return <p role="alert" className="py-2 text-xs text-rose-600 font-medium">{error}</p>;
  }

  if (surveys.length === 0) {
    return (
      <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
        <BarChart2 className="w-8 h-8 text-slate-300 mx-auto" />
        <p className="text-xs font-semibold text-slate-700">No Active Polls in {constituency || 'your Area'}</p>
        <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
          Representatives and departments publish consensus surveys here to engage citizens.
        </p>
        {canCreate && onOpenCreateModal && (
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-xs cursor-pointer"
          >
            Create New Poll
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {surveys.map((survey) => {
        const counts = voteCounts[survey.id] || { total: 0 };
        const totalVotes = counts.total || 0;
        const votedOptionIndex = userVotes[survey.id];
        const hasVoted = votedOptionIndex !== undefined;
        const isChanging = Boolean(isChangingVote[survey.id]);
        const isSubmittingThis = votingId === survey.id;
        const isClosingThis = closingId === survey.id;

        const isClosed =
          !survey.is_active ||
          survey.closed_at !== null ||
          (survey.expires_at && new Date(survey.expires_at) <= new Date());

        const isAuthor = user && (user.id === survey.author_id || isRepresentative || isAdmin);
        const shouldShowResults =
          hasVoted ||
          isAuthor ||
          isClosed ||
          !survey.hide_results_until_voted;

        return (
          <div
            key={survey.id}
            className={`p-5 rounded-2xl border transition-all space-y-3.5 ${
              isClosed
                ? 'bg-slate-50/70 border-slate-200 opacity-90'
                : 'bg-white border-slate-200/80 shadow-xs hover:border-purple-200'
            }`}
          >
            {/* Poll Header */}
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {isClosed ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-200 px-2 py-0.5 rounded-full">
                        <Lock className="w-3 h-3" /> Poll Closed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Active Poll
                      </span>
                    )}

                    {survey.expires_at && !isClosed && (
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Closes {new Date(survey.expires_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 leading-snug pt-1">
                    {survey.title}
                  </h4>
                </div>

                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                  </span>

                  {/* Author Poll Close Action */}
                  {isAuthor && !isClosed && (
                    <button
                      type="button"
                      disabled={isClosingThis}
                      onClick={() => handleClosePoll(survey.id)}
                      className="text-[10px] font-semibold text-rose-600 hover:text-rose-800 hover:underline cursor-pointer flex items-center gap-1 pt-0.5"
                      title="Manually end voting for this poll"
                    >
                      {isClosingThis && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                      Close Poll
                    </button>
                  )}
                </div>
              </div>

              {survey.description && (
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {survey.description}
                </p>
              )}
            </div>

            {/* Options List */}
            <div className="space-y-2">
              {Array.isArray(survey.options) &&
                survey.options.map((option, idx) => {
                  const optionVotes = counts[idx] || 0;
                  const percentage = totalVotes > 0 ? Math.round((optionVotes / totalVotes) * 100) : 0;
                  const isSelectedByMe = votedOptionIndex === idx;

                  // MODE A: In results view (has voted, or closed, or results visible, and not in active "change vote" selection)
                  if (shouldShowResults && !isChanging) {
                    return (
                      <div
                        key={idx}
                        className={`relative overflow-hidden rounded-xl border p-3 transition-all ${
                          isSelectedByMe
                            ? 'border-purple-400 bg-purple-50/60 shadow-xs'
                            : 'border-slate-200 bg-slate-50/50'
                        }`}
                      >
                        {/* Dynamic Percentage Fill Bar (YouTube style) */}
                        <div
                          className={`absolute inset-y-0 left-0 transition-all duration-700 ${
                            isSelectedByMe ? 'bg-purple-200/60' : 'bg-slate-200/50'
                          }`}
                          style={{ width: `${percentage}%` }}
                        />

                        <div className="relative flex items-center justify-between text-xs z-10">
                          <span className={`font-semibold flex items-center gap-2 ${
                            isSelectedByMe ? 'text-purple-950 font-bold' : 'text-slate-800'
                          }`}>
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] flex-shrink-0 ${
                                isSelectedByMe
                                  ? 'bg-purple-600 text-white font-bold'
                                  : 'border border-slate-300 text-slate-400'
                              }`}
                            >
                              {isSelectedByMe ? '✓' : idx + 1}
                            </span>
                            <span>{option.text || option}</span>
                          </span>

                          <span className="font-bold text-slate-700 text-[11px] whitespace-nowrap ml-2">
                            {percentage}% ({optionVotes})
                          </span>
                        </div>
                      </div>
                    );
                  }

                  // MODE B: Selectable voting options (before voting OR when actively clicking "Change Vote")
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isSubmittingThis || isClosed}
                      onClick={() => handleVoteOrChange(survey, idx)}
                      className={`w-full text-left p-3 rounded-xl border transition-all text-xs font-semibold flex items-center justify-between group cursor-pointer disabled:opacity-50 ${
                        isSelectedByMe
                          ? 'border-purple-500 bg-purple-50 text-purple-950 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-purple-300 hover:bg-purple-50/30 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                            isSelectedByMe
                              ? 'border-purple-600 bg-purple-600 text-white'
                              : 'border-slate-300 group-hover:border-purple-400'
                          }`}
                        >
                          {isSelectedByMe && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <span>{option.text || option}</span>
                      </div>

                      <span className="text-[11px] text-purple-600 opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                        {isChanging ? 'Switch to this option' : 'Select'}
                      </span>
                    </button>
                  );
                })}
            </div>

            {/* Poll Footer & Vote Actions */}
            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/60">
              <span className="text-[11px] text-slate-400">
                {survey.constituency ? `Constituency: ${survey.constituency}` : 'Ward Poll'}
              </span>

              {/* Status and Change Vote Interactions */}
              <div className="flex items-center gap-3">
                {hasVoted && !isClosed && (
                  <>
                    {isChanging ? (
                      <button
                        type="button"
                        onClick={() => setIsChangingVote((prev) => ({ ...prev, [survey.id]: false }))}
                        className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsChangingVote((prev) => ({ ...prev, [survey.id]: true }))}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                        title="Change your selected poll choice"
                      >
                        <RotateCcw className="w-3 h-3 text-purple-600" />
                        <span>Change Vote</span>
                      </button>
                    )}
                  </>
                )}

                {hasVoted && (
                  <span className="text-emerald-700 font-semibold text-[11px] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Your vote is counted</span>
                  </span>
                )}

                {!hasVoted && !isClosed && isCitizen && (
                  <span className="text-purple-600 font-semibold text-[11px]">
                    Select an option to vote
                  </span>
                )}

                {isClosed && (
                  <span className="text-slate-500 font-medium text-[11px]">
                    Final Results Recorded
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
