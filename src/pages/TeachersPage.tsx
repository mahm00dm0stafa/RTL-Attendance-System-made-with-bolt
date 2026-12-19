import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Plus, UserRoundX, Trash2, UserRoundCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Card, Input, Label, Spinner, EmptyState, ErrorBanner } from '../components/ui';
import { errorMessage } from '../lib/errors';
import type { StaffProfile } from '../lib/types';

interface TeacherRow {
  id: string;
  name: string;
  email: string | null;
  role: string;
  active: boolean;
}

const emptyForm = { name: '', email: '', password: '' };

export default function TeachersPage() {
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [teachers, setTeachers] = useState<TeacherRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const { data: me } = await supabase
      .from('teachers')
      .select('role')
      .eq('id', userData.user?.id ?? '')
      .maybeSingle();
    if (me?.role !== 'admin') {
      setForbidden(true);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('teachers')
      .select('id, name, email, role, active')
      .order('name');
    setTeachers((data as TeacherRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createTeacher = async () => {
    setError('');
    if (!form.name.trim()) {
      setError('اسم المعلم مطلوب');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('البريد الإلكتروني غير صحيح');
      return;
    }
    if (form.password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    setSaving(true);
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setSaving(false);
      setError('انتهت الجلسة، أعد تسجيل الدخول');
      return;
    }
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-teacher`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'create',
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      }),
    });
    const payload = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(payload?.error ?? 'تعذر إنشاء حساب المعلم');
      return;
    }
    setForm(emptyForm);
    load();
  };

  const toggleActive = async (t: TeacherRow) => {
    const { error: err } = await supabase
      .from('teachers')
      .update({ active: !t.active })
      .eq('id', t.id);
    if (err) {
      alert(`تعذر التعديل: ${errorMessage(err)}`);
      return;
    }
    load();
  };

  const removeTeacher = async (t: TeacherRow) => {
    if (!confirm(`حذف حساب المعلم ${t.name}؟ لا يمكن التراجع.`)) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      alert('انتهت الجلسة، أعد تسجيل الدخول');
      return;
    }
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manage-teacher`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'remove', teacherId: t.id }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(payload?.error ?? 'تعذر حذف حساب المعلم');
      return;
    }
    load();
  };

  if (loading) return <Spinner />;
  if (forbidden) return <EmptyState message="هذه الشاشة للمشرف فقط" />;

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold text-brand-900">إضافة معلم</h2>
        <Button variant="secondary" onClick={() => window.history.back()}>
          <ArrowRight size={20} />
          رجوع
        </Button>
      </div>

      <Card className="p-5">
        <div className="space-y-3">
          <div>
            <Label>الاسم</Label>
            <Input value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
          </div>
          <div>
            <Label>البريد الإلكتروني</Label>
            <Input
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              type="email"
              placeholder="example@mail.com"
              dir="ltr"
            />
          </div>
          <div>
            <Label>كلمة المرور</Label>
            <Input
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
              type="password"
              placeholder="••••••••"
              dir="ltr"
            />
          </div>
          <ErrorBanner message={error} />
          <Button onClick={createTeacher} disabled={saving} className="w-full">
            <Plus size={20} />
            {saving ? 'جارٍ الإنشاء...' : 'إنشاء حساب المعلم'}
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="mb-3 text-lg font-extrabold text-brand-900">المعلمون</h3>
        {teachers.length === 0 ? (
          <EmptyState message="لا يوجد معلمون بعد" />
        ) : (
          <div className="divide-y divide-gray-100">
            {teachers.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="text-base font-bold text-brand-900">
                    {t.name || 'بدون اسم'}
                    <span className="mr-2 rounded-md bg-brand-50 px-2 py-0.5 text-xs text-brand-600">
                      {t.role === 'admin' ? 'مشرف' : 'معلم'}
                    </span>
                    {!t.active && (
                      <span className="mr-2 rounded-md bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
                        معطّل
                      </span>
                    )}
                  </div>
                  <div className="truncate text-sm text-gray-500" dir="ltr">
                    {t.email ?? '—'}
                  </div>
                </div>
                {t.role !== 'admin' && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => toggleActive(t)}
                      title={t.active ? 'تعطيل' : 'تفعيل'}
                      className="rounded-lg bg-amber-50 p-2 text-amber-600 hover:bg-amber-100"
                    >
                      {t.active ? <UserRoundX size={18} /> : <UserRoundCheck size={18} />}
                    </button>
                    <button
                      onClick={() => removeTeacher(t)}
                      title="حذف"
                      className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
