import React from 'react';
import {
  X,
  AlertTriangle,
  FileText,
  BarChart2,
  Bell,
  Building2,
  Calendar,
  MapPin,
  Tag,
  ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolvePublicProjectMediaUrl } from '../../lib/media';

export default function MarqueeItemModal({ isOpen, onClose, item }) {
  if (!isOpen || !item) return null;

  const getTypeBadge = () => {
    switch (item.type) {
      case 'emergency':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
            Emergency Notice
          </span>
        );
      case 'poll':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
            <BarChart2 className="w-3.5 h-3.5 text-purple-600" />
            Active Survey / Poll
          </span>
        );
      case 'project':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <Building2 className="w-3.5 h-3.5 text-emerald-600" />
            Sanctioned Development Project
          </span>
        );
      case 'complaint':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
            <FileText className="w-3.5 h-3.5 text-amber-600" />
            Reported Public Issue
          </span>
        );
      case 'scheme':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
            <Bell className="w-3.5 h-3.5 text-blue-600" />
            Official Bulletin / Scheme
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-8 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-2">
            {getTypeBadge()}
            <h3 className="text-xl font-bold text-slate-900 leading-snug">
              {item.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="py-5 space-y-4 text-sm text-slate-700">
          {item.type === 'project' && (() => {
            const rawPaths = Array.isArray(item.media_paths) && item.media_paths.length > 0
              ? item.media_paths
              : item.project_image_url
              ? [item.project_image_url]
              : [];
            const photoUrls = rawPaths
              .filter((p) => !/\.(mp4|webm)(\?|$)/i.test(p))
              .map((p) => resolvePublicProjectMediaUrl(p))
              .filter(Boolean);
            if (photoUrls.length === 0) return null;
            return (
              <div className={`grid gap-2 ${photoUrls.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {photoUrls.slice(0, 4).map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="block rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img src={url} alt={item.title} className="w-full h-36 object-cover hover:opacity-95 transition-opacity" />
                  </a>
                ))}
              </div>
            );
          })()}

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 leading-relaxed text-slate-800">
            {item.description || item.content || 'No additional summary text provided for this update.'}
          </div>

          {/* Meta details grid */}
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            {item.constituency && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Locality</div>
                  <div className="font-semibold text-slate-800">{item.constituency}</div>
                </div>
              </div>
            )}

            {item.category && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <Tag className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Category</div>
                  <div className="font-semibold text-slate-800">{item.category}</div>
                </div>
              </div>
            )}

            {item.date && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <Calendar className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Posted</div>
                  <div className="font-semibold text-slate-800">{item.date}</div>
                </div>
              </div>
            )}

            {item.status && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Status</div>
                  <div className="font-semibold text-slate-800 capitalize">{item.status}</div>
                </div>
              </div>
            )}
          </div>

          {/* Poll Options preview if it's a poll */}
          {item.type === 'poll' && Array.isArray(item.options) && item.options.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="text-xs font-bold text-slate-900">Current Poll Options:</div>
              <div className="space-y-1.5">
                {item.options.map((opt, i) => (
                  <div
                    key={opt.id ?? i}
                    className="p-2.5 rounded-xl bg-purple-50/60 border border-purple-200/70 text-xs text-purple-900 font-medium flex items-center justify-between"
                  >
                    <span>{opt.text}</span>
                    <span className="text-[11px] text-purple-600 font-bold">Option {i + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            Close
          </button>

          <Link
            to={
              item.type === 'poll'
                ? '/citizen/dashboard'
                : item.type === 'complaint'
                ? '/citizen/dashboard'
                : '/sign-in'
            }
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors cursor-pointer"
          >
            <span>{item.type === 'poll' ? 'Participate in Poll' : 'View Full Context'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
