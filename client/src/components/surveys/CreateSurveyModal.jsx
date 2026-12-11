import React, { useState } from 'react';
import { X, Plus, Trash2, Loader2, BarChart2, Calendar } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import Alert from '../common/Alert';

export default function CreateSurveyModal({ isOpen, onClose, onCreated, constituency }) {
  const { user, profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [targetDate, setTargetDate] = useState(() => {
    // Default to 7 days from now
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [hideResultsUntilVoted, setHideResultsUntilVoted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleAddOption = () => {
    if (options.length < 6) {
      setOptions([...options, '']);
    }
  };

  const handleRemoveOption = (index) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const handleOptionChange = (index, value) => {
    const updated = [...options];
    updated[index] = value;
    setOptions(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Poll question / title is required.');
      return;
    }

    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (cleanOptions.length < 2) {
      setError('Please provide at least two valid options for the poll.');
      return;
    }

    if (!isSupabaseConfigured || !user) {
      setError('Supabase is not configured.');
      return;
    }

    setLoading(true);
    try {
      const optionsPayload = cleanOptions.map((text, idx) => ({ id: idx, text }));
      const expiryIso = targetDate ? new Date(`${targetDate}T23:59:59Z`).toISOString() : null;

      const payload = {
        author_id: user.id,
        constituency: constituency || profile?.constituency || 'Ward Region',
        title: title.trim(),
        description: description.trim() || null,
        options: optionsPayload,
        is_active: true,
        expires_at: expiryIso,
        hide_results_until_voted: hideResultsUntilVoted,
      };

      if (profile?.department_id) {
        payload.department_id = profile.department_id;
      }

      const { data, error: insertError } = await supabase
        .from('surveys')
        .insert([payload])
        .select('*')
        .single();

      if (insertError) throw insertError;
      if (!data) throw new Error('The survey was not returned by the database.');

      if (onCreated) onCreated(data);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to publish survey.');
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
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
              <BarChart2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Create Constituency Poll / Survey
              </h3>
              <p className="text-[11px] text-slate-500">
                Jurisdiction: {constituency || profile?.constituency || 'General Ward'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-4 text-xs">
          {error && <Alert type="error" message={error} />}

          {/* Question / Title */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">
              Poll Question / Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Should the municipal park install night solar floodlights?"
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-xs"
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="block font-semibold text-slate-700">
              Description / Context (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide background context or budget estimates for constituents…"
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-xs placeholder-slate-400"
            />
          </div>

          {/* Poll Options */}
          <div className="space-y-2">
            <label className="block font-semibold text-slate-700">
              Poll Options (2 to 6 choices) <span className="text-rose-500">*</span>
            </label>
            <div className="space-y-2">
              {options.map((option, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-6 text-center font-bold text-slate-400 text-xs">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => handleOptionChange(idx, e.target.value)}
                    placeholder={`Option ${idx + 1}`}
                    className="flex-1 p-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-xs"
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                      title="Remove option"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {options.length < 6 && (
              <button
                type="button"
                onClick={handleAddOption}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors cursor-pointer mt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Option</span>
              </button>
            )}
          </div>

          {/* Deadline & Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="block font-semibold text-slate-700 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Closing Deadline Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-500 text-xs bg-white"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-4 sm:pt-6">
              <input
                id="hide-results-checkbox"
                type="checkbox"
                checked={hideResultsUntilVoted}
                onChange={(e) => setHideResultsUntilVoted(e.target.checked)}
                className="rounded text-purple-600 focus:ring-purple-500 cursor-pointer"
              />
              <label htmlFor="hide-results-checkbox" className="text-slate-600 cursor-pointer select-none">
                Hide results until citizen votes
              </label>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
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
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-bold text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Publish Interactive Poll</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
