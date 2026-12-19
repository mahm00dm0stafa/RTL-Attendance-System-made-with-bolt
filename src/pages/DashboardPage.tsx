import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, Users, CalendarDays, Percent, Play, Trash2, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Card, Button, Spinner, EmptyState } from '../components/ui';
import { formatTime, toArabicDigits, todayLocalDate } from '../lib/format';
import { errorMessage } from '../lib/errors';
import type { Group, Session, Student } from '../lib/types';

export default function DashboardPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<Group[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [todaySessions, setTodaySessions] = useState<Session[]>([]);
  const [presentCount, setPresentCount] = useState(0);
  const [startingId, setStartingId] = useState<string | null>(null);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    const [groupsRes, studentsRes, sessionsRes] = await Promise.all([
      supabase.from('groups').select('*').order('name'),
      supabase.from('students').select('id'),
      supabase
        .from('sessions')
        .select('*')
        .eq('date', todayLocalDate())
        .order('started_at', { ascending: false }),
    ]);
    setGroups((groupsRes.data as Group[]) ?? []);
    setStudents((studentsRes.data as Student[]) ?? []);
    const sessions = (sessionsRes.data as Session[]) ?? [];
    setTodaySessions(sessions);

    if (sessions.length > 0) {
      const { data } = await supabase
        .from('attendance')
        .select('student_id')
        .in('session_id', sessions.map((s) => s.id))
        .eq('status', 'present');
      const rows = (data as { student_id: string }[]) ?? [];
      const uniquePresent = new Set(rows.map((r) => r.student_id));
      setPresentCount(uniquePresent.size);
    } else {
      setPresentCount(0);
    }
    setLoading(false);
  };

  const startSession = async (groupId: string) => {
    const { data: userData } = await supabase.auth.getUser();
    const { data: openExisting } = await supabase
      .from('sessions')
      .select('id')
      .eq('group_id', groupId)
      .eq('date', todayLocalDate())
      .is('closed_at', null)
      .limit(1)
      .maybeSingle();
    if (openExisting && !confirm('توجد جلسة مفتوحة لهذه المجموعة اليوم. فتح جلسة أخرى؟')) {
      return;
    }
    setStartingId(groupId);
    const { data, error } = await supabase
      .from('sessions')
      .insert({
        group_id: groupId,
        teacher_id: userData.user?.id ?? null,
        date: todayLocalDate(),
      })
      .select()
      .maybeSingle();
    if (error || !data) {
      setStartingId(null);
      alert(`تعذر بدء الجلسة: ${error ? errorMessage(error) : 'لم يتم إنشاء الجلسة'}`);
      return;
    }
    setStartingId(null);
    alert(`تم بدء جلسة ${groups.find((g) => g.id === groupId)?.name ?? ''} بنجاح`);
    navigate(`/scan/${data.id}`);
  };

  const deleteSession = async (s: Session) => {
    if (!confirm('حذف الجلسة وكل سجلات الحضور المرتبطة بها؟')) return;
    const { error } = await supabase.from('sessions').delete().eq('id', s.id);
    if (error) {
      alert(`تعذر حذف الجلسة: ${errorMessage(error)}`);
      return;
    }
    load();
  };

  if (loading) return <Spinner />;

  const attendanceRate =
    students.length > 0
      ? Math.min(100, Math.round((presentCount / students.length) * 100))
      : 0;

  const stats = [
    { icon: CalendarDays, label: 'جلسات اليوم', value: todaySessions.length },
    { icon: Users, label: 'عدد الطلاب', value: students.length },
    { icon: Percent, label: 'نسبة حضور اليوم', value: `${attendanceRate}٪` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <Card key={s.label} className="p-4 text-center">
            <s.icon className="mx-auto mb-2 text-brand-600" size={28} />
            <div className="text-2xl font-extrabold text-brand-900">
              {typeof s.value === 'number' ? toArabicDigits(s.value) : s.value}
            </div>
            <div className="mt-1 text-sm text-gray-500">{s.label}</div>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold text-brand-900">
          <Play size={22} className="text-brand-600" />
          بدء جلسة جديدة
        </h2>
        {groups.length === 0 ? (
          <EmptyState message="لا توجد مجموعات بعد. أنشئ مجموعة أولاً." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <Button
                key={g.id}
                onClick={() => startSession(g.id)}
                disabled={startingId === g.id}
                className="w-full justify-start"
              >
                <QrCode size={20} />
                <span className="flex-1 text-right">
                  {startingId === g.id ? 'جارٍ البدء...' : g.name}
                </span>
              </Button>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-4 text-xl font-extrabold text-brand-900">جلسات اليوم</h2>
        {todaySessions.length === 0 ? (
          <EmptyState message="لا توجد جلسات اليوم بعد." />
        ) : (
          <div className="space-y-3">
            {todaySessions.map((s) => {
              const group = groups.find((g) => g.id === s.group_id);
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 p-4"
                >
                  <div>
                    <div className="text-lg font-bold text-brand-900">{group?.name ?? 'مجموعة'}</div>
                    <div className="text-sm text-gray-500">
                      بدأت {formatTime(s.started_at)}
                      {s.closed_at ? ` • أُغلقت ${formatTime(s.closed_at)}` : ' • مفتوحة'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.closed_at ? (
                      <span className="rounded-lg bg-gray-200 px-3 py-1 text-sm font-bold text-gray-600">
                        مغلقة
                      </span>
                    ) : (
                      <Button onClick={() => navigate(`/scan/${s.id}`)} className="px-4 py-2">
                        متابعة
                      </Button>
                    )}
                    {profile?.role === 'admin' && (
                      <button
                        onClick={() => deleteSession(s)}
                        title="حذف الجلسة"
                        className="rounded-xl bg-red-50 p-2.5 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {profile?.role === 'admin' && (
        <button
          onClick={() => navigate('/teachers')}
          className="w-full rounded-2xl border-2 border-dashed border-brand-200 bg-white p-4 flex items-center justify-center gap-2 text-base font-bold text-brand-700 hover:bg-brand-50 transition-colors"
        >
          <UserPlus size={20} />
          إضافة معلم
        </button>
      )}

      {profile && (
        <p className="text-center text-sm text-gray-400">
          {profile.name || 'مرحبًا'} • {profile.role === 'admin' ? 'مدير' : 'معلم'}
        </p>
      )}
    </div>
  );
}
