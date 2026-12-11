import React, { useState, useEffect } from 'react';
import { X, Loader2, FolderGit2, IndianRupee, Upload, Trash2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import Alert from '../common/Alert';
import { removePrivateMedia, uploadPrivateMedia, validateMediaFile } from '../../lib/media';

const PROJECT_CATEGORIES = [
  'Roads & Civic Infrastructure',
  'Water Distribution & Pipelines',
  'Sewerage & Urban Drainage',
  'Electrical Grid & Streetlights',
  'Public Health Facilities',
  'School & Educational Amenities',
  'Parks & Green Spaces',
  'Community Centers & Markets',
];

export default function CreateProjectModal({
  isOpen,
  onClose,
  onCreated,
  constituency,
  district,
}) {
  const { user, profile } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(PROJECT_CATEGORIES[0]);
  const [departmentId, setDepartmentId] = useState('');
  const [departments, setDepartments] = useState([]);
  const [budgetInr, setBudgetInr] = useState('');
  const [status, setStatus] = useState('planned');
  const [sanctionStatus, setSanctionStatus] = useState('sanctioned');
  const [startDate, setStartDate] = useState('');
  const [targetCompletion, setTargetCompletion] = useState('');
  const [projectLocation, setProjectLocation] = useState('');
  const [mediaItems, setMediaItems] = useState([]); // [{ id, file, previewUrl, type }]
  const mediaInputRef = React.useRef(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  // Load departments
  useEffect(() => {
    let mounted = true;
    async function fetchDepts() {
      if (!isSupabaseConfigured) return;
      try {
        const { data, error } = await supabase
          .from('departments')
          .select('id, name, code')
          .order('name');
        if (error) throw error;
        if (mounted && data) {
          setDepartments(data);
        }
      } catch (loadError) {
        console.error('Could not load departments for project form.', loadError);
      }
    }
    fetchDepts();
    return () => {
      mounted = false;
    };
  }, []);

  if (!isOpen) return null;

  function resetForm() {
    setTitle('');
    setDescription('');
    setCategory(PROJECT_CATEGORIES[0]);
    setBudgetInr('');
    setStatus('planned');
    setSanctionStatus('sanctioned');
    setStartDate('');
    setTargetCompletion('');
    setProjectLocation('');
    mediaItems.forEach((m) => {
      if (m.previewUrl) URL.revokeObjectURL(m.previewUrl);
    });
    setMediaItems([]);
    if (mediaInputRef.current) mediaInputRef.current.value = '';
    setError(null);
    setSuccess(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!title.trim() || title.trim().length < 5) {
      setError('Project title must be at least 5 characters.');
      return;
    }
    if (!description.trim() || description.trim().length < 15) {
      setError('Project description must be at least 15 characters.');
      return;
    }

    if (!isSupabaseConfigured || !user || !profile) {
      setError('Supabase is not configured or your account profile is unavailable.');
      return;
    }
    const targetConstituency = constituency || profile.constituency;
    const targetDistrict = district || profile.district;
    if (!targetConstituency || !targetDistrict || !departmentId) {
      setError('Your assigned constituency, district, and a responsible department are required.');
      return;
    }
    if (targetCompletion && startDate && targetCompletion < startDate) {
      setError('Expected completion date must be on or after the start date.');
      return;
    }

    setLoading(true);
    const uploadedPaths = [];
    try {
      const projectId = crypto.randomUUID();
      for (const item of mediaItems) {
        const path = await uploadPrivateMedia('project-media', item.file, 'project', `${user.id}/${projectId}`);
        uploadedPaths.push({ path, type: item.type });
      }

      const firstImage = uploadedPaths.find((p) => p.type === 'image')?.path || null;
      const firstVideo = uploadedPaths.find((p) => p.type === 'video')?.path || null;

      const insertPayload = {
        id: projectId,
        title: title.trim(),
        description: description.trim(),
        category,
        location_text: projectLocation.trim(),
        department_id: departmentId || null,
        district: targetDistrict,
        constituency: targetConstituency,
        budget_inr: budgetInr ? parseFloat(budgetInr) : 0,
        status,
        sanction_status: sanctionStatus,
        sanctioned_at: sanctionStatus !== 'proposed' ? new Date().toISOString() : null,
        start_date: startDate || null,
        target_completion: targetCompletion || null,
        project_image_url: firstImage,
        video_url: firstVideo,
        media_paths: uploadedPaths.map((p) => p.path),
      };

      const { data, error: insertError } = await supabase
        .from('public_projects')
        .insert([insertPayload])
        .select('*, departments(name, code)')
        .single();

      if (insertError) throw insertError;
      if (!data) throw new Error('The project was not returned by the database. Refresh and verify before retrying.');
      const created = data;

      setSuccess(true);
      if (onCreated) onCreated(created);

      setTimeout(() => {
        resetForm();
        onClose();
      }, 1200);
    } catch (err) {
      for (const item of uploadedPaths) {
        try { await removePrivateMedia('project-media', item.path); } catch { /* best-effort cleanup */ }
      }
      setError(err.message || 'Failed to create development project.');
    } finally {
      setLoading(false);
    }
  }

  function handleMediaChange(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    const remaining = 5 - mediaItems.length;
    if (remaining <= 0) {
      setError('Maximum 5 project photographs or videos can be attached.');
      event.target.value = '';
      return;
    }

    const nextItems = [];
    for (const file of files.slice(0, remaining)) {
      const validationError = validateMediaFile(file, 'project');
      if (validationError) {
        setError(`${file.name}: ${validationError}`);
        continue;
      }
      nextItems.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        type: file.type.startsWith('video/') ? 'video' : 'image',
      });
    }

    if (nextItems.length > 0) {
      setMediaItems((prev) => [...prev, ...nextItems]);
      setError(null);
    }
    event.target.value = '';
  }

  function removeMedia(id) {
    setMediaItems((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((m) => m.id !== id);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div
        className="relative bg-white rounded-3xl shadow-xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="proj-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <FolderGit2 className="w-4 h-4" />
            </div>
            <div>
              <h3 id="proj-modal-title" className="text-base font-bold text-slate-900">
                Register Constituency Development Project
              </h3>
              <p className="text-xs text-slate-500">
                Track civic capital works for {constituency || 'Constituency'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          {error && <Alert type="error" message={error} onClose={() => setError(null)} />}
          {success && (
            <Alert
              type="success"
              message="Public development project registered and added to constituency tracking."
            />
          )}

          {/* Title */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              Project Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Ring Road Overbridge &amp; Stormwater Drainage Upgrade"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Category & Department */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Infrastructure Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Executing Department <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="">Select a department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              Detailed Scope &amp; Deliverables <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline project objectives, contractor details, citizen benefits, and milestones…"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Budget & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Estimated Budget (INR)
              </label>
              <div className="relative rounded-xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <IndianRupee className="w-3.5 h-3.5" />
                </div>
                <input
                  type="number"
                  min="0"
                  step="10000"
                  value={budgetInr}
                  onChange={(e) => setBudgetInr(e.target.value)}
                  placeholder="5000000"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Sanction / Approval Status
              </label>
              <select
                value={sanctionStatus}
                onChange={(e) => setSanctionStatus(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="sanctioned">Sanctioned (Publicly Visible)</option>
                <option value="in_progress">Sanctioned &amp; Ongoing</option>
                <option value="completed">Sanctioned &amp; Completed</option>
                <option value="proposed">Proposed (Internal Review)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              Execution Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="planned">Planned / Sanctioned</option>
              <option value="in_progress">Ongoing</option>
              <option value="completed">Completed</option>
              <option value="delayed">Delayed</option>
            </select>
          </div>

          {/* Dates & Location */}
          <div className="space-y-1">
            <label htmlFor="project-location" className="block text-xs font-semibold text-slate-700">Project locality or landmark</label>
            <input
              id="project-location"
              type="text"
              maxLength={180}
              value={projectLocation}
              onChange={(e) => setProjectLocation(e.target.value)}
              placeholder="Locality or public site name"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Public Project Photographs (Optional, up to 5)
              </label>
              <span className="text-[10px] text-slate-400">{mediaItems.length}/5 selected</span>
            </div>
            <button
              type="button"
              onClick={() => mediaInputRef.current?.click()}
              disabled={mediaItems.length >= 5 || loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-3.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Upload className="h-4 w-4 text-blue-600" />
              <span>Add Project Photos or Videos (up to 50 MB each)</span>
            </button>
            {mediaItems.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {mediaItems.map((item) => (
                  <div key={item.id} className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                    {item.type === 'video' ? (
                      <video src={item.previewUrl} className="w-full h-20 bg-black object-cover" />
                    ) : (
                      <img src={item.previewUrl} alt={item.file.name} className="w-full h-20 object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removeMedia(item.id)}
                      aria-label="Remove project media"
                      className="absolute top-1 right-1 rounded-lg p-1 bg-rose-600/90 text-white hover:bg-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <input
              ref={mediaInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              multiple
              onChange={handleMediaChange}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Commencement Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Target Completion Date
              </label>
              <input
                type="date"
                value={targetCompletion}
                onChange={(e) => setTargetCompletion(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Registering…</span>
                </>
              ) : (
                <span>Register Public Project</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
