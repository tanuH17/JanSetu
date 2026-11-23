import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Shield,
  Building2,
  Users,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Search,
  Filter,
  Eye,
  Lock,
  Phone,
  HelpCircle,
  FileCheck2,
  Wrench,
  HeartHandshake,
  ExternalLink,
  ChevronRight,
  AlertTriangle,
  Clock,
  Compass,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import TrackRequestModal from '../../components/common/TrackRequestModal';

export default function LandingPage() {
  const { t, lang } = useLanguage();
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Structured Services Catalog organized around people's real civic needs
  const servicesCatalog = useMemo(() => [
    {
      id: 'srv-1',
      title: 'Pothole & Broken Road Reporting',
      category: 'complaints',
      department: 'Public Works Department (PWD)',
      timeframe: '48 – 72 hours',
      actionText: 'Report Pothole',
      actionLink: '/citizen/sign-in',
      description: 'Report damaged asphalt, dangerous craters, or broken pavement in your ward with GPS coordinates.',
      popular: true,
    },
    {
      id: 'srv-2',
      title: 'Drinking Water Leakage & Contamination',
      category: 'complaints',
      department: 'Water Supply & Sewerage Board',
      timeframe: '24 – 48 hours',
      actionText: 'Report Water Issue',
      actionLink: '/citizen/sign-in',
      description: 'Register burst pipeline emergencies, low water pressure, or contaminated residential supply.',
      popular: true,
    },
    {
      id: 'srv-3',
      title: 'Streetlight Failure & Dark Spots',
      category: 'complaints',
      department: 'Electricity & Municipal Lighting',
      timeframe: '24 hours',
      actionText: 'Report Dark Spot',
      actionLink: '/citizen/sign-in',
      description: 'Notify municipal linemen of flickering, broken, or unlit street fixtures for night safety.',
    },
    {
      id: 'srv-4',
      title: 'Garbage Collection & Illegal Dumping',
      category: 'complaints',
      department: 'Solid Waste Management (SWM)',
      timeframe: 'Same-day / 24 hours',
      actionText: 'Request Clearance',
      actionLink: '/citizen/sign-in',
      description: 'Report missed door-to-door garbage truck runs, overflowing public bins, or vacant plot dumping.',
    },
    {
      id: 'srv-5',
      title: 'Birth & Death Registration Guide',
      category: 'certificates',
      department: 'Department of Health & Vital Statistics',
      timeframe: '7 – 14 days',
      actionText: 'View Checklist & Form',
      actionLink: '/citizen/sign-in',
      description: 'Guidance and document checklist for issuing official birth and death records from municipal offices.',
    },
    {
      id: 'srv-6',
      title: 'Income & Domicile Certificate Steps',
      category: 'certificates',
      department: 'Revenue & Tehsildar Services',
      timeframe: '15 – 21 days',
      actionText: 'Check Eligibility',
      actionLink: '/citizen/sign-in',
      description: 'Check required affidavit formats, ration card proofs, and online seva verification workflows.',
    },
    {
      id: 'srv-7',
      title: 'Ward Waste Collection Schedule',
      category: 'local_works',
      department: 'Municipal Corporation',
      timeframe: 'Daily Timetable',
      actionText: 'Check Schedule',
      actionLink: '/citizen/sign-in',
      description: 'Discover scheduled collection timings for wet, dry, and sanitary waste across local wards.',
    },
    {
      id: 'srv-8',
      title: 'Public Infrastructure & Park Works',
      category: 'local_works',
      department: 'Urban Development & Parks Wing',
      timeframe: 'Ongoing Projects',
      actionText: 'View Public Works',
      actionLink: '/citizen/sign-in',
      description: 'Track ongoing drainage construction, park renovations, and pedestrian skywalk budgets.',
    },
    {
      id: 'srv-9',
      title: 'Yuva Nidhi & Youth Employment Support',
      category: 'schemes',
      department: 'Skill Development & Welfare',
      timeframe: 'Monthly Allowance',
      actionText: 'Apply via Seva Portal',
      actionLink: '/citizen/sign-in',
      description: 'Financial assistance for recent graduates and diploma holders actively seeking employment.',
    },
    {
      id: 'srv-10',
      title: 'Gruha Lakshmi & Housing Direct Benefit',
      category: 'schemes',
      department: 'Women & Social Welfare Wing',
      timeframe: 'Direct Bank Transfer',
      actionText: 'Check Beneficiary Status',
      actionLink: '/citizen/sign-in',
      description: 'Check criteria and Aadhaar seeding requirements for household head financial security.',
    },
  ], []);

  // Filter and search services
  const filteredServices = useMemo(() => {
    return servicesCatalog.filter((item) => {
      const matchesCategory =
        selectedCategory === 'all' || item.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [servicesCatalog, selectedCategory, searchQuery]);

  return (
    <div className="space-y-20 py-4 sm:py-8">
      {/* 1. HERO SECTION (Clear, Short, Prominent Actions) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          {/* Subtle Tagline Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold tracking-wide shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>{t.heroBadge}</span>
          </div>

          {/* Short, Direct Headline */}
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]">
            {t.heroHeadline}
          </h1>

          {/* Plain Language Subtitle */}
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {t.heroSubtitle}
          </p>

          {/* Prominent Action Buttons: One Primary 'Browse Services', One Secondary 'Track a Request' */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <a
              href="#services"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>{t.browseServices}</span>
            </a>

            <button
              onClick={() => setTrackModalOpen(true)}
              type="button"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl text-sm font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 shadow-2xs transition-all cursor-pointer"
            >
              <Search className="w-4 h-4 text-blue-600" />
              <span>{t.trackRequest}</span>
            </button>
          </div>

          {/* Quick Trust Disclaimer Notice */}
          <p className="text-[11px] text-slate-400 max-w-xl mx-auto pt-2">
            ℹ️ <span className="font-semibold text-slate-500">Student Project Notice:</span> {t.trustDisclaimer}
          </p>
        </div>
      </section>

      {/* 2. SERVICES CATALOG (Organized around people's needs + Search & Filters) */}
      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="bg-slate-50 rounded-3xl p-6 sm:p-10 border border-slate-200/90 shadow-xs space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Civic Services Directory
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                Services Organized for Everyday Citizen Needs
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Choose a category or search below to report an issue, find documents, or explore local ward works.
              </p>
            </div>

            {/* Live Search Bar */}
            <div className="w-full md:w-80 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search services (e.g. pothole, water, birth)..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-2xs"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-3 text-xs text-slate-400 hover:text-slate-600"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: t.allCategories, icon: Compass },
              { id: 'complaints', label: t.catComplaints, icon: AlertTriangle },
              { id: 'certificates', label: t.catCertificates, icon: FileCheck2 },
              { id: 'local_works', label: t.catLocalServices, icon: Wrench },
              { id: 'schemes', label: t.catSchemes, icon: HeartHandshake },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSelectedCategory(tab.id)}
                  type="button"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Services Cards Grid */}
          {filteredServices.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300">
              <Search className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-700">No matching services found</h3>
              <p className="text-xs text-slate-500 mt-1">
                Try searching for a different keyword like "water", "light", "pothole", or clear your filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredServices.map((service) => (
                <div
                  key={service.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-400 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate max-w-[170px]">{service.department}</span>
                      </span>
                      <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3 text-emerald-600" />
                        {service.timeframe}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {service.title}
                    </h3>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      {service.description}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                    <Link
                      to={service.actionLink}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 group"
                    >
                      <span>{service.actionText}</span>
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. THREE DEDICATED ROLES SECTION (Citizen, Representative, and Department Portals) */}
      <section id="roles" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
            Clear Access Portals
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Choose Your Dedicated Role
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Sign in directly with your assigned role. First-time citizens can register freely below.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {/* Role 1: Citizen Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-emerald-500/20 shadow-xs flex flex-col justify-between hover:border-emerald-500/40 transition-colors">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100/70 text-emerald-700 flex items-center justify-center font-bold">
                  <Users className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  Residents &amp; Public
                </span>
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900">Citizen Portal</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Lodge local complaints, attach photos, drop GPS pins, track progress, and upvote neighborhood issues.
                </p>
              </div>

              <ul className="space-y-2 text-xs text-slate-600 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Submit grievances with photo evidence</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Real-time tracking with ticket reference #</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Community upvoting for high-priority repairs</span>
                </li>
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 space-y-2">
              <Link
                to="/citizen/sign-in"
                className="w-full inline-flex items-center justify-center px-5 py-3 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-colors"
              >
                {t.citizenSignIn}
              </Link>
              <Link
                to="/citizen/sign-up"
                className="w-full inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors text-center"
              >
                {t.registerCitizen}
              </Link>
            </div>
          </div>

          {/* Role 2: Representative Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-blue-500/20 shadow-xs flex flex-col justify-between hover:border-blue-500/40 transition-colors">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-blue-100/70 text-blue-700 flex items-center justify-center font-bold">
                  <Shield className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold text-blue-800 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                  MLAs, MPs &amp; Councillors
                </span>
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900">Representative Portal</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Monitor constituency grievances, track high-urgency bottlenecks, publish official circulars, and review public polls.
                </p>
              </div>

              <ul className="space-y-2 text-xs text-slate-600 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Constituency-wide task queue &amp; priority</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Official public notices &amp; survey launches</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Enforce departmental accountability</span>
                </li>
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 space-y-2">
              <Link
                to="/representative/sign-in"
                className="w-full inline-flex items-center justify-center px-5 py-3 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-colors"
              >
                {t.representativeSignIn}
              </Link>
              <div className="p-2 text-center text-[11px] text-slate-400">
                Official accounts are provisioned via administrative policy.
              </div>
            </div>
          </div>

          {/* Role 3: Department Official Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border-2 border-indigo-500/20 shadow-xs flex flex-col justify-between hover:border-indigo-500/40 transition-colors">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-indigo-100/70 text-indigo-700 flex items-center justify-center font-bold">
                  <Building2 className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold text-indigo-800 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                  Municipal, PWD &amp; Engineers
                </span>
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900">Department Portal</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Workdesk for municipal engineers, electricity, water, and sanitation teams to resolve complaints and update ticket status.
                </p>
              </div>

              <ul className="space-y-2 text-xs text-slate-600 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Live field workdesk sorted by ward &amp; urgency</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Update ticket status &amp; attach resolution proof</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Coordinate with representatives &amp; citizens</span>
                </li>
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 space-y-2">
              <Link
                to="/department/sign-in"
                className="w-full inline-flex items-center justify-center px-5 py-3 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs transition-colors"
              >
                {t.departmentSignIn}
              </Link>
              <div className="p-2 text-center text-[11px] text-slate-400">
                Department official credentials required for workdesk access.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. PLAIN INFORMATION & BUILDING TRUST SECTION */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 rounded-3xl p-8 sm:p-12 text-white space-y-8">
          <div className="max-w-3xl space-y-3">
            <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">
              Transparency &amp; Trust
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              How Your Request is Handled &amp; Protected
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              We believe civic tools must be completely transparent about data collection, who handles your tickets, and how accountability is maintained.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-2">
              <Building2 className="w-5 h-5 text-blue-400" />
              <h3 className="text-sm font-bold text-white">Who Handles It?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Requests are routed to the specific department (PWD, Water, Sanitation, Power) based on the category you select, with visibility for your local elected representative.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-2">
              <Lock className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">What Data is Collected?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Only the grievance title, landmark description, category, and optional photo. Private citizen contact info is protected with PostgreSQL Row Level Security (RLS).
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-2">
              <Phone className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-bold text-white">How to Get Support?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                You can track any request reference directly, reach out via the Help Desk page, or contact the local municipal control room at 1800-425-0012.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Track Modal */}
      <TrackRequestModal isOpen={trackModalOpen} onClose={() => setTrackModalOpen(false)} />
    </div>
  );
}
