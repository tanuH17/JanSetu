// JanSetu Platform - Core Constants & Civic Configuration

export const ROLES = {
  CITIZEN: 'citizen',
  REPRESENTATIVE: 'representative',
  DEPARTMENT: 'department_official',
  ADMIN: 'admin',
};

export const ROLE_CONFIG = {
  [ROLES.CITIZEN]: {
    name: 'Citizen',
    description: 'Report civic issues, track public complaints, and engage with community projects.',
    dashboardPath: '/citizen/dashboard',
    signInPath: '/citizen/sign-in',
    profilePath: '/citizen/profile',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    color: 'emerald',
  },
  [ROLES.REPRESENTATIVE]: {
    name: 'Elected Representative',
    description: 'Monitor constituency grievances, oversee department actions, and post official updates.',
    dashboardPath: '/representative/dashboard',
    signInPath: '/representative/sign-in',
    profilePath: '/representative/profile',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    color: 'blue',
  },
  [ROLES.DEPARTMENT]: {
    name: 'Department Official',
    description: 'Resolve civic complaints, update task execution status, and maintain infrastructure projects.',
    dashboardPath: '/department/dashboard',
    signInPath: '/department/sign-in',
    profilePath: '/department/profile',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    color: 'indigo',
  },
  [ROLES.ADMIN]: {
    name: 'System Administrator',
    description: 'Platform governance, department oversight, and administrative audits.',
    dashboardPath: '/admin/dashboard',
    signInPath: '/admin/sign-in',
    profilePath: '/admin/profile',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    color: 'purple',
  },
};

export const COMPLAINT_STATUSES = {
  SUBMITTED: { label: 'Submitted', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  UNDER_REVIEW: { label: 'Under Review', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  ASSIGNED: { label: 'Assigned', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  IN_PROGRESS: { label: 'In Progress', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  RESOLVED: { label: 'Resolved', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Rejected', color: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const COMPLAINT_CATEGORIES = [
  { value: 'Roads & Footpaths', label: 'Roads & Footpaths' },
  { value: 'Water Supply & Drainage', label: 'Water Supply & Drainage' },
  { value: 'Sanitation & Waste Management', label: 'Sanitation & Waste Management' },
  { value: 'Electricity & Street Lighting', label: 'Electricity & Street Lighting' },
  { value: 'Public Health & Hygiene', label: 'Public Health & Hygiene' },
  { value: 'Education & School Infrastructure', label: 'Education & School Infrastructure' },
  { value: 'Disaster & Hazard', label: 'Urgent Public Safety Hazard' },
  { value: 'Other Civic Grievance', label: 'Other Civic Grievance' },
];

export const COMPLAINT_PRIORITIES = {
  LOW: { label: 'Low', color: 'bg-slate-100 text-slate-700 border-slate-200', dotColor: '#64748b' },
  MEDIUM: { label: 'Medium', color: 'bg-amber-50 text-amber-800 border-amber-200', dotColor: '#d97706' },
  HIGH: { label: 'High', color: 'bg-orange-50 text-orange-800 border-orange-200', dotColor: '#ea580c' },
  URGENT: { label: 'Urgent', color: 'bg-rose-50 text-rose-800 border-rose-200', dotColor: '#e11d48' },
  RESOLVED: { label: 'Resolved', color: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotColor: '#10b981' },
};

/**
 * Default configurable thresholds for citizen-support-based complaint priority.
 * Overridden at runtime if `priority_config` is loaded from Supabase.
 */
export const DEFAULT_PRIORITY_THRESHOLDS = {
  low_min: 0,
  medium_min: 3,
  high_min: 10,
  urgent_min: 25,
};

/**
 * Calculates complaint priority primarily from unique citizen support count (upvotes).
 * - Resolved complaints are rendered as 'resolved' (green) on maps while keeping status separate.
 * - Active priority is determined strictly by configurable support count thresholds.
 */
export function calculateDynamicPriority(
  complaint,
  supportCount = 0,
  thresholds = DEFAULT_PRIORITY_THRESHOLDS
) {
  if (!complaint) return 'low';
  if (complaint.status === 'resolved') return 'resolved';

  const count =
    typeof supportCount === 'number'
      ? supportCount
      : typeof complaint.support_count === 'number'
      ? complaint.support_count
      : 0;

  const cfg = thresholds || DEFAULT_PRIORITY_THRESHOLDS;
  if (count >= (cfg.urgent_min ?? 25)) return 'urgent';
  if (count >= (cfg.high_min ?? 10)) return 'high';
  if (count >= (cfg.medium_min ?? 3)) return 'medium';
  return 'low';
}

// Initial Pilot States and Districts
export const JURISDICTIONS = [
  {
    state: 'Uttar Pradesh',
    districts: [
      { name: 'Lucknow', constituencies: ['Lucknow Central', 'Lucknow East', 'Lucknow West', 'Lucknow Cantonment', 'Sarojini Nagar'] },
      { name: 'Kanpur Nagar', constituencies: ['Kanpur Cantt', 'Kalyanpur', 'Govind Nagar', 'Arya Nagar'] },
      { name: 'Varanasi', constituencies: ['Varanasi North', 'Varanasi South', 'Varanasi Cantt', 'Rohaniya'] },
      { name: 'Prayagraj', constituencies: ['Prayagraj North', 'Prayagraj South', 'Prayagraj West'] },
    ],
  },
  {
    state: 'Delhi (NCT)',
    districts: [
      { name: 'New Delhi', constituencies: ['New Delhi', 'Delhi Cantt', 'R.K. Puram'] },
      { name: 'Central Delhi', constituencies: ['Chandni Chowk', 'Matia Mahal', 'Ballimaran'] },
      { name: 'South Delhi', constituencies: ['Kalkaji', 'Malviya Nagar', 'Greater Kailash'] },
    ],
  },
  {
    state: 'Karnataka',
    districts: [
      { name: 'Bengaluru Urban', constituencies: ['Shantinagar', 'Shivajinagar', 'BTM Layout', 'Malleshwaram'] },
      { name: 'Mysuru', constituencies: ['Krishnaraja', 'Chamaraja', 'Narasimharaja'] },
    ],
  },
];

export function dashboardPathForRole(role) {
  return ROLE_CONFIG[role]?.dashboardPath || ROLE_CONFIG[ROLES.CITIZEN].dashboardPath;
}

export const DEPARTMENTS = [
  { code: 'PWD', name: 'Public Works Department (PWD)' },
  { code: 'WATER', name: 'Jal Sansthan / Water Supply Board' },
  { code: 'MUNICIPAL', name: 'Municipal Corporation & Sanitation' },
  { code: 'POWER', name: 'Electricity Distribution Board' },
  { code: 'HEALTH', name: 'Public Health & Sanitation' },
  { code: 'EDUCATION', name: 'Education & School Infrastructure' },
];
