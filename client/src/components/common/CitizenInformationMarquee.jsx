import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  FileText,
  BarChart2,
  Bell,
  Building2,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { JURISDICTIONS } from '../../lib/constants';
import MarqueeItemModal from './MarqueeItemModal';

// Meaningful platform fallback items if database is clean
const FALLBACK_ITEMS = [
  {
    id: 'fb-1',
    type: 'emergency',
    title: 'Monsoon Drainage Clearing Drive in Progress',
    description: 'Municipal engineering teams are clearing storm-water conduits across Lucknow Central to prevent waterlogging.',
    category: 'Urgent Public Notice',
    constituency: 'Lucknow Central',
    date: 'Today',
  },
  {
    id: 'fb-2',
    type: 'poll',
    title: 'Ward Survey: Preferred Location for Neighborhood EV Charging Hub',
    description: 'Cast your vote on the two proposed municipal lots for solar-powered EV charging stations.',
    category: 'Active Poll',
    constituency: 'Lucknow Central',
    date: 'Yesterday',
    options: [{ id: 0, text: 'Near Hazratganj Metro Station' }, { id: 1, text: 'Old Cantonment Road Lot' }],
  },
  {
    id: 'fb-3',
    type: 'project',
    title: 'Sanctioned: Smart LED Streetlighting Overhaul (Phase 2)',
    description: 'PWD sanctioned ₹1.4 Crore upgrade for energy-efficient street lamps with automatic fault sensors.',
    category: 'Development Works',
    constituency: 'Lucknow East',
    status: 'Sanctioned',
    date: 'This week',
  },
  {
    id: 'fb-4',
    type: 'scheme',
    title: 'PM-KUSUM Solar Agricultural Pumps Scheme Open for Registrations',
    description: 'Subsidies up to 60% available for solar irrigation pump installations in peri-urban agrarian zones.',
    category: 'Welfare Scheme',
    constituency: 'All Localities',
    date: 'Recent',
  },
  {
    id: 'fb-5',
    type: 'complaint',
    title: 'Main Pipeline Valve Leak Repaired at Gomti Nagar Sector 4',
    description: 'Jal Sansthan completed pipe refurbishment within 18 hours of citizen reporting.',
    category: 'Water Supply & Drainage',
    constituency: 'Lucknow Central',
    status: 'Resolved',
    date: 'Resolved',
  },
];

export default function CitizenInformationMarquee() {
  const { profile } = useAuth();
  const [items, setItems] = useState([]);
  const [isPaused, setIsPaused] = useState(false);
  const [userLocality, setUserLocality] = useState(null);
  const selectedLocality = userLocality ?? (profile?.constituency || 'All Localities');
  const [activeModalItem, setActiveModalItem] = useState(null);
  const trackRef = useRef(null);

  // Extract all available constituencies for the locality dropdown
  const allConstituencies = [
    'All Localities',
    ...Array.from(
      new Set(
        JURISDICTIONS.flatMap((j) =>
          j.districts.flatMap((d) => d.constituencies || [])
        )
      )
    ),
  ];

  // Fetch real data dynamically from Supabase
  useEffect(() => {
    let mounted = true;

    async function loadMarqueeData() {
      if (!isSupabaseConfigured) {
        if (mounted) {
          setItems(FALLBACK_ITEMS);
        }
        return;
      }

      try {
        const [annRes, projRes, survRes, compRes] = await Promise.all([
          supabase
            .from('announcements')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(10),
          supabase
            .from('public_projects')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(10),
          supabase
            .from('surveys')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(6),
          supabase
            .from('complaints')
            .select('id, tracking_id, title, description, category, priority, status, constituency, created_at')
            .order('created_at', { ascending: false })
            .limit(10),
        ]);

        const merged = [];

        // 1. Process Announcements & Welfare Schemes
        (annRes.data || []).forEach((ann) => {
          const isEmergency =
            ann.category?.toLowerCase().includes('disaster') ||
            ann.category?.toLowerCase().includes('emergency') ||
            ann.title?.toLowerCase().includes('urgent') ||
            ann.title?.toLowerCase().includes('alert');

          merged.push({
            id: `ann-${ann.id}`,
            type: isEmergency ? 'emergency' : 'scheme',
            title: ann.title,
            description: ann.content,
            category: ann.category || 'Official Notice',
            constituency: ann.target_constituency || 'All Localities',
            date: new Date(ann.created_at).toLocaleDateString(),
            rawDate: new Date(ann.created_at),
          });
        });

        // 2. Process Public Projects & Development Works
        (projRes.data || []).forEach((proj) => {
          merged.push({
            id: `proj-${proj.id}`,
            type: 'project',
            title: proj.title,
            description: proj.description,
            category: proj.category || 'Infrastructure Project',
            constituency: proj.constituency || 'Ward Region',
            location_text: proj.location_text,
            status: proj.sanction_status || proj.status || 'Sanctioned',
            budget_inr: proj.budget_inr,
            start_date: proj.start_date,
            target_completion: proj.target_completion,
            project_image_url: proj.project_image_url,
            media_paths: proj.media_paths,
            date: new Date(proj.created_at).toLocaleDateString(),
            rawDate: new Date(proj.created_at),
          });
        });

        // 3. Process Active Polls & Surveys
        (survRes.data || []).forEach((surv) => {
          merged.push({
            id: `surv-${surv.id}`,
            type: 'poll',
            title: surv.title,
            description: surv.description || 'Constituency opinion poll currently open for citizen votes.',
            category: 'Citizen Opinion Poll',
            constituency: surv.constituency || 'All Localities',
            options: surv.options || [],
            date: new Date(surv.created_at).toLocaleDateString(),
            rawDate: new Date(surv.created_at),
          });
        });

        // 4. Process Latest Public Complaints
        (compRes.data || []).forEach((comp) => {
          merged.push({
            id: `comp-${comp.id}`,
            type: 'complaint',
            title: comp.title,
            description: comp.description,
            category: comp.category,
            constituency: comp.constituency,
            priority: comp.priority,
            status: comp.status,
            date: new Date(comp.created_at).toLocaleDateString(),
            rawDate: new Date(comp.created_at),
          });
        });

        // Sort by recency
        merged.sort((a, b) => b.rawDate - a.rawDate);

        if (mounted) {
          if (merged.length > 0) {
            setItems(merged);
          } else {
            setItems(FALLBACK_ITEMS);
          }
        }
      } catch (err) {
        console.warn('Error fetching marquee updates:', err);
        if (mounted) {
          setItems(FALLBACK_ITEMS);
        }
      }
    }

    loadMarqueeData();
    return () => {
      mounted = false;
    };
  }, []);

  // Filter items based on selected locality
  const filteredItems = items.filter((item) => {
    if (selectedLocality === 'All Localities') return true;
    return (
      item.constituency === selectedLocality ||
      item.constituency === 'All Localities' ||
      !item.constituency
    );
  });

  // Manual scroll step handlers
  const handleScrollLeft = () => {
    if (trackRef.current) {
      trackRef.current.scrollBy({ left: -320, behavior: 'smooth' });
    }
  };

  const handleScrollRight = () => {
    if (trackRef.current) {
      trackRef.current.scrollBy({ left: 320, behavior: 'smooth' });
    }
  };

  return (
    <div id="live-marquee" className="w-full bg-slate-900 text-white rounded-3xl p-4 sm:p-6 shadow-xl border border-slate-800 relative overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute -top-24 -left-24 w-72 h-72 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header bar: Title, Locality Selector, Play/Pause, Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-500/40 text-blue-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-white">
                Live Citizen Bulletins &amp; Constituency Updates
              </span>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Real-time civic alerts, active polls, development works, and verified schemes
            </p>
          </div>
        </div>

        {/* Controls: Locality Filter + Pause/Resume + Step Arrows */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* Locality Selector Dropdown */}
          <div className="relative">
            <select
              value={selectedLocality}
              onChange={(e) => setUserLocality(e.target.value)}
              className="bg-slate-800 text-slate-200 text-xs font-semibold py-1.5 pl-3 pr-8 rounded-xl border border-slate-700 hover:border-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer transition-colors"
              aria-label="Filter marquee by locality or constituency"
            >
              {allConstituencies.map((loc) => (
                <option key={loc} value={loc} className="bg-slate-900 text-white">
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* Pause / Play Button */}
          <button
            onClick={() => setIsPaused(!isPaused)}
            type="button"
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
            title={isPaused ? 'Resume auto-scroll' : 'Pause scrolling'}
            aria-label={isPaused ? 'Resume auto-scroll' : 'Pause scrolling'}
          >
            {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-slate-300" />}
          </button>

          {/* Manual Scroll Arrows */}
          <button
            onClick={handleScrollLeft}
            type="button"
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
            title="Scroll left"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleScrollRight}
            type="button"
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
            title="Scroll right"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Marquee Scrolling Container */}
      <div
        className="relative overflow-hidden w-full group"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div
          ref={trackRef}
          className={`flex gap-4 overflow-x-auto no-scrollbar scroll-smooth py-1 ${
            !isPaused ? 'animate-marquee-slow' : ''
          }`}
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {filteredItems.length === 0 ? (
            <div className="py-6 px-4 text-center text-xs text-slate-400 w-full">
              No bulletins recorded for {selectedLocality}. Showing general updates soon.
            </div>
          ) : (
            // Duplicate array items when not paused to provide a continuous loop feel
            [...filteredItems, ...filteredItems].map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                onClick={() => setActiveModalItem(item)}
                className="flex-shrink-0 w-80 sm:w-96 p-4 rounded-2xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 transition-all cursor-pointer shadow-sm hover:shadow-md flex flex-col justify-between group/card select-none"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    {item.type === 'emergency' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        <AlertTriangle className="w-3 h-3 text-rose-400 animate-pulse" />
                        Urgent Notice
                      </span>
                    )}
                    {item.type === 'poll' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        <BarChart2 className="w-3 h-3 text-purple-400" />
                        Active Poll
                      </span>
                    )}
                    {item.type === 'project' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        <Building2 className="w-3 h-3 text-emerald-400" />
                        Sanctioned Work
                      </span>
                    )}
                    {item.type === 'complaint' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        <FileText className="w-3 h-3 text-amber-400" />
                        Public Grievance
                      </span>
                    )}
                    {item.type === 'scheme' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        <Bell className="w-3 h-3 text-blue-400" />
                        Official Scheme
                      </span>
                    )}

                    <span className="text-[10px] text-slate-400 font-medium">
                      {item.date}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-white group-hover/card:text-blue-400 transition-colors line-clamp-1">
                    {item.title}
                  </h4>

                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {item.description || item.content}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 truncate max-w-[160px]">
                    <MapPin className="w-3 h-3 text-slate-500 flex-shrink-0" />
                    <span className="truncate">{item.constituency}</span>
                  </span>
                  <span className="font-semibold text-blue-400 group-hover/card:underline">
                    View Details →
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Marquee details modal on item click */}
      <MarqueeItemModal
        isOpen={Boolean(activeModalItem)}
        onClose={() => setActiveModalItem(null)}
        item={activeModalItem}
      />
    </div>
  );
}
