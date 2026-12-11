import React from 'react';
import {
  X,
  Building2,
  MapPin,
  Calendar,
  IndianRupee,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react';
import { resolvePublicProjectMediaUrl } from '../../lib/media';

function isVideoPath(path) {
  if (!path || typeof path !== 'string') return false;
  return /\.(mp4|webm)(\?|$)/i.test(path) || path.includes('video/');
}

export default function ProjectDetailsModal({ isOpen, onClose, project }) {
  if (!isOpen || !project) return null;

  const rawPaths = [];
  if (Array.isArray(project.media_paths) && project.media_paths.length > 0) {
    rawPaths.push(...project.media_paths);
  } else {
    if (project.project_image_url) rawPaths.push(project.project_image_url);
    if (project.video_url) rawPaths.push(project.video_url);
  }

  const mediaUrls = rawPaths
    .map((p) => ({ path: p, url: resolvePublicProjectMediaUrl(p) }))
    .filter((m) => Boolean(m.url));

  const sanctionLabel =
    project.sanction_status === 'completed'
      ? 'Sanctioned & Completed'
      : project.sanction_status === 'in_progress'
      ? 'Sanctioned & Ongoing'
      : project.sanction_status === 'proposed'
      ? 'Proposed'
      : 'Sanctioned';

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-details-title"
    >
      <div className="relative bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 sm:p-7 animate-in fade-in zoom-in-95 duration-150 my-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                {sanctionLabel}
              </span>
              {project.category && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                  {project.category}
                </span>
              )}
            </div>
            <h3 id="project-details-title" className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {project.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Close project details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 pt-4 max-h-[70vh] overflow-y-auto pr-1">
          {/* Project Photographs Gallery */}
          {mediaUrls.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>Sanctioned Project Photographs ({mediaUrls.length})</span>
              </h4>
              <div className={`grid gap-2.5 ${mediaUrls.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                {mediaUrls.map((item) => (
                  <div key={item.path} className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100">
                    {isVideoPath(item.path) ? (
                      <video src={item.url} controls className="w-full h-48 object-cover bg-black" />
                    ) : (
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="block relative group">
                        <img
                          src={item.url}
                          alt={project.title}
                          className="w-full h-48 object-cover group-hover:opacity-95 transition-opacity"
                        />
                        <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-semibold gap-1.5 transition-opacity">
                          <ExternalLink className="w-4 h-4" /> View Full Photo
                        </div>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed">
            {project.description}
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/60">
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Location</div>
                <div className="font-semibold text-slate-800">
                  {[project.location_text, project.constituency, project.district].filter(Boolean).join(', ')}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/60">
              <Building2 className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Executing Department</div>
                <div className="font-semibold text-slate-800">
                  {project.departments?.name || 'Public Works / Municipal'}
                </div>
              </div>
            </div>

            {project.budget_inr ? (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                <IndianRupee className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">Sanctioned Budget</div>
                  <div className="font-semibold text-slate-800">
                    ₹{(Number(project.budget_inr) / 100000).toFixed(2)} Lakhs
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/60">
              <Calendar className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Timeline</div>
                <div className="font-semibold text-slate-800">
                  {project.start_date ? `Start: ${new Date(project.start_date).toLocaleDateString()}` : 'Sanctioned'}
                  {project.target_completion ? ` · Target: ${new Date(project.target_completion).toLocaleDateString()}` : ''}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 mt-5 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
