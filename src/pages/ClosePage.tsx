import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Copy, Check, XCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Card, Spinner, EmptyState } from '../components/ui';
import { formatTime, formatDate, toArabicDigits } from '../lib/format';
import { errorMessage } from '../lib/errors';
import type { AttendanceRecord, Group, Session, Student } from '../lib/types';

export default function ClosePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const load = useCallback(async () => {
    if (!sessionId) return;
    const [sessionRes, recordsRes] = await Promise.all([
      supabase.from('sessions').select('*').eq('id', sessionId).maybeSingle(),
      supabase.from('attendance').select('*').eq('session_id', sessionId),
    ]);
    const s = sessionRes.data as Session | null;
    if (!s) {
      setLoading(false);
      return;
    }
    setSession(s);
    setRecords((recordsRes.data as AttendanceRecord[]) ?? []);
    const [groupRes, studentsRes] = await Promise.all([
      supabase.from('groups').select('*').eq('id', s.group_id).maybeSingle(),
      supabase.from('students').select('*').eq('group_id', s.group_id).order('name'),
    ]);
    setGroup((groupRes.data as Group) ?? null);
    setStudents((studentsRes.data as Student[]) ?? []);
    setLoading(false);
  }, [sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  const absentStudents = useMemo(() => {
    const presentIds = new Set(records.filter((r) => r.status === 'present').map((r) => r.student_id));
    return students.filter((s) => !presentIds.has(s.id));
  }, [records, students]);

  const presentCount = students.length - absentStudents.length;

  // If session still open, close it now (mark remaining as absent)
  const finalize = async () => {
    if (!session || session.closed_at) return;
    setClosing(true);
    if (absentStudents.length > 0) {
      const { error } = await supabase.from('attendance').insert(
        absentStudents.map((s) => ({
          session_id: session.id,
          student_id: s.id,
          status: 'absent' as const,
        }))
      );
      if (error && error.code !== '23505') {
        setClosing(false);
        alert(`تعذر تسجيل الغياب: ${errorMessage(error)}`);
        return;
      }
    }
    const { error: closeErr } = await supabase
      .from('sessions')
      .update({ closed_at: new Date().toISOString() })
      .eq('id', session.id)
      .is('closed_at', null);
    setClosing(false);
    if (closeErr) {
      alert(`تعذر إغلاق الجلسة: ${errorMessage(closeErr)}`);
      return;
    }
    alert('تم إغلاق الجلسة بنجاح');
    load();
  };

  const whatsappMessage = (studentName: string) => {
    return `السلام عليكم ورحمة الله\nولي أمر الطالب/ة: ${studentName}\nنود إعلامكم بأن الطالب/ة كان غائبًا عن جلسة ${group?.name ?? ''} يوم ${formatDate(session!.date)} الساعة ${formatTime(session!.started_at)}.\nيرجى التواصل معنا في حال وجود أي ملاحظة.\nشكرًا لكم.`;
  };

  const copyMessage = async (student: Student) => {
    try {
      await navigator.clipboard.writeText(whatsappMessage(student.name));
      setCopiedId(student.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      alert('تعذر النسخ، انسخ الرسالة يدويًا');
    }
  };

  const normalizeWaNumber = (raw: string): string => {
    let digits = raw.replace(/[\s\-()]/g, '');
    if (digits.startsWith('+')) digits = digits.slice(1);
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('0')) digits = '20' + digits.slice(1);
    return digits;
  };

  const openWhatsapp = (student: Student) => {
    if (!student.parent_phone?.trim()) {
      alert('لا يوجد رقم هاتف لولي الأمر لهذا الطالب. تم نسخ الرسالة بدلاً من ذلك.');
      copyMessage(student);
      return;
    }
    const number = normalizeWaNumber(student.parent_phone);
    const url = `https://wa.me/${number}?text=${encodeURIComponent(whatsappMessage(student.name))}`;
    window.open(url, '_blank');
  };

  if (loading) return <Spinner />;
  if (!session) return <EmptyState message="الجلسة غير موجودة" />;

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Card className="p-5 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
          <Check size={28} className="text-green-600" />
        </div>
        <h2 className="text-2xl font-extrabold text-brand-900">
          {session.closed_at ? 'تم إغلاق الجلسة' : closing ? 'جارٍ الإغلاق...' : 'جلسة مفتوحة — للمعاينة'}
        </h2>
        <p className="mt-1 text-lg text-gray-500">{group?.name}</p>
        <div className="mt-4 flex justify-center gap-3">
          <div className="rounded-xl bg-green-50 px-4 py-2">
            <span className="text-xl font-extrabold text-green-700">{toArabicDigits(presentCount)}</span>
            <span className="mr-1 text-sm text-gray-500">حاضر</span>
          </div>
          <div className="rounded-xl bg-red-50 px-4 py-2">
            <span className="text-xl font-extrabold text-red-600">{toArabicDigits(absentStudents.length)}</span>
            <span className="mr-1 text-sm text-gray-500">غائب</span>
          </div>
        </div>
        {!session.closed_at && !closing && (
          <Button onClick={finalize} className="mt-4 w-full">
            إغلاق الجلسة الآن
          </Button>
        )}
      </Card>

      <Card className="p-5">
        <h3 className="mb-3 flex items-center gap-2 text-xl font-extrabold text-brand-900">
          <XCircle size={22} className="text-red-500" />
          قائمة الغائبين ({toArabicDigits(absentStudents.length)})
        </h3>
        {absentStudents.length === 0 ? (
          <EmptyState message="لا يوجد غياب اليوم، أحسنت!" />
        ) : (
          <div className="space-y-3">
            {absentStudents.map((s) => (
              <div key={s.id} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-lg font-bold text-brand-900">{s.name}</span>
                  <Button variant="secondary" onClick={() => openWhatsapp(s)} className="px-4 py-2 text-sm">
                    {copiedId === s.id ? (
                      <>
                        <Check size={16} className="text-green-600" />
                        تم النسخ
                      </>
                    ) : (
                      <>
                        <Copy size={16} />
                        إرسال واتساب لولي الأمر
                      </>
                    )}
                  </Button>
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-gray-400">معاينة الرسالة</summary>
                  <p className="mt-2 whitespace-pre-line rounded-lg bg-white p-3 text-sm leading-7 text-gray-600">
                    {whatsappMessage(s.name)}
                  </p>
                </details>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => navigate('/')} className="flex-1">
          العودة للرئيسية
        </Button>
        <Button variant="secondary" onClick={() => navigate('/reports')} className="flex-1">
          التقارير
        </Button>
      </div>
    </div>
  );
}
