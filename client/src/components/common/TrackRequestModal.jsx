import React, { useState } from 'react';
import {
  X,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  MapPin,
  CalendarDays,
  ExternalLink,
  Phone,
  HelpCircle,
  Copy,
  Check,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useLanguage } from '../../context/LanguageContext';

const STATUS_DETAILS = {
  submitted: {
    label: 'Submitted',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
    meaning: 'Your request has been recorded in the central database.',
    nextStep: 'Automated routing to the respective municipal department within 24 hours.',
  },
  under_review: {
    label: 'Under Review',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    meaning: 'The municipal engineer or department desk is reviewing details and verifying jurisdiction.',
    nextStep: 'A field engineer or contractor will be scheduled for on-site inspection.',
  },
  in_progress: {
    label: 'In Progress / Field Work',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
    meaning: 'Active field repair, inspection, or administrative processing is underway.',
    nextStep: 'Quality check and closure report submission by the working supervisor.',
  },
  resolved: {
    label: 'Resolved / Closed',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    meaning: 'Work completed, inspected, and verified by departmental officials.',
    nextStep: 'Request completed. Citizen can provide satisfaction feedback or reopen if unresolved.',
  },
  rejected: {
    label: 'Rejected / Out of Scope',
    color: 'bg-rose-50 text-rose-700 border-rose-200',
    meaning: 'Request could not be processed due to duplicate entry or private property limitation.',
    nextStep: 'Review the remarks provided or contact your local ward council desk for clarification.',
  },
};

export default function TrackRequestModal({ isOpen, onClose }) {
  const { t } = useLanguage();
  const [refInput, setRefInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleTrack = async (e) => {
    e.preventDefault();
    const query = refInput.trim();
    if (!query) {
      setErrorMsg('Please enter a valid request reference number.');
      return;
    }

    setSearching(true);
    setErrorMsg('');
    setResult(null);

    try {
      if (!isSupabaseConfigured) {
        // Mock fallback demo for student presentation
        await new Promise((r) => setTimeout(r, 600));
        setResult({
          reference_no: query.toUpperCase(),
          title: 'Pot-hole and waterlogging inspection near 4th Main Cross',
          category: 'Roads & Footpaths (PWD)',
          department: 'Public Works Department (PWD)',
          constituency: 'Ward 12, Central Zone',
          status: 'in_progress',
          created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date().toISOString(),
          officer: 'Assistant Executive Engineer (PWD)',
        });
        setSearching(false);
        return;
      }

      // Query database safely using tracking_id or uuid id
      let queryBuilder = supabase
        .from('complaints')
        .select('*, departments(name, code)');

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query);
      if (isUuid) {
        queryBuilder = queryBuilder.or(`tracking_id.ilike.%${query}%,id.eq.${query}`);
      } else {
        queryBuilder = queryBuilder.ilike('tracking_id', `%${query}%`);
      }

      const { data, error } = await queryBuilder.limit(1).maybeSingle();

      if (error) throw error;

      if (!data) {
        setErrorMsg(`No active request found matching "${query}". If you submitted this complaint, please ensure you are signed in to your account, or verify the tracking code.`);
      } else {
        setResult({
          reference_no: data.tracking_id || data.id.slice(0, 8).toUpperCase(),
          title: data.title,
          category: data.category || 'Civic Grievance',
          department: data.departments?.name || 'Municipal Operations',
          constituency: `${data.constituency || 'General'}, ${data.district || ''}`,
          status: data.status || 'submitted',
          created_at: data.created_at,
          updated_at: data.updated_at || data.created_at,
          officer: 'Assigned Departmental Team',
        });
      }
    } catch (err) {
      setErrorMsg('Could not fetch request details. Please try again or sign in to your dashboard.');
    } finally {
      setSearching(false);
    }
  };

  const statusInfo = result ? (STATUS_DETAILS[result.status] || STATUS_DETAILS.submitted) : null;

  const handleCopy = () => {
    if (!result?.reference_no) return;
    navigator.clipboard.writeText(result.reference_no);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Search className="w-5 h-5 text-blue-600" />
              {t.trackModalTitle}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{t.trackModalSubtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Input Box */}
        <div className="p-6 overflow-y-auto space-y-6">
          <form onSubmit={handleTrack} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
              {t.enterRefNumber}
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                  placeholder="e.g. CMP-2026-4891 or 8-digit code"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono uppercase placeholder:font-sans placeholder:normal-case shadow-xs"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-2"
              >
                {searching ? (
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>{t.trackBtn}</span>
              </button>
            </div>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </form>

          {/* Results Card */}
          {result && (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-900 bg-white px-2.5 py-1 rounded-md border border-slate-200">
                      {result.reference_no}
                    </span>
                    <button
                      onClick={handleCopy}
                      title="Copy reference number"
                      type="button"
                      className="text-slate-400 hover:text-slate-600 p-1 rounded"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-2">{result.title}</h4>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusInfo.color}`}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  {statusInfo.label}
                </span>
              </div>

              {/* Status Explanation & Next Steps */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                    What This Means
                  </span>
                  <p className="text-slate-700">{statusInfo.meaning}</p>
                </div>
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
                  <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider block mb-1">
                    {t.nextStepLabel}
                  </span>
                  <p className="text-blue-900">{statusInfo.nextStep}</p>
                </div>
              </div>

              {/* Department & Location Meta */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate">{result.department}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="truncate">{result.constituency}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{new Date(result.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          )}

          {/* Trust & Support Footer */}
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-3">
            <Phone className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">Need Help with Your Request?</span>
              <p className="text-amber-800 text-[11px]">{t.supportHelp}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
