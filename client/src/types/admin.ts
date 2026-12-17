import type { IssueCategory, IssuePriority } from './issues';

export interface AdminDepartmentStat {
  departmentId: string | null;
  departmentName: string;
  departmentCode: string | null;
  count: number;
}

export interface AdminMonthlyTrendItem {
  month: string;
  label: string;
  count: number;
  resolvedCount: number;
}

export interface AdminStats {
  totalIssues: number;
  issuesByStatus: {
    open: number;
    in_progress: number;
    resolved: number;
    closed: number;
  };
  issuesByPriority: Record<IssuePriority, number>;
  issuesByCategory: Record<IssueCategory, number>;
  issuesByDepartment: AdminDepartmentStat[];
  monthlyTrends?: AdminMonthlyTrendItem[];
  totalResolved?: number;
  resolutionRate?: number;
  averageResolutionHours?: number;
  totalCitizens: number;
  totalDepartmentStaff: number;
  totalActiveDepartments: number;
}

export interface AdminDepartment {
  id: string;
  name: string;
  code: string;
  description: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  slaHours: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateDepartmentInput {
  name: string;
  code: string;
  description: string;
  contactEmail?: string;
  contactPhone?: string;
  slaHours?: number;
}

export interface UpdateDepartmentInput {
  name?: string;
  code?: string;
  description?: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  slaHours?: number;
  isActive?: boolean;
}

export interface AdminDepartmentResponse {
  department: AdminDepartment;
}

export interface AdminStaff {
  id: string;
  name: string;
  email: string;
  role?: 'department_staff';
  departmentId: string | null;
  phone?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateStaffInput {
  name: string;
  email: string;
  password: string;
  departmentId: string;
  phone?: string;
}

export interface UpdateStaffInput {
  name?: string;
  email?: string;
  departmentId?: string;
  phone?: string | null;
  isActive?: boolean;
}

export interface AdminStaffMemberResponse {
  staff: AdminStaff;
}

export interface AdminDepartmentsResponse {
  departments: AdminDepartment[];
}

export interface AdminStaffResponse {
  staff: AdminStaff[];
}
