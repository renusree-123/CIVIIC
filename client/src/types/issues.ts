export type IssueCategory =
  | 'roads'
  | 'water'
  | 'electricity'
  | 'sanitation'
  | 'public_safety'
  | 'parks'
  | 'other';

export type IssueStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type IssuePriority = 'low' | 'medium' | 'high' | 'critical';

export const ISSUE_CATEGORY_OPTIONS: { value: IssueCategory; label: string }[] =
  [
    { value: 'roads', label: 'Roads & Infrastructure' },
    { value: 'water', label: 'Water Supply' },
    { value: 'electricity', label: 'Electricity & Streetlights' },
    { value: 'sanitation', label: 'Sanitation & Waste' },
    { value: 'public_safety', label: 'Public Safety' },
    { value: 'parks', label: 'Parks & Public Spaces' },
    { value: 'other', label: 'Other' },
  ];

export const ISSUE_STATUS_OPTIONS: { value: IssueStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export const ISSUE_PRIORITY_OPTIONS: {
  value: IssuePriority;
  label: string;
}[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export interface IssueLocation {
  address?: string;
  ward: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinates?: { lat: number; lng: number } | null;
  approximateLocation?: string;
  approximateCoordinates?: { lat: number; lng: number } | null;
  googleMapsUrl: string | null;
}

export interface IssueUserRef {
  id?: string;
  name: string;
  role?: string;
}

export interface IssueDepartmentRef {
  id?: string;
  name: string;
  code: string;
}

export interface IssueItem {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  images: string[];
  location: IssueLocation;
  status: IssueStatus;
  priority: IssuePriority;
  creator: IssueUserRef | null;
  assignee?: IssueUserRef | null;
  department: IssueDepartmentRef | null;
  voteCount: number;
  hasUpvoted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IssuesListResponse {
  issues: IssueItem[];
  pagination: PaginationMeta;
}

export interface IssueComment {
  id: string;
  issueId: string;
  author: IssueUserRef | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export type ComplaintActivityType =
  | 'complaint_created'
  | 'department_assigned'
  | 'staff_assigned'
  | 'status_changed'
  | 'staff_progress_update'
  | 'complaint_resolved'
  | 'complaint_reopened';

export interface ComplaintActivityItem {
  id: string;
  issueId: string;
  actionType: ComplaintActivityType;
  description: string;
  performedBy: { name: string; role: string } | null;
  timestamp: string;
  metadata: Record<string, string | null>;
}

export interface IssueStatusBreakdown {
  open: number;
  in_progress: number;
  resolved: number;
  closed: number;
}

export interface CitizenIssueStats {
  totalIssues: number;
  pendingIssues: number;
  inProgressIssues: number;
  resolvedIssues: number;
  issuesByStatus: IssueStatusBreakdown;
}

export interface StaffDepartmentStats {
  totalIssues: number;
  assignedToMeCount: number;
  pendingIssues: number;
  inProgressIssues: number;
  resolvedIssues: number;
  issuesByStatus: IssueStatusBreakdown;
}
