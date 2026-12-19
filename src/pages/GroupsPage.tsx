import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Pencil, Users, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Card, Input, Label, Select, Spinner, EmptyState, ErrorBanner } from '../components/ui';
import { errorMessage } from '../lib/errors';
import type { Group } from '../lib/types';
import type { StaffProfile } from '../lib/types';

interface TeacherOption {
  id: string;
  name: string;
  email: string | null;
  role: string;
  active: boolean;
}

function buildTeacherOptions(teachers: TeacherOption[]) {
  const seen = new Set<string>();
  const options: { value: string; label: string }[] = [];
  teachers.forEach((t) => {
    if (!t.name?.trim() || t.active === false || seen.has(t.id)) return;
    seen.add(t.id);
    const label = t.email ? `${t.name} (${t.email})` : t.name;
    options.push({ value: t.id, label });
  });
  return options;
}

export default function GroupsPage() {
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<Group[]>([]);
  const [students, setStudents] = useState<{ id: string; name: string; group_id: string | null }[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Group | null>(null);
  const [name, setName] = useState('');
  const [scheduleNote, setScheduleNote] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [assignGroup, setAssignGroup] = useState<Group | null>(null);
  const [assignStudentId, setAssignStudentId] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    const [groupsRes, studentsRes, teachersRes, profileRes] = await Promise.all([
      supabase.from('groups').select('*').order('name'),
      supabase.from('students').select('id, name, group_id').order('name'),
      supabase.from('teachers').select('id, name, email, role, active').order('name'),
      supabase.auth.getUser(),
    ]);
    setGroups((groupsRes.data as Group[]) ?? []);
    setStudents((studentsRes.data as { id: string; name: string; group_id: string | null }[]) ?? []);
    setTeachers((teachersRes.data as TeacherOption[]) ?? []);
    if (profileRes.data.user) {
      const { data } = await supabase
        .from('teachers')
        .select('id, name, role')
        .eq('id', profileRes.data.user.id)
        .maybeSingle();
      setProfile((data as StaffProfile) ?? null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setScheduleNote('');
    setTeacherId('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (g: Group) => {
    setEditing(g);
    setName(g.name);
    setScheduleNote(g.schedule_note ?? '');
    setTeacherId(g.teacher_id ?? '');
    setError('');
    setModalOpen(true);
  };

  const save = async () => {
    setError('');
    if (!name.trim()) {
      setError('اسم المجموعة مطلوب');
      return;
    }
    setSaving(true);
    const payload = {
      name: name.trim(),
      schedule_note: scheduleNote.trim() || null,
      teacher_id: teacherId || null,
    };
    let err = null;
    if (editing) {
      const res = await supabase.from('groups').update(payload).eq('id', editing.id);
      err = res.error;
    } else {
      const res = await supabase.from('groups').insert(payload);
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

  const assignStudent = async (group: Group) => {
    if (!assignStudentId) return;
    const { error: err } = await supabase
      .from('students')
      .update({ group_id: group.id })
      .eq('id', assignStudentId);
    if (err) {
      alert(`تعذر إضافة الطالب: ${errorMessage(err)}`);
      return;
    }
    setAssignStudentId('');
    load();
  };

  const removeFromGroup = async (studentId: string) => {
    const { error: err } = await supabase.from('students').update({ group_id: null }).eq('id', studentId);
    if (err) {
      alert(`تعذر نقل الطالب: ${errorMessage(err)}`);
      return;
    }
    load();
  };

  const teacherName = (id: string | null) => teachers.find((t) => t.id === id)?.name || '—';

  const deleteGroup = async (g: Group) => {
    if (!confirm('حذف المجموعة؟ سيصبح طلابها بدون مجموعة.')) return;
    const { error: err } = await supabase.from('groups').delete().eq('id', g.id);
    if (err) {
      alert(`تعذر حذف المجموعة: ${errorMessage(err)}`);
      return;
    }
    load();
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={openAdd}>
          <Plus size={20} />
          مجموعة جديدة
        </Button>
      </div>

      {groups.length === 0 ? (
        <EmptyState message="لا توجد مجموعات بعد" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map((g) => {
            const members = students.filter((s) => s.group_id === g.id);
            return (
              <Card key={g.id} className="p-5">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <h3 className="text-xl font-extrabold text-brand-900">{g.name}</h3>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEdit(g)}
                      className="rounded-lg bg-gray-100 p-2 text-gray-600 hover:bg-gray-200"
                      title="تعديل"
                    >
                      <Pencil size={18} />
                    </button>
                    {profile?.role === 'admin' && (
                      <button
                        onClick={() => deleteGroup(g)}
                        className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100"
                        title="حذف"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </div>
                {g.schedule_note && <p className="mb-1 text-sm text-gray-500">{g.schedule_note}</p>}
                <p className="mb-3 flex items-center gap-1 text-sm text-gray-500">
                  <Users size={14} />
                  المعلم: {teacherName(g.teacher_id)} • {members.length} طالب
                </p>

                <div className="mb-3 flex flex-wrap gap-2">
                  {members.length === 0 && (
                    <span className="text-sm text-gray-400">لا يوجد طلاب في هذه المجموعة</span>
                  )}
                  {members.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-bold text-brand-700"
                    >
                      {m.name}
                      <button
                        onClick={() => removeFromGroup(m.id)}
                        className="text-brand-400 hover:text-red-500"
                        title="إزالة من المجموعة"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  <div className="flex-1">
                    <Select
                      value={assignStudentId}
                      onChange={setAssignStudentId}
                      className="py-2 text-sm"
                      options={[
                        { value: '', label: 'اختر طالبًا...' },
                        ...students
                          .filter((s) => s.group_id !== g.id)
                          .map((s) => ({ value: s.id, label: s.name })),
                      ]}
                    />
                    {students.filter((s) => s.group_id !== g.id).length === 0 && (
                      <p className="mt-1 text-sm text-gray-400">لا يوجد طلاب متاحون للإضافة</p>
                    )}
                  </div>
                  <Button onClick={() => assignStudent(g)} disabled={!assignStudentId} className="px-4 py-2">
                    إضافة
                  </Button>
                </div>
                <Button
                  variant="secondary"
                  className="mt-3 w-full"
                  onClick={() => navigate(`/scan/new/${g.id}`)}
                >
                  بدء جلسة لهذه المجموعة
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-6 sm:rounded-2xl">
            <h3 className="mb-4 text-xl font-extrabold text-brand-900">
              {editing ? 'تعديل المجموعة' : 'مجموعة جديدة'}
            </h3>
            <div className="space-y-3">
              <div>
                <Label>اسم المجموعة</Label>
                <Input value={name} onChange={setName} />
              </div>
              <div>
                <Label>ملاحظة الجدول</Label>
                <Input value={scheduleNote} onChange={setScheduleNote} placeholder="مثال: الأحد والثلاثاء - 6 مساءً" />
              </div>
              <div>
                <Label>المعلم</Label>
                <Select
                  value={teacherId}
                  onChange={setTeacherId}
                  options={[
                    { value: '', label: 'بدون معلم' },
                    ...buildTeacherOptions(teachers),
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
    </div>
  );
}
