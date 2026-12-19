import type { PostgrestError } from '@supabase/supabase-js';

export function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) {
    const msg = (e as PostgrestError).message;
    if (msg) return translatePgError(msg);
  }
  if (typeof e === 'string') return translatePgError(e);
  return 'حدث خطأ غير متوقع';
}

function translatePgError(msg: string): string {
  if (msg.includes('duplicate key')) return 'هذا السجل موجود بالفعل';
  if (msg.includes('Only admins can change roles')) return 'فقط المدير يمكنه تغيير الأدوار';
  if (msg.includes('Only admins can create admin')) return 'فقط المدير يمكنه إنشاء حساب مدير';
  if (msg.includes('permission denied')) return 'ليس لديك صلاحية لهذا الإجراء';
  if (msg.includes('row-level security')) return 'ليس لديك صلاحية لهذا الإجراء';
  if (msg.includes('invalid input syntax')) return 'قيمة غير صحيحة في أحد الحقول';
  return msg;
}
