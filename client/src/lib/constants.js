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
      { name: 'Dharwad', constituencies: ['Hubli-Dharwad'] },
      { name: 'Bengaluru Urban', constituencies: ['Shantinagar', 'Shivajinagar', 'BTM Layout', 'Malleshwaram'] },
      { name: 'Mysuru', constituencies: ['Krishnaraja', 'Chamaraja', 'Narasimharaja'] },
    ],
  },
];

// Reusable Constituency Center Coordinates (shared across all maps & location pickers)
export const CONSTITUENCY_COORDINATES = {
  'Hubli-Dharwad': [15.3647, 75.1240],
  'Dharwad': [15.4589, 75.0078],
  'Lucknow Central': [26.8467, 80.9462],
  'Lucknow East': [26.8600, 80.9800],
  'Lucknow West': [26.8500, 80.8900],
  'Lucknow Cantonment': [26.8200, 80.9300],
  'Sarojini Nagar': [26.7400, 80.8600],
  'Kanpur Cantt': [26.4499, 80.3319],
  'Kalyanpur': [26.4985, 80.2610],
  'Govind Nagar': [26.4410, 80.3090],
  'Arya Nagar': [26.4850, 80.3150],
  'Varanasi North': [25.3400, 83.0100],
  'Varanasi South': [25.3000, 83.0000],
  'Varanasi Cantt': [25.3200, 82.9800],
  'Rohaniya': [25.2750, 82.9350],
  'Prayagraj North': [25.4600, 81.8500],
  'Prayagraj South': [25.4200, 81.8350],
  'Prayagraj West': [25.4450, 81.8050],
  'New Delhi': [28.6139, 77.2090],
  'Delhi Cantt': [28.5920, 77.1430],
  'R.K. Puram': [28.5640, 77.1750],
  'Chandni Chowk': [28.6506, 77.2303],
  'Matia Mahal': [28.6420, 77.2360],
  'Ballimaran': [28.6530, 77.2240],
  'Kalkaji': [28.5494, 77.2588],
  'Malviya Nagar': [28.5345, 77.2110],
  'Greater Kailash': [28.5482, 77.2380],
  'Shantinagar': [12.9600, 77.5900],
  'Shivajinagar': [12.9850, 77.6050],
  'BTM Layout': [12.9165, 77.6101],
  'Malleshwaram': [13.0055, 77.5692],
  'Krishnaraja': [12.2900, 76.6500],
  'Chamaraja': [12.3100, 76.6400],
  'Narasimharaja': [12.3300, 76.6600],
};

// Reusable Wards & Localities per Constituency
export const CONSTITUENCY_WARDS_LOCALITIES = {
  'Hubli-Dharwad': [
    { ward: 'Ward 24 – Vidyanagar', localities: ['Vidyanagar', 'BVB / KLE Campus', 'Shirur Park', 'Tolankere'] },
    { ward: 'Ward 28 – Keshwapur', localities: ['Keshwapur', 'Kusugal Road', 'Bengeri', 'Madhavpur'] },
    { ward: 'Ward 35 – Gokul Road', localities: ['Gokul Road', 'Akshay Park', 'Airport Road', 'Tarihal'] },
    { ward: 'Ward 19 – Unkal & Navanagar', localities: ['Unkal', 'Navanagar', 'Amargol', 'APMC Yard'] },
    { ward: 'Ward 42 – Deshpande Nagar', localities: ['Deshpande Nagar', 'Koppikar Road', 'Lamington Road', 'Station Road'] },
    { ward: 'Ward 51 – Old Hubballi', localities: ['Old Hubballi', 'CBT', 'Karwar Road', 'Anand Nagar'] },
    { ward: 'Ward 10 – Sattur & Rayapur', localities: ['Sattur', 'SDM Medical Area', 'Rayapur', 'Lakamanahalli'] },
    { ward: 'Ward 05 – Sapthapur & Jubilee Circle', localities: ['Sapthapur', 'Jubilee Circle', 'Subhash Road', 'KCD Circle'] },
    { ward: 'Ward 08 – Malamaddi & Kelgeri', localities: ['Malamaddi', 'Kelgeri', 'Toll Naka', 'Gandhinagar'] },
  ],
};

export function getWardsForConstituency(constituency) {
  return CONSTITUENCY_WARDS_LOCALITIES[constituency] || [];
}

export const REJECTION_REASONS = [
  'Invalid or misleading complaint',
  'Insufficient or unsatisfactory complaint information',
  'Mismatch between uploaded photograph and reported issue',
  'Duplicate or already-logged complaint',
  'Unable to verify location or issue on inspection',
];

/**
 * Computes consistent complaint lifecycle timestamps & resolution duration.
 * - Unresolved complaints return "Awaiting Resolution".
 * - Rejected complaints return "Rejected (Not Resolved)".
 * - Resolved complaints compute exact days between created_at and resolved_at.
 */
export function getResolutionMetrics(complaint) {
  if (!complaint) {
    return {
      submittedAt: null,
      assignedAt: null,
      workStartedAt: null,
      resolvedAt: null,
      resolutionDays: null,
      resolutionLabel: 'Awaiting Resolution',
    };
  }

  const submittedAt = complaint.created_at ? new Date(complaint.created_at) : null;
  const assignedAt = complaint.assigned_at ? new Date(complaint.assigned_at) : null;
  const workStartedAt = complaint.work_started_at ? new Date(complaint.work_started_at) : null;
  const resolvedAt = complaint.resolved_at ? new Date(complaint.resolved_at) : null;

  if (complaint.status === 'rejected') {
    return {
      submittedAt,
      assignedAt,
      workStartedAt,
      resolvedAt: null,
      resolutionDays: null,
      resolutionLabel: 'Rejected (Not Resolved)',
    };
  }

  if (complaint.status !== 'resolved' || !submittedAt || !resolvedAt) {
    return {
      submittedAt,
      assignedAt,
      workStartedAt,
      resolvedAt: null,
      resolutionDays: null,
      resolutionLabel: 'Awaiting Resolution',
    };
  }

  const diffMs = Math.max(0, resolvedAt.getTime() - submittedAt.getTime());
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDaysExact = diffMs / (1000 * 60 * 60 * 24);

  let resolutionLabel;
  if (diffHours < 24) {
    const hrs = Math.max(1, Math.round(diffHours));
    resolutionLabel = `Same Day (${hrs} hr${hrs === 1 ? '' : 's'})`;
  } else {
    const rounded = Number(diffDaysExact.toFixed(1));
    resolutionLabel = `${rounded} day${rounded === 1 ? '' : 's'}`;
  }

  return {
    submittedAt,
    assignedAt,
    workStartedAt,
    resolvedAt,
    resolutionDays: Number(diffDaysExact.toFixed(2)),
    resolutionLabel,
  };
}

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
