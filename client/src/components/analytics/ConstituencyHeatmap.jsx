import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Filter, MapPin, ZoomIn, ZoomOut, RotateCcw, Check } from 'lucide-react';
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES } from '../../lib/constants';

// Default constituency coordinates dictionary for realistic centering
const CONSTITUENCY_COORDINATES = {
  'Lucknow Central': [26.8467, 80.9462],
  'Lucknow Cantt': [26.8200, 80.9300],
  'Lucknow East': [26.8600, 80.9800],
  'Lucknow West': [26.8500, 80.8900],
  'Lucknow North': [26.8900, 80.9500],
  'Bakshi Kaa Talab': [27.0100, 80.9100],
  'Sarojini Nagar': [26.7400, 80.8600],
  'Noida': [28.5355, 77.3910],
  'Dadri': [28.5500, 77.5500],
  'Jewar': [28.1300, 77.5600],
  'Varanasi Cantt': [25.3200, 82.9800],
  'Varanasi North': [25.3400, 83.0100],
  'Varanasi South': [25.3000, 83.0000],
  'Shantinagar': [12.9600, 77.5900],
  'Shivajinagar': [12.9850, 77.6050],
  'BTM Layout': [12.9165, 77.6101],
  'Malleshwaram': [13.0055, 77.5692],
  'Mysuru Hub': [12.2958, 76.6394],
  'Krishnaraja': [12.2900, 76.6500],
  'Chamaraja': [12.3100, 76.6400],
  'Narasimharaja': [12.3300, 76.6600],
};

/**
 * Returns marker color:
 * - Resolved issues ALWAYS return GREEN (#10b981), regardless of prior priority.
 * - Otherwise returns color based on dynamic priority.
 */
function getMarkerColor(priority, status) {
  if (status === 'resolved') {
    return '#10b981'; // emerald-500
  }
  switch (priority) {
    case 'urgent':
      return '#e11d48'; // rose-600
    case 'high':
      return '#ea580c'; // orange-600
    case 'medium':
      return '#d97706'; // amber-600
    case 'low':
      return '#64748b'; // slate-500
    default:
      return '#64748b';
  }
}

export default function ConstituencyHeatmap({
  complaints = [],
  constituency = '',
  onSelectComplaint,
  privacyPrecision = 6,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  // Filters
  const [resolutionFilter, setResolutionFilter] = useState('all'); // 'all' | 'active' | 'resolved'
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const centerCoords = useMemo(() => {
    return CONSTITUENCY_COORDINATES[constituency] || [26.8467, 80.9462];
  }, [constituency]);

  // Compute filtered complaints with valid or derived coordinates
  const mappedPoints = useMemo(() => {
    return complaints
      .filter((c) => {
        // Resolution filter
        if (resolutionFilter === 'active' && c.status === 'resolved') return false;
        if (resolutionFilter === 'resolved' && c.status !== 'resolved') return false;

        const matchCat = !selectedCategory || c.category === selectedCategory;
        const matchPriority = !selectedPriority || c.priority === selectedPriority;
        const matchStatus = !selectedStatus || c.status === selectedStatus;
        const date = c.created_at ? new Date(c.created_at).toISOString().slice(0, 10) : '';
        const matchFrom = !dateFrom || (date && date >= dateFrom);
        const matchTo = !dateTo || (date && date <= dateTo);
        const lat = Number(c.latitude);
        const lng = Number(c.longitude);
        const hasCoordinates =
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          lat >= -90 &&
          lat <= 90 &&
          lng >= -180 &&
          lng <= 180 &&
          (lat !== 0 || lng !== 0);
        return matchCat && matchPriority && matchStatus && matchFrom && matchTo && hasCoordinates;
      })
      .map((c) => ({
        ...c,
        computedLat: Number(Number(c.latitude).toFixed(privacyPrecision)),
        computedLng: Number(Number(c.longitude).toFixed(privacyPrecision)),
      }));
  }, [
    complaints,
    resolutionFilter,
    selectedCategory,
    selectedPriority,
    selectedStatus,
    dateFrom,
    dateTo,
    privacyPrecision,
  ]);

  // Count active vs resolved within complaints
  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;
  const activeCount = complaints.filter((c) => c.status !== 'resolved').length;

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: centerCoords,
        zoom: 13,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
      }).addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      layerGroupRef.current = layerGroup;
      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView(centerCoords, 13);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, [centerCoords]);

  // Render individual interactive complaint markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    // Track duplicate coordinates so stacked complaints at the exact same spot remain individually clickable
    const coordSeen = new Map();

    mappedPoints.forEach((point) => {
      const isResolved = point.status === 'resolved';
      const color = getMarkerColor(point.priority, point.status);

      const coordKey = `${point.computedLat},${point.computedLng}`;
      const dupIndex = coordSeen.get(coordKey) || 0;
      coordSeen.set(coordKey, dupIndex + 1);

      let displayLat = point.computedLat;
      let displayLng = point.computedLng;
      if (dupIndex > 0) {
        const angle = dupIndex * 2.39996; // Golden angle spread (~137.5 deg)
        const radius = 0.00014 * Math.sqrt(dupIndex);
        displayLat = point.computedLat + radius * Math.cos(angle);
        displayLng = point.computedLng + radius * Math.sin(angle);
      }

      // Render custom styled pin markers
      const customIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        html: `
          <div style="
            background-color: ${color};
            width: ${isResolved ? '26px' : '24px'};
            height: ${isResolved ? '26px' : '24px'};
            border-radius: 50%;
            border: 2px solid white;
            box-shadow: 0 2px 8px rgba(0,0,0,0.35);
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: ${isResolved ? '12px' : '10px'};
            font-weight: 800;
            cursor: pointer;
          ">
            ${isResolved ? '✓' : point.priority === 'urgent' ? '!' : '•'}
          </div>
        `,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([displayLat, displayLng], { icon: customIcon });

      const popupContent = document.createElement('div');
      popupContent.className = 'p-1.5 space-y-1.5 font-sans text-xs';

      // Header: Badge & Status
      const badgeRow = document.createElement('div');
      badgeRow.className = 'flex items-center justify-between gap-1';

      const statusTag = document.createElement('span');
      if (isResolved) {
        statusTag.className =
          'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200';
        statusTag.textContent = '✓ RESOLVED';
      } else {
        statusTag.className = `px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
          point.priority === 'urgent'
            ? 'bg-rose-100 text-rose-800'
            : point.priority === 'high'
            ? 'bg-orange-100 text-orange-800'
            : point.priority === 'medium'
            ? 'bg-amber-100 text-amber-800'
            : 'bg-slate-100 text-slate-700'
        }`;
        statusTag.textContent = `${point.priority} Priority`;
      }
      badgeRow.appendChild(statusTag);

      const ticketRef = document.createElement('span');
      ticketRef.className = 'text-[10px] text-slate-500 font-mono font-bold';
      ticketRef.textContent = point.tracking_id || point.id.slice(0, 8);
      badgeRow.appendChild(ticketRef);

      popupContent.appendChild(badgeRow);

      // Title
      const popupTitle = document.createElement('p');
      popupTitle.className = 'font-bold text-slate-900 leading-tight pt-1';
      popupTitle.textContent = point.title || 'Public complaint';
      popupContent.appendChild(popupTitle);

      // Details (category, locality & support count)
      const popupDetails = document.createElement('p');
      popupDetails.className = 'text-[11px] text-slate-600';
      const supportText = typeof point.support_count === 'number' ? ` · ${point.support_count} supports` : '';
      popupDetails.textContent = `${point.category} · ${point.formatted_address || point.landmark || point.constituency || 'Ward'}${supportText}`;
      popupContent.appendChild(popupDetails);

      // Resolution notes if resolved
      if (isResolved && point.resolution_notes) {
        const resNote = document.createElement('div');
        resNote.className = 'p-2 rounded-lg bg-emerald-50 border border-emerald-100 text-[10px] text-emerald-900 leading-relaxed';
        resNote.textContent = `Resolution: ${point.resolution_notes.slice(0, 100)}`;
        popupContent.appendChild(resNote);
      }

      const btn = document.createElement('button');
      btn.innerText = 'View Issue Details';
      btn.className =
        'w-full mt-2 py-1.5 px-2 rounded-xl text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer text-center';
      btn.onclick = () => {
        if (onSelectComplaint) onSelectComplaint(point);
      };
      popupContent.appendChild(btn);

      marker.bindPopup(popupContent, { maxWidth: 280 });
      layerGroup.addLayer(marker);
    });
  }, [mappedPoints, onSelectComplaint]);

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();
  const handleResetView = () => mapInstanceRef.current?.setView(centerCoords, 13);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
      {/* Header & Controls */}
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-rose-600" />
            <span>Constituency Grievance Map &amp; Location Pins</span>
          </h3>
          <p className="text-xs text-slate-500">
            Every complaint is plotted as an individual interactive pin. Resolved complaints render in <strong>GREEN</strong>; active issues are color-coded by citizen-supported priority.
          </p>
        </div>

        {/* Resolution Tabs: All / Active / Resolved */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl text-xs font-semibold self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setResolutionFilter('all')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              resolutionFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Issues ({complaints.length})
          </button>
          <button
            type="button"
            onClick={() => setResolutionFilter('active')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              resolutionFilter === 'active'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active Only ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setResolutionFilter('resolved')}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
              resolutionFilter === 'resolved'
                ? 'bg-emerald-600 text-white shadow-xs font-bold'
                : 'text-emerald-700 hover:text-emerald-900'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            Resolved Only ({resolvedCount})
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="px-4 sm:px-5 py-3 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 text-slate-500 mr-1 font-semibold">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="">All Categories</option>
            {COMPLAINT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="">All Statuses</option>
            {Object.entries(COMPLAINT_STATUSES).map(([key, cfg]) => (
              <option key={key} value={key.toLowerCase()}>
                {cfg.label}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1 text-[10px] text-slate-500">
            From
            <input
              aria-label="Filter from date"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-1.5 py-1 bg-white"
            />
          </label>
          <label className="flex items-center gap-1 text-[10px] text-slate-500">
            To
            <input
              aria-label="Filter to date"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-1.5 py-1 bg-white"
            />
          </label>
        </div>
      </div>

      {/* Map Display */}
      <div className="relative w-full h-80 sm:h-96 bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Map Overlay Controls */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5 bg-white/95 backdrop-blur-xs p-1.5 rounded-2xl border border-slate-200 shadow-sm">
          <button
            type="button"
            onClick={handleZoomIn}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Recenter Map"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Legend */}
        <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur-xs px-3 py-2 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-3 text-[11px] text-slate-700">
          {/* RESOLVED GREEN MARKER */}
          <div className="flex items-center gap-1.5 font-bold text-emerald-800">
            <span className="w-3.5 h-3.5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px]">
              ✓
            </span>
            <span>Resolved</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
            <span>Urgent</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />
            <span>High</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>Medium</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
            <span>Low</span>
          </div>
          <span className="text-slate-300">|</span>
          <span className="font-bold text-slate-900">{mappedPoints.length} Pins Displayed</span>
        </div>
      </div>
    </div>
  );
}
