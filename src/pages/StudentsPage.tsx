import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, QrCode, Search, Printer, ScanBarcode } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { normalizeArabic } from '../lib/normalizeArabic';
import { errorMessage } from '../lib/errors';
import { BarcodeCanvas } from '../components/BarcodeCanvas';
import { Button, Card, Input, Label, Select, Spinner, EmptyState, ErrorBanner } from '../components/ui';
import QRModal from '../components/QRModal';
import BarcodeModal from '../components/BarcodeModal';
import type { Group, Student } from '../lib/types';

const emptyForm = { name: '', phone: '', parent_phone: '', group_id: '' };

export default function StudentsPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [qrStudent, setQrStudent] = useState<Student | null>(null);
  const [barcodeStudent, setBarcodeStudent] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [studentsRes, groupsRes] = await Promise.all([
      supabase.from('students').select('*').order('name'),
      supabase.from('groups').select('*').order('name'),
    ]);
    setStudents((studentsRes.data as Student[]) ?? []);
    setGroups((groupsRes.data as Group[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = normalizeArabic(search.trim());
    if (!q) return students;
    return students.filter((s) => normalizeArabic(s.name).includes(q));
  }, [students, search]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({
      name: s.name,
      phone: s.phone ?? '',
      parent_phone: s.parent_phone ?? '',
      group_id: s.group_id ?? '',
    });
    setError('');
    setModalOpen(true);
  };

  const save = async () => {
    setError('');
    if (!form.name.trim()) {
      setError('الاسم مطلوب');
      return;
    }
    const phonePattern = /^[+]?[0-9]{8,15}$/;
    const phoneDigits = (v: string) => v.replace(/[\s-]/g, '');
    if (form.phone.trim() && !phonePattern.test(phoneDigits(form.phone))) {
      setError('رقم الهاتف غير صحيح');
      return;
    }
    if (form.parent_phone.trim() && !phonePattern.test(phoneDigits(form.parent_phone))) {
      setError('رقم الهاتف غير صحيح');
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim() ? phoneDigits(form.phone) : null,
      parent_phone: form.parent_phone.trim() ? phoneDigits(form.parent_phone) : null,
      group_id: form.group_id || null,
    };
    let err = null;
    if (editing) {
      const res = await supabase.from('students').update(payload).eq('id', editing.id);
      err = res.error;
    } else {
      const res = await supabase
        .from('students')
        .insert({ ...payload, qr_code: `ATT-${crypto.randomUUID().slice(0, 8).toUpperCase()}` });
      err = res.error;
    }
    setSaving(false);
    if (err) {
      setError(`تعذر الحفظ: ${errorMessage(err)}`);
      return;
    }
    setModalOpen(false);
    load();
  };

  const remove = async (s: Student) => {
    if (!confirm('حذف الطالب؟ سيُحذف سجل حضوره في كل الجلسات السابقة.')) return;
    const { error: err } = await supabase.from('students').delete().eq('id', s.id);
    if (err) {
      alert(`تعذر الحذف: ${errorMessage(err)}`);
      return;
    }
    load();
  };

  const groupName = (id: string | null) => groups.find((g) => g.id === id)?.name ?? '—';

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم..."
            className="w-full rounded-xl border-2 border-gray-200 bg-white pr-10 pl-4 py-3 text-base focus:border-brand-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <Link to="/print">
            <Button variant="secondary">
              <Printer size={20} />
              بطاقات QR
            </Button>
          </Link>
          <Link to="/barcodes">
            <Button variant="secondary">
              <Printer size={20} />
              طباعة الباركود
            </Button>
          </Link>
          <Button onClick={openAdd}>
            <Plus size={20} />
            إضافة طالب
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState message={search ? 'لا نتائج مطابقة للبحث' : 'لا يوجد طلاب بعد'} />
      ) : (
        <Card className="divide-y divide-gray-100">
          {filtered.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-[140px]">
                <div className="text-lg font-bold text-brand-900">{s.name}</div>
                <div className="text-sm text-gray-500">
                  {groupName(s.group_id)}
                  {s.phone ? ` • ${s.phone}` : ''}
                </div>
                {s.code && (
                  <div className="mt-1 flex items-center gap-2">
                    <BarcodeCanvas value={s.code} height={28} />
                    <span className="text-xs text-gray-400" dir="ltr">{s.code}</span>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setBarcodeStudent(s)}
                  title="الباركود"
                  className="rounded-xl bg-brand-50 p-2.5 text-brand-700 hover:bg-brand-100"
                >
                  <ScanBarcode size={20} />
                </button>
                <button
                  onClick={() => setQrStudent(s)}
                  title="رمز QR"
                  className="rounded-xl bg-brand-50 p-2.5 text-brand-700 hover:bg-brand-100"
                >
                  <QrCode size={20} />
                </button>
                <button
                  onClick={() => openEdit(s)}
                  title="تعديل"
                  className="rounded-xl bg-gray-100 p-2.5 text-gray-600 hover:bg-gray-200"
                >
                  <Pencil size={20} />
                </button>
                {profile?.role === 'admin' && (
                  <button
                    onClick={() => remove(s)}
                    title="حذف"
                    className="rounded-xl bg-red-50 p-2.5 text-red-600 hover:bg-red-100"
                  >
                    <Trash2 size={20} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-6 sm:rounded-2xl">
            <h3 className="mb-4 text-xl font-extrabold text-brand-900">
              {editing ? 'تعديل طالب' : 'إضافة طالب'}
            </h3>
            <div className="space-y-3">
              <div>
                <Label>الاسم</Label>
                <Input value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
              </div>
              <div>
                <Label>رقم الهاتف</Label>
                <Input value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
              </div>
              <div>
                <Label>هاتف ولي الأمر</Label>
                <Input
                  value={form.parent_phone}
                  onChange={(v) => setForm({ ...form, parent_phone: v })}
                />
              </div>
              <div>
                <Label>المجموعة</Label>
                <Select
                  value={form.group_id}
                  onChange={(v) => setForm({ ...form, group_id: v })}
                  options={[
                    { value: '', label: 'بدون مجموعة' },
                    ...groups.map((g) => ({ value: g.id, label: g.name })),
                  ]}
                />
              </div>
              <ErrorBanner message={error} />
              <div className="flex gap-2 pt-2">
                <Button onClick={save} disabled={saving} className="flex-1">
                  {saving ? 'جارٍ الحفظ...' : 'حفظ'}
                </Button>
                <Button variant="secondary" onClick={() => setModalOpen(false)} className="flex-1">
                  إلغاء
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {qrStudent && <QRModal student={qrStudent} groupName={groupName(qrStudent.group_id)} onClose={() => setQrStudent(null)} />}

      {barcodeStudent && (
        <BarcodeModal
          student={barcodeStudent}
          groupName={groupName(barcodeStudent.group_id)}
          onClose={() => setBarcodeStudent(null)}
        />
      )}
    </div>
  );
}
