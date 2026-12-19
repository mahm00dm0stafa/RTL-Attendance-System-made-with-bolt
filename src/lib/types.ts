export type Role = 'admin' | 'teacher';

export interface StaffProfile {
  id: string;
  name: string;
  role: Role;
}

export interface Group {
  id: string;
  name: string;
  teacher_id: string | null;
  schedule_note: string | null;
}

export interface Student {
  id: string;
  name: string;
  phone: string | null;
  parent_phone: string | null;
  group_id: string | null;
  qr_code: string;
  code: string | null;
}

export interface Session {
  id: string;
  group_id: string;
  teacher_id: string | null;
  date: string;
  started_at: string;
  closed_at: string | null;
}

export interface AttendanceRecord {
  id: string;
  session_id: string;
  student_id: string;
  status: 'present' | 'absent';
  scanned_at: string;
}
