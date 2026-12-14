import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  MapPin,
  Navigation,
  Map as MapIcon,
  Search,
  Camera,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { JURISDICTIONS, ROLES, CONSTITUENCY_COORDINATES, getWardsForConstituency } from '../../lib/constants';
import { triggerExternalComplaintNotification } from '../../lib/notifications';
import Alert from '../common/Alert';
import { removePrivateMedia, uploadPrivateMedia, validateMediaFile } from '../../lib/media';

// Civic complaint categories mapped to respective municipal department codes
const COMPLAINT_CATEGORIES = [
  { value: 'Roads & Footpaths', label: 'Roads & Footpaths (PWD)', deptCode: 'PWD' },
  { value: 'Water Supply & Drainage', label: 'Water Supply & Drainage', deptCode: 'WATER' },
  { value: 'Sanitation & Waste Management', label: 'Sanitation & Waste Management', deptCode: 'MUNICIPAL' },
  { value: 'Electricity & Street Lighting', label: 'Electricity & Street Lighting', deptCode: 'POWER' },
  { value: 'Public Health & Hygiene', label: 'Public Health & Hygiene', deptCode: 'HEALTH' },
  { value: 'Education & School Infrastructure', label: 'Education & School Infrastructure', deptCode: 'EDUCATION' },
  { value: 'Other Civic Grievance', label: 'Other Civic Grievance', deptCode: null },
];

export default function LodgeComplaintModal({ isOpen, onClose, onSuccess }) {
  const { user, profile } = useAuth();

  const allDistricts = JURISDICTIONS.flatMap((j) =>
    j.districts.map((d) => ({
      ...d,
      state: j.state,
    }))
  );

  const distObj = allDistricts.find(
    (d) => d.name.toLowerCase() === (profile?.district || '').toLowerCase()
  ) || allDistricts[0];

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    district: profile?.district || distObj?.name || 'Lucknow',
    constituency: profile?.constituency || (distObj?.constituencies?.[0] ?? ''),
    ward: profile?.ward || '',
    locality: profile?.locality || '',
    landmark: '',
    formatted_address: '',
    latitude: null,
    longitude: null,
  });

  const [isEmergency, setIsEmergency] = useState(false);

  // Multiple photo / video attachments
  const [attachments, setAttachments] = useState([]); // [{ id, file, previewUrl, type }]
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [searchingLocation, setSearchingLocation] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [submittedData, setSubmittedData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  // Location picker map state
  const [showPickerMap, setShowPickerMap] = useState(false);
  const pickerMapRef = useRef(null);
  const pickerMapInstanceRef = useRef(null);
  const pickerMarkerRef = useRef(null);

  // Reverse geocode helper via OpenStreetMap Nominatim
  const reverseGeocode = async (lat, lng) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) throw new Error('Reverse geocoding failed');
      const data = await res.json();
      return data?.display_name || `Pinned location (${lat}, ${lng})`;
    } catch {
      return `Pinned location (${lat}, ${lng})`;
    }
  };

  // Debounced location autocomplete search
  useEffect(() => {
    const query = locationSearch.trim();
    if (!query || query.length < 3 || !showSuggestions) {
      return;
    }

    const timer = setTimeout(async () => {
      setSearchingLocation(true);
      try {
        const searchHint = formData.district ? `${query}, ${formData.district}` : query;
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&countrycodes=in&q=${encodeURIComponent(searchHint)}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!res.ok) throw new Error('Geocoding unavailable');
        const results = await res.json();
        setLocationSuggestions(Array.isArray(results) ? results : []);
      } catch {
        setLocationSuggestions([]);
      } finally {
        setSearchingLocation(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [locationSearch, formData.district, showSuggestions]);

  const hasUnsavedChanges = Boolean(
    !submittedData &&
      (formData.title.trim() ||
        formData.description.trim() ||
        formData.category ||
        formData.landmark.trim() ||
        formData.formatted_address.trim() ||
        formData.latitude !== null ||
        attachments.length > 0 ||
        isEmergency)
  );

  const handleAttemptBack = () => {
    if (submitting) return;
    if (hasUnsavedChanges) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onClose();
  };

  const handleConfirmDiscard = () => {
    setConfirmDiscard(false);
    onClose();
  };

  // Handle ESC key to close modal (with unsaved changes check)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        if (hasUnsavedChanges) {
          setConfirmDiscard(true);
        } else {
          setConfirmDiscard(false);
          onClose();
        }
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, submitting, hasUnsavedChanges]);

  // Initialize/destroy location picker map
  useEffect(() => {
    if (!showPickerMap || !pickerMapRef.current) return;

    const fallbackCenter = CONSTITUENCY_COORDINATES[formData.constituency] || [26.8467, 80.9462];
    const defaultLat = formData.latitude || fallbackCenter[0];
    const defaultLng = formData.longitude || fallbackCenter[1];

    if (!pickerMapInstanceRef.current) {
      const map = L.map(pickerMapRef.current, {
        center: [defaultLat, defaultLng],
        zoom: formData.latitude ? 16 : 13,
        zoomControl: true,
        attributionControl: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      const marker = L.marker([defaultLat, defaultLng], { draggable: true }).addTo(map);
      marker.bindPopup('Drag or click map to adjust exact location').openPopup();

      const applyCoordinates = async (lat, lng) => {
        const roundedLat = parseFloat(lat.toFixed(6));
        const roundedLng = parseFloat(lng.toFixed(6));
        setFormData((prev) => ({
          ...prev,
          latitude: roundedLat,
          longitude: roundedLng,
        }));
        setLocationConfirmed(true);
        setErrors((prev) => ({ ...prev, location: null, landmark: null }));
        setLocationNotice(`Pin set at ${roundedLat}, ${roundedLng} — fetching address…`);

        const address = await reverseGeocode(roundedLat, roundedLng);
        setFormData((prev) => ({
          ...prev,
          latitude: roundedLat,
          longitude: roundedLng,
          formatted_address: address,
          landmark: prev.landmark || address.split(',').slice(0, 2).join(', '),
        }));
        setLocationNotice(`Confirmed: ${address}`);
      };

      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng();
        applyCoordinates(lat, lng);
      });

      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([parseFloat(lat.toFixed(6)), parseFloat(lng.toFixed(6))]);
        applyCoordinates(lat, lng);
      });

      pickerMarkerRef.current = marker;
      pickerMapInstanceRef.current = map;

      setTimeout(() => map.invalidateSize(), 120);
    }

    return () => {
      if (pickerMapInstanceRef.current) {
        pickerMapInstanceRef.current.remove();
        pickerMapInstanceRef.current = null;
        pickerMarkerRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPickerMap]);

  // Keep open picker map centered when coordinates update from search or GPS
  useEffect(() => {
    if (pickerMapInstanceRef.current && pickerMarkerRef.current && formData.latitude && formData.longitude) {
      pickerMarkerRef.current.setLatLng([formData.latitude, formData.longitude]);
      pickerMapInstanceRef.current.setView([formData.latitude, formData.longitude], 16);
    }
  }, [formData.latitude, formData.longitude]);

  if (!isOpen) return null;

  const selectedDistrictObj = allDistricts.find(
    (d) => d.name.toLowerCase() === formData.district.toLowerCase()
  );
  const availableConstituencies = selectedDistrictObj?.constituencies || [];

  const handleDistrictChange = (e) => {
    const newDistrict = e.target.value;
    const targetDist = allDistricts.find((d) => d.name === newDistrict);
    const newConst = targetDist?.constituencies?.[0] || '';
    setFormData((prev) => ({
      ...prev,
      district: newDistrict,
      constituency: newConst,
    }));
    if (errors.district || errors.constituency) {
      setErrors((prev) => ({ ...prev, district: null, constituency: null }));
    }
  };

  const handleFilesSelected = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const remainingSlots = 5 - attachments.length;
    if (remainingSlots <= 0) {
      setErrors((prev) => ({ ...prev, attachment: 'Maximum 5 photos or videos can be attached per complaint.' }));
      e.target.value = '';
      return;
    }

    const nextItems = [];
    for (const file of selectedFiles.slice(0, remainingSlots)) {
      const validationError = validateMediaFile(file, 'complaint');
      if (validationError) {
        setErrors((prev) => ({ ...prev, attachment: `${file.name}: ${validationError}` }));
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
      setAttachments((prev) => [...prev, ...nextItems]);
      setErrors((prev) => ({ ...prev, attachment: null }));
    }
    e.target.value = '';
  };

  const removeAttachment = (attachmentId) => {
    setAttachments((prev) => {
      const target = prev.find((item) => item.id === attachmentId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== attachmentId);
    });
  };

  const clearAllAttachments = () => {
    attachments.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setAttachments([]);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleSelectSuggestion = (suggestion) => {
    const lat = parseFloat(Number(suggestion.lat).toFixed(6));
    const lng = parseFloat(Number(suggestion.lon).toFixed(6));
    const formatted = suggestion.display_name || `${lat}, ${lng}`;
    const shortLandmark = formatted.split(',').slice(0, 2).join(', ').trim();

    setFormData((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      formatted_address: formatted,
      landmark: prev.landmark.trim() || shortLandmark,
    }));
    setLocationSearch(formatted);
    setShowSuggestions(false);
    setLocationSuggestions([]);
    setLocationConfirmed(true);
    setShowPickerMap(true);
    setLocationNotice(`Selected: ${formatted}`);
    setErrors((prev) => ({ ...prev, location: null, landmark: null }));
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setErrors((prev) => ({ ...prev, location: 'Geolocation is not supported by your browser. Please search or pick on the map.' }));
      setShowPickerMap(true);
      return;
    }
    setDetectingLocation(true);
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));
        setShowPickerMap(true);
        setLocationConfirmed(true);
        setFormData((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
        }));
        setLocationNotice(`GPS coordinates detected (${lat}, ${lng}) — resolving address…`);

        const address = await reverseGeocode(lat, lng);
        setFormData((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          formatted_address: address,
          landmark: prev.landmark.trim() || address.split(',').slice(0, 2).join(', ').trim(),
        }));
        setLocationSearch(address);
        setLocationNotice(`Confirmed GPS location: ${address}`);
        setErrors((prev) => ({ ...prev, location: null, landmark: null }));
        setDetectingLocation(false);
      },
      (err) => {
        console.warn('Geolocation failed:', err.message);
        setShowPickerMap(true);
        setLocationNotice('Location permission denied or unavailable. Please search for your address or click on the map below.');
        setDetectingLocation(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const validate = () => {
    const newErrors = {};

    const trimmedTitle = formData.title.trim();
    if (!trimmedTitle) {
      newErrors.title = 'Complaint title is required.';
    } else if (trimmedTitle.length < 5) {
      newErrors.title = 'Title must be at least 5 characters long.';
    } else if (trimmedTitle.length > 120) {
      newErrors.title = 'Title cannot exceed 120 characters.';
    }

    if (!formData.category) {
      newErrors.category = 'Please select a complaint category.';
    }

    const trimmedDesc = formData.description.trim();
    if (!trimmedDesc) {
      newErrors.description = 'Complaint description is required.';
    } else if (trimmedDesc.length < 15) {
      newErrors.description = 'Please describe the issue in at least 15 characters.';
    } else if (trimmedDesc.length > 2000) {
      newErrors.description = 'Description cannot exceed 2000 characters.';
    }

    if (!formData.district.trim()) {
      newErrors.district = 'District is required.';
    }

    if (!formData.constituency.trim()) {
      newErrors.constituency = 'Constituency / Assembly ward is required.';
    }

    const hasValidCoords =
      Number.isFinite(Number(formData.latitude)) &&
      Number.isFinite(Number(formData.longitude)) &&
      (Number(formData.latitude) !== 0 || Number(formData.longitude) !== 0);

    if (!hasValidCoords || !locationConfirmed) {
      newErrors.location = 'Please select a suggested location, use GPS, or drop/adjust the pin on the map to confirm coordinates.';
    }

    const trimmedLandmark = (formData.landmark || formData.formatted_address || '').trim();
    if (!trimmedLandmark) {
      newErrors.landmark = 'Landmark or formatted address is required.';
    } else if (trimmedLandmark.length < 3) {
      newErrors.landmark = 'Landmark must be at least 3 characters.';
    }

    if (!user) {
      newErrors.auth = 'You must be signed in to submit a complaint.';
    } else if (profile?.role && profile.role !== ROLES.CITIZEN) {
      newErrors.auth = 'Only registered citizens can lodge complaints.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);

    if (!validate()) return;

    if (!isSupabaseConfigured) {
      setServerError('Supabase is not configured. Please check your environment configuration.');
      return;
    }

    setSubmitting(true);
    const uploadedPaths = [];
    try {
      // 1. Resolve department_id
      const selectedCat = COMPLAINT_CATEGORIES.find((c) => c.value === formData.category);
      let matchedDeptId = null;

      if (selectedCat?.deptCode) {
        const { data: deptRows, error: deptError } = await supabase
          .from('departments')
          .select('id, code')
          .eq('code', selectedCat.deptCode)
          .maybeSingle();
        if (deptError) throw deptError;
        if (deptRows?.id) matchedDeptId = deptRows.id;
      }

      // 2. Upload all attached photos/videos into private bucket
      const complaintId = crypto.randomUUID();
      for (const item of attachments) {
        const path = await uploadPrivateMedia(
          'complaint-attachments',
          item.file,
          'complaint',
          `${user.id}/${complaintId}`
        );
        uploadedPaths.push(path);
      }

      // 3. Insert complaint record (initial priority is 'low' with 0 citizen supports)
      const effectiveLandmark = formData.landmark.trim() || formData.formatted_address.split(',').slice(0, 2).join(', ').trim();
      const insertPayload = {
        id: complaintId,
        citizen_id: user.id,
        title: formData.title.trim(),
        description: formData.description.trim(),
        category: formData.category,
        district: formData.district.trim(),
        constituency: formData.constituency.trim(),
        ward: formData.ward?.trim() || null,
        locality: formData.locality?.trim() || null,
        landmark: effectiveLandmark,
        formatted_address: (formData.formatted_address || effectiveLandmark).trim(),
        latitude: formData.latitude,
        longitude: formData.longitude,
        department_id: matchedDeptId,
        status: 'submitted',
        priority: 'low',
        support_count: 0,
        media_paths: uploadedPaths,
      };

      if (uploadedPaths.length > 0) {
        insertPayload.attachment_url = uploadedPaths[0];
      }

      const { data, error } = await supabase
        .from('complaints')
        .insert([insertPayload])
        .select('*, departments(name, code)')
        .single();

      if (error) throw error;
      if (!data) throw new Error('The complaint was not returned by the database. Refresh and verify before retrying.');
      const createdRecord = data;

      setSubmittedData(createdRecord);
      triggerExternalComplaintNotification(createdRecord.id);
      if (onSuccess && typeof onSuccess === 'function') {
        onSuccess(createdRecord);
      }
    } catch (err) {
      for (const path of uploadedPaths) {
        try {
          await removePrivateMedia('complaint-attachments', path);
        } catch {
          // Preserve the submission error; cleanup is best-effort.
        }
      }
      setServerError(err.message || 'An unexpected error occurred while submitting your complaint. Your form data has been preserved.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTrackingId = async () => {
    if (!submittedData?.tracking_id) return;
    try {
      await navigator.clipboard.writeText(submittedData.tracking_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleResetForAnother = () => {
    setSubmittedData(null);
    setServerError(null);
    setErrors({});
    clearAllAttachments();
    setShowPickerMap(false);
    setLocationNotice(null);
    setLocationSearch('');
    setLocationSuggestions([]);
    setShowSuggestions(false);
    setLocationConfirmed(false);
    setFormData((prev) => ({
      title: '',
      description: '',
      category: '',
      district: prev.district,
      constituency: prev.constituency,
      landmark: '',
      formatted_address: '',
      latitude: null,
      longitude: null,
    }));
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4">
      <div
        className="relative bg-white rounded-3xl shadow-xl border border-slate-200 max-w-xl w-full p-5 sm:p-7 animate-in fade-in zoom-in-95 duration-150 my-4 sm:my-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lodge-complaint-title"
      >
        {/* Top Page Header with Back Navigation */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={handleAttemptBack}
              disabled={submitting}
              className="mt-0.5 w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Go back"
              title="Back to Citizen Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="space-y-0.5">
              <h3 id="lodge-complaint-title" className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                {submittedData ? 'Grievance Registered' : 'Lodge a Complaint'}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {submittedData
                  ? 'Your issue has been logged into the municipal tracking system.'
                  : 'Report a public issue in your area and help us improve your community.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAttemptBack}
            disabled={submitting}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer flex-shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unsaved Changes Confirmation Banner */}
        {confirmDiscard && !submittedData && (
          <div className="mt-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
            <p className="text-xs font-medium text-amber-900">
              You have unsaved complaint details. Discard changes and go back?
            </p>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
              >
                Discard &amp; Go Back
              </button>
            </div>
          </div>
        )}

        {/* Modal Body */}
        {submittedData ? (
          <div className="py-6 space-y-5">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-emerald-950">
                Complaint Lodged Successfully
              </h4>
              <p className="text-xs text-emerald-800">
                A confirmation has been recorded and an in-app notification dispatched.
              </p>
            </div>

            {/* Tracking ID Card */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Official Tracking Reference
              </span>
              <div className="flex items-center justify-between gap-3 p-3 bg-white rounded-xl border border-slate-200">
                <span className="font-mono text-base font-extrabold text-blue-700 tracking-wider">
                  {submittedData.tracking_id || 'JS-RECORD-SAVED'}
                </span>
                <button
                  type="button"
                  onClick={handleCopyTrackingId}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-600 hover:bg-blue-50 border border-blue-200 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy ID</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={handleResetForAnother}
                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer"
              >
                Lodge Another Grievance
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
              >
                View in My Complaints
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4" noValidate>
            {serverError && <Alert type="error" message={serverError} onClose={() => setServerError(null)} />}
            {errors.auth && <Alert type="error" message={errors.auth} />}

            {/* Title */}
            <div className="space-y-1">
              <label htmlFor="complaint-title" className="block text-xs font-semibold text-slate-700">
                Grievance Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="complaint-title"
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Deep pothole on Ring Road near Ward 14"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.title && <p className="text-[11px] text-rose-500">{errors.title}</p>}
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label htmlFor="complaint-category" className="block text-xs font-semibold text-slate-700">
                Department Category <span className="text-rose-500">*</span>
              </label>
              <select
                id="complaint-category"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="">Select Category</option>
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
              {errors.category && <p className="text-[11px] text-rose-500">{errors.category}</p>}
            </div>

            {/* Emergency Hazard Toggle */}
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5">
              <input
                id="emergency-hazard-checkbox"
                type="checkbox"
                checked={isEmergency || formData.category === 'Disaster & Hazard'}
                onChange={(e) => setIsEmergency(e.target.checked)}
                className="mt-0.5 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
              />
              <label htmlFor="emergency-hazard-checkbox" className="text-xs text-slate-700 cursor-pointer select-none">
                <span className="font-bold text-rose-600">Urgent Public Safety Hazard</span>
                <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
                  Check if this involves immediate peril (open high-voltage wire, gas leak, active road collapse).
                </p>
              </label>
            </div>

            {/* District & Constituency */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="complaint-district" className="block text-xs font-semibold text-slate-700">
                  District <span className="text-rose-500">*</span>
                </label>
                <select
                  id="complaint-district"
                  value={formData.district}
                  onChange={handleDistrictChange}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  {allDistricts.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="complaint-constituency" className="block text-xs font-semibold text-slate-700">
                  Assembly Constituency <span className="text-rose-500">*</span>
                </label>
                <select
                  id="complaint-constituency"
                  value={formData.constituency}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      constituency: e.target.value,
                      ward: '',
                      locality: '',
                    })
                  }
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  {availableConstituencies.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Ward & Locality for Constituencies like Hubli-Dharwad */}
            {getWardsForConstituency(formData.constituency).length > 0 && (() => {
              const wards = getWardsForConstituency(formData.constituency);
              const selectedWardObj = wards.find((w) => w.ward === formData.ward);
              const localities = selectedWardObj?.localities || [];
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="complaint-ward" className="block text-xs font-semibold text-slate-700">
                      Ward
                    </label>
                    <select
                      id="complaint-ward"
                      value={formData.ward}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          ward: e.target.value,
                          locality: '',
                        })
                      }
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="">Select Ward</option>
                      {wards.map((w) => (
                        <option key={w.ward} value={w.ward}>
                          {w.ward}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="complaint-locality" className="block text-xs font-semibold text-slate-700">
                      Locality / Area
                    </label>
                    <select
                      id="complaint-locality"
                      value={formData.locality}
                      onChange={(e) => {
                        const loc = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          locality: loc,
                        }));
                        if (loc) setLocationSearch(`${loc}, ${formData.constituency}`);
                      }}
                      disabled={!formData.ward}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer disabled:bg-slate-50"
                    >
                      <option value="">Select Locality</option>
                      {localities.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })()}

            {/* Location Search, Autocomplete & Interactive Map Picker */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="complaint-location-search" className="block text-xs font-semibold text-slate-700">
                  Issue Location (Search, GPS, or Pin on Map) <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={detectingLocation}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{detectingLocation ? 'Detecting GPS…' : 'Use Current Location'}</span>
                  </button>
                  <span className="text-slate-300 text-xs">|</span>
                  <button
                    type="button"
                    onClick={() => setShowPickerMap((v) => !v)}
                    className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MapIcon className="w-3 h-3" />
                    <span>{showPickerMap ? 'Hide Map' : 'Adjust Pin on Map'}</span>
                  </button>
                </div>
              </div>

              {/* Autocomplete Search Box */}
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  {searchingLocation ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                </div>
                <input
                  id="complaint-location-search"
                  type="text"
                  value={locationSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLocationSearch(val);
                    setShowSuggestions(true);
                    if (val.trim().length < 3) setLocationSuggestions([]);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search street, area, or landmark for automatic suggestions…"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                {/* Autocomplete Suggestions Dropdown */}
                {showSuggestions && locationSuggestions.length > 0 && (
                  <ul className="absolute z-30 left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                    {locationSuggestions.map((s) => (
                      <li key={s.place_id}>
                        <button
                          type="button"
                          onClick={() => handleSelectSuggestion(s)}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors flex items-start gap-2 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span className="text-[11px] text-slate-700 leading-snug">{s.display_name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Landmark / Street Detail Input */}
              <div className="relative rounded-xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                <input
                  id="complaint-landmark"
                  type="text"
                  required
                  value={formData.landmark}
                  onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                  placeholder="Specific landmark (e.g. In front of Primary Health Center, Gate 2)"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Interactive map preview */}
              {showPickerMap && (
                <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 shadow-xs bg-white">
                  <div className="px-2.5 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3 text-blue-500" />
                    <span>Click anywhere on the map or drag the pin to fine-tune the exact location.</span>
                  </div>
                  <div ref={pickerMapRef} style={{ height: '220px', width: '100%' }} />
                  {formData.latitude && formData.longitude && (
                    <div className="px-2.5 py-1.5 bg-emerald-50 border-t border-emerald-100 text-[11px] text-emerald-800 space-y-0.5">
                      <div className="font-mono font-semibold">
                        📍 Confirmed Pin: {formData.latitude}, {formData.longitude}
                      </div>
                      {formData.formatted_address && (
                        <div className="text-[10px] text-emerald-700 truncate">
                          {formData.formatted_address}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {locationNotice && !showPickerMap && (
                <p className="text-[11px] text-emerald-700 font-medium">{locationNotice}</p>
              )}
              {errors.location && <p className="text-[11px] text-rose-600 font-medium">{errors.location}</p>}
              {errors.landmark && <p className="text-[11px] text-rose-600">{errors.landmark}</p>}
            </div>

            {/* Description */}
            <div className="space-y-1">
              <label htmlFor="complaint-desc" className="block text-xs font-semibold text-slate-700">
                Detailed Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="complaint-desc"
                rows={3}
                required
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Explain the problem, how long it has persisted, and how it impacts residents…"
                className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.description && <p className="text-[11px] text-rose-500">{errors.description}</p>}
            </div>

            {/* Multi-Photo / Video Attachment (Camera + Gallery) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">
                  Site Photographs &amp; Evidence (Optional, up to 5)
                </label>
                <span className="text-[10px] text-slate-400">{attachments.length}/5 attached</span>
              </div>

              {/* Camera & Gallery Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={attachments.length >= 5 || submitting}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  disabled={attachments.length >= 5 || submitting}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Choose from Gallery</span>
                </button>
              </div>
              <p className="text-[10px] text-slate-400">
                Supports JPG, PNG, WEBP, MP4, WEBM (up to 20 MB each). Camera opens directly on supported mobile devices.
              </p>

              {/* Previews Grid */}
              {attachments.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                  {attachments.map((item) => (
                    <div
                      key={item.id}
                      className="relative group rounded-xl border border-slate-200 bg-slate-50 overflow-hidden"
                    >
                      {item.type === 'video' ? (
                        <video
                          src={item.previewUrl}
                          className="w-full h-24 object-cover bg-black"
                        />
                      ) : (
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="w-full h-24 object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => removeAttachment(item.id)}
                        className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white shadow-xs cursor-pointer"
                        title="Remove attachment"
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <div className="px-2 py-1 text-[10px] text-slate-600 truncate bg-white border-t border-slate-100">
                        {item.file.name}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Hidden Camera Input */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFilesSelected}
                className="hidden"
              />
              {/* Hidden Gallery Multi-File Input */}
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/png, image/jpeg, image/webp, video/mp4, video/webm"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
              {errors.attachment && <p className="text-[11px] text-rose-600">{errors.attachment}</p>}
            </div>

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleAttemptBack}
                disabled={submitting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Registering Grievance…</span>
                  </>
                ) : (
                  <span>Submit Grievance</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
