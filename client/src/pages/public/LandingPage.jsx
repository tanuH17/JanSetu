import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Building2,
  Users,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Check,
  ThumbsUp,
  Clock,
  KeyRound,
} from 'lucide-react';
import RoleBadge from '../../components/common/RoleBadge';
import { ROLES } from '../../lib/constants';
import CitizenInformationMarquee from '../../components/common/CitizenInformationMarquee';

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState(null);
  const [activeTab, setActiveTab] = useState('grievances');

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const faqs = [
    {
      question: 'Is JanSetu an official government agency application?',
      answer:
        'No. JanSetu is a developed, independent public-service management platform for a civic governance project. It is not an official government agency website and is not officially endorsed by a state department.',
    },
    {
      question: 'How do citizens register and track grievances?',
      answer:
        'Citizens can sign up freely through the citizen registration portal. Once registered, you can lodge civic complaints with photos and GPS landmarks, track your unique tracking reference (e.g. JS-10023), upvote community issues, and participate in active ward polls.',
    },
    {
      question: 'How does dynamic community prioritization work?',
      answer:
        'When citizens report issues, fellow constituents can upvote the ticket. As verified community votes accumulate, the platform dynamically recalculates priority from Low to Medium and High. Critical safety hazards (such as live exposed wires or gas leaks) are prioritized as Urgent with immediate alerts.',
    },
    {
      question: 'How do resolved issues appear on the map?',
      answer:
        'When a department official completes field work and resolves a complaint with photo evidence, the issue status updates immediately in the database. On the constituency map, resolved complaints turn bright GREEN with a verified checkmark and resolution summary, while active issues remain color-coded by priority.',
    },
    {
      question: 'Can citizens change their votes in polls?',
      answer:
        'Yes! JanSetu polls work like modern WhatsApp and YouTube polls. While a poll remains active before its deadline, citizens can switch their selected option anytime. The system atomically updates the count, ensuring only one valid vote per constituent with dynamic percentage distribution.',
    },
    {
      question: 'How can Representatives and Department Officials access their dashboards?',
      answer:
        'To protect administrative integrity, representative and department accounts are verified and provisioned. Officials and representatives can use the Sign In button at the top right to access their dedicated management workspaces.',
    },
  ];

  return (
    <div className="space-y-20 sm:space-y-28 py-6 sm:py-10">
      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-4xl mx-auto space-y-6">
          {/* Subtle Gov-Tech Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Smart Public Service &amp; Constituency Governance Platform</span>
          </div>

          {/* Main Title */}
          <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
            Connecting <span className="text-blue-600">Citizens</span>,{' '}
            <span className="text-emerald-600">Representatives</span>, &amp;{' '}
            <span className="text-indigo-600">Public Departments</span>.
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            JanSetu streamlines citizen complaint resolution, dynamic community upvoting,
            constituency issue maps, interactive polling, and departmental worker assignment into a single, trusted civic platform.
          </p>

          {/* Call-to-actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <Link
              to="/citizen/sign-up"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/25 transition-all cursor-pointer"
            >
              <span>Citizen Registration</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/sign-in"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 shadow-xs transition-all cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-slate-500" />
              <span>Portal Sign In</span>
            </Link>

            <a
              href="#how-it-works"
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 rounded-2xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 transition-all"
            >
              How It Works
            </a>
          </div>

          {/* Core Trust Indicators */}
          <div className="pt-8 grid grid-cols-2 md:grid-cols-4 gap-3.5 text-left">
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-blue-200 transition-colors">
              <div className="text-blue-600 font-bold text-xs sm:text-sm mb-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Tracked Issues
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Monotonic zero-collision tracking IDs with live progress updates.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-emerald-200 transition-colors">
              <div className="text-emerald-600 font-bold text-xs sm:text-sm mb-1 flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" /> Green on Map
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Resolved complaints display green with before &amp; after resolution proof.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-purple-200 transition-colors">
              <div className="text-purple-600 font-bold text-xs sm:text-sm mb-1 flex items-center gap-1.5">
                <ThumbsUp className="w-4 h-4" /> Community Voting
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Ward upvoting dynamically calculates Low, Medium, and High priority.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-indigo-200 transition-colors">
              <div className="text-indigo-600 font-bold text-xs sm:text-sm mb-1 flex items-center gap-1.5">
                <Building2 className="w-4 h-4" /> Dept Assignment
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                Forward and assign tasks to field engineers and ward workers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DYNAMIC CITIZEN INFORMATION MARQUEE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <CitizenInformationMarquee />
      </section>

      {/* 3. INTERACTIVE CIVIC PLATFORM PREVIEW */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200/80 shadow-sm space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                Live System Capabilities
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                Engineered for Citizen Participation &amp; Departmental Accountability
              </h2>
            </div>
            {/* Feature Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl text-xs font-semibold self-start md:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('grievances')}
                className={`px-3.5 py-2 rounded-xl transition-all ${
                  activeTab === 'grievances'
                    ? 'bg-white text-blue-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Grievance Tracking
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('heatmap')}
                className={`px-3.5 py-2 rounded-xl transition-all ${
                  activeTab === 'heatmap'
                    ? 'bg-white text-emerald-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Resolved Map Status
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('polling')}
                className={`px-3.5 py-2 rounded-xl transition-all ${
                  activeTab === 'polling'
                    ? 'bg-white text-purple-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Interactive Polling
              </button>
            </div>
          </div>

          {/* Tab 1: Grievance Tracking */}
          {activeTab === 'grievances' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-slate-600">JS-10042</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-200">
                    High Priority
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                  Broken Drainage Grating Causing Traffic Hazard
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Near Hazratganj Chauraha. Heavy monsoon overflow causing road cave-in risk.
                </p>
                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-200/60">
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-600">
                    <ThumbsUp className="w-3.5 h-3.5" /> 18 Citizen Votes
                  </span>
                  <span className="font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                    In Progress
                  </span>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-slate-600">JS-10039</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200 animate-pulse">
                    Urgent Hazard
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                  Fallen High-Tension Wire in Residential Lane
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Live power conduit dangling near primary school gate. PWD &amp; Electricity Board alerted.
                </p>
                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-200/60">
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                    <ThumbsUp className="w-3.5 h-3.5" /> 34 Citizen Votes
                  </span>
                  <span className="font-medium text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                    Assigned to Official
                  </span>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-emerald-800">JS-10025</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Resolved
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                  Main Water Valve Pipeline Burst Repaired
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Jal Sansthan engineering crew replaced cracked coupling with photographic resolution evidence.
                </p>
                <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-emerald-200/60">
                  <span className="font-semibold text-emerald-700">Green Marker on Map</span>
                  <span className="text-[11px] text-slate-400">Verified by Dept Official</span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Resolved Map Status */}
          {activeTab === 'heatmap' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center animate-in fade-in">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Real-Time Map Synchronization</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  Resolved Issues Never Linger as Active Tickets
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Previously, resolved issues could cause map clutter. Under JanSetu's updated map engine:
                </p>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] font-bold">✓</div>
                    <span>Resolved issues automatically render in <strong>GREEN</strong> with clear resolution labels.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded-full bg-rose-500 text-white flex items-center justify-center text-[10px] font-bold">!</div>
                    <span>Unresolved issues remain visible according to their live priority (Red = Urgent, Orange = High, Amber = Medium, Slate = Low).</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded-full bg-blue-500 text-white flex items-center justify-center text-[10px] font-bold">🔍</div>
                    <span>Users can filter between "All Issues", "Active Complaints", and "Resolved History" separately.</span>
                  </li>
                </ul>
                <div className="pt-2">
                  <Link
                    to="/citizen/dashboard"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
                  >
                    <span>View Constituency Issue Map</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Map Legend Preview Visual */}
              <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 space-y-4 shadow-inner">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Map Marker Color Reference
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-full bg-emerald-500 text-white font-bold text-xs flex items-center justify-center">✓</div>
                      <span className="text-xs font-bold text-emerald-400">Resolved Grievance</span>
                    </div>
                    <span className="text-[11px] text-slate-400">Work completed &amp; verified</span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-full bg-rose-600 text-white font-bold text-xs flex items-center justify-center">!</div>
                      <span className="text-xs font-bold text-rose-400">Urgent Critical Hazard</span>
                    </div>
                    <span className="text-[11px] text-slate-400">Public safety escalation</span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-full bg-orange-500 text-white font-bold text-xs flex items-center justify-center">•</div>
                      <span className="text-xs font-bold text-orange-400">High Priority</span>
                    </div>
                    <span className="text-[11px] text-slate-400">15+ community upvotes</span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-full bg-amber-500 text-white font-bold text-xs flex items-center justify-center">•</div>
                      <span className="text-xs font-bold text-amber-400">Medium Priority</span>
                    </div>
                    <span className="text-[11px] text-slate-400">5–14 community upvotes</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Interactive Polling */}
          {activeTab === 'polling' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center animate-in fade-in">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold border border-purple-200">
                  <BarChart3 className="w-3.5 h-3.5 text-purple-600" />
                  <span>WhatsApp &amp; YouTube Style Polling</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  Editable Votes &amp; Live Constituency Feedback
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Citizens can cast votes on key neighborhood decisions and change their option while the poll is active.
                </p>
                <ul className="space-y-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" />
                    <span>Single active vote per citizen: changing choice replaces previous vote without duplicate counting.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" />
                    <span>Dynamic percentage distribution and live participation meters.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" />
                    <span>Deadline expiration locks poll automatically, preventing stale voting.</span>
                  </li>
                </ul>
              </div>

              {/* Poll Card Mockup */}
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
                    Active Ward Poll
                  </span>
                  <span className="text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Closes in 3 days
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900">
                  Should the municipal park allocate space for a community badminton court?
                </h4>

                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl border border-purple-300 bg-purple-50/50 relative overflow-hidden">
                    <div className="absolute top-0 bottom-0 left-0 bg-purple-200/50 w-[68%]" />
                    <div className="relative flex items-center justify-between text-xs font-semibold text-slate-900">
                      <span className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-purple-700 font-bold" />
                        Yes, build the badminton court
                      </span>
                      <span className="text-purple-900 font-bold">68% (142 votes)</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 relative overflow-hidden">
                    <div className="absolute top-0 bottom-0 left-0 bg-slate-200/50 w-[32%]" />
                    <div className="relative flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>No, preserve the open green lawn</span>
                      <span className="text-slate-900 font-bold">32% (66 votes)</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                  <button type="button" className="text-blue-600 font-semibold hover:underline">
                    Change Vote
                  </button>
                  <span>208 Total Constituents Voted</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. HOW IT WORKS / COMPLAINT-TO-RESOLUTION WORKFLOW */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-2">
          <h2 className="text-xs font-bold text-blue-600 uppercase tracking-wider">Process Flow</h2>
          <p className="text-3xl font-extrabold text-slate-900 tracking-tight">
            The JanSetu Civic Resolution Lifecycle
          </p>
          <p className="text-sm text-slate-500">
            From citizen lodging and community upvoting to departmental field assignment and green map resolution.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative">
          {/* Step 1 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-sm">
              01
            </div>
            <h3 className="text-sm font-bold text-slate-900">1. Citizen Reports Grievance</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Resident lodges complaint with location coordinates, landmark, description, and optional photo attachment.
            </p>
            <span className="inline-block text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
              Ticket Generated
            </span>
          </div>

          {/* Step 2 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-xs shadow-sm">
              02
            </div>
            <h3 className="text-sm font-bold text-slate-900">2. Community Upvoting</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Constituents support the complaint. As valid votes reach 5+, 15+, and 25+, priority recalculates dynamically.
            </p>
            <span className="inline-block text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
              Dynamic Prioritization
            </span>
          </div>

          {/* Step 3 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-xs shadow-sm">
              03
            </div>
            <h3 className="text-sm font-bold text-slate-900">3. Official Worker Assignment</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Department official assigns the issue to a field worker or manager with instructions and deadline.
            </p>
            <span className="inline-block text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
              Field Execution
            </span>
          </div>

          {/* Step 4 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs shadow-sm">
              04
            </div>
            <h3 className="text-sm font-bold text-slate-900">4. Verified Green Resolution</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Work completed, proof recorded, and issue marked resolved. Map marker switches to GREEN permanently.
            </p>
            <span className="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
              Green Map Marker
            </span>
          </div>
        </div>
      </section>

      {/* 5. ROLE-BASED CIVIC ARCHITECTURE */}
      <section id="user-roles" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
          <h2 className="text-xs font-bold text-blue-600 uppercase tracking-wider">Stakeholders</h2>
          <p className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Role-Based Civic Architecture
          </p>
          <p className="text-sm text-slate-500">
            Tailored interfaces guarded by PostgreSQL Row Level Security.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Citizen Card */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
                <RoleBadge role={ROLES.CITIZEN} />
              </div>

              <h3 className="text-xl font-bold text-slate-900">Citizens &amp; Residents</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Self-service registration. Lodge civic complaints, upvote neighborhood concerns, cast survey votes, and track resolution timelines.
              </p>

              <ul className="space-y-2 text-xs text-slate-600 pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  Instant registration &amp; ticket tracking
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  Community upvoting &amp; editable polling
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  Live issue maps with green resolved pins
                </li>
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col gap-2">
              <Link
                to="/citizen/sign-up"
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                Register as Citizen
              </Link>
              <Link
                to="/citizen/sign-in"
                className="w-full inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 transition-colors"
              >
                Citizen Sign In
              </Link>
            </div>
          </div>

          {/* Representative Card */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Shield className="w-6 h-6" />
                </div>
                <RoleBadge role={ROLES.REPRESENTATIVE} />
              </div>

              <h3 className="text-xl font-bold text-slate-900">Elected Representatives</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Dedicated oversight portal for MLAs, MPs, and Ward Councillors. Inspect grievance trends, conduct polls, and monitor department response.
              </p>

              <ul className="space-y-2 text-xs text-slate-600 pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  Constituency grievance maps &amp; statistics
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  Official public announcements &amp; survey creation
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  Verified administrative provisioning
                </li>
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col gap-2">
              <Link
                to="/representative/sign-in"
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Representative Sign In
              </Link>
              <p className="text-[10px] text-center text-slate-400">
                Requires administrative provisioning
              </p>
            </div>
          </div>

          {/* Department Official Card */}
          <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Building2 className="w-6 h-6" />
                </div>
                <RoleBadge role={ROLES.DEPARTMENT} />
              </div>

              <h3 className="text-xl font-bold text-slate-900">Department Officials</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Engineering teams in PWD, Jal Sansthan, Electricity, and Municipal corporations. Forward tasks to workers and record resolution proof.
              </p>

              <ul className="space-y-2 text-xs text-slate-600 pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                  Worker &amp; manager task assignment workflow
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                  Progress tracking &amp; resolution verification
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                  Resolution evidence media attachments
                </li>
              </ul>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col gap-2">
              <Link
                to="/department/sign-in"
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                Department Official Sign In
              </Link>
              <p className="text-[10px] text-center text-slate-400">
                Requires department authorization
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ SECTION */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10 space-y-2">
          <h2 className="text-xs font-bold text-blue-600 uppercase tracking-wider">FAQ</h2>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Frequently Asked Questions
          </p>
          <p className="text-sm text-slate-500">
            Answers to common questions about JanSetu's civic features and privacy policies.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={faq.question}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs transition-all"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full flex items-center justify-between p-5 text-left text-sm font-bold text-slate-900 hover:text-blue-600 transition-colors cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span>{faq.question}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
