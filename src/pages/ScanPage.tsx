import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import jsQR from 'jsqr';
import { Camera, CameraOff, CheckCircle2, Search, StopCircle, UserCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Card, Input, Spinner, EmptyState } from '../components/ui';
import { formatTime, toArabicDigits } from '../lib/format';
import { normalizeArabic } from '../lib/normalizeArabic';
import { errorMessage } from '../lib/errors';
import type { AttendanceRecord, Group, Session, Student } from '../lib/types';

type Feedback = { kind: 'ok' | 'duplicate' | 'error'; text: string } | null;

export default function ScanPage() {
  const { sessionId, groupId } = useParams<{ sessionId?: string; groupId?: string }>();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const scanningRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState(groupId ?? '');
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [manualQuery, setManualQuery] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [sessionMissing, setSessionMissing] = useState(false);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [deviceScan, setDeviceScan] = useState('');
  const deviceScanRef = useRef<HTMLInputElement>(null);
  const lastCodeRef = useRef<string>('');
  const lastCodeTimeRef = useRef<number>(0);
  const seenStudentIdsRef = useRef<Set<string>>(new Set());

  const loadSessionData = useCallback(async (sid: string) => {
    const [sessionRes, recordsRes] = await Promise.all([
      supabase.from('sessions').select('*').eq('id', sid).maybeSingle(),
      supabase.from('attendance').select('*').eq('session_id', sid).order('scanned_at', { ascending: true }),
    ]);
    if (!sessionRes.data) return null;
    setSession(sessionRes.data as Session);
    setRecords((recordsRes.data as AttendanceRecord[]) ?? []);
    return sessionRes.data as Session;
  }, []);

  const loadStudentsForGroup = useCallback(async (gid: string) => {
    const { data } = await supabase.from('students').select('*').eq('group_id', gid).order('name');
    setStudents((data as Student[]) ?? []);
  }, []);

  useEffect(() => {
    const init = async () => {
      const groupsRes = await supabase.from('groups').select('*').order('name');
      setGroups((groupsRes.data as Group[]) ?? []);

      if (sessionId) {
        const s = await loadSessionData(sessionId);
        if (s) {
          setSelectedGroupId(s.group_id);
          await loadStudentsForGroup(s.group_id);
          const { data: all } = await supabase.from('students').select('*').order('name');
          setAllStudents((all as Student[]) ?? []);
        } else {
          setSessionMissing(true);
        }
      }
      setLoading(false);
    };
    init();
  }, [sessionId, loadSessionData, loadStudentsForGroup]);

  const startNewSession = async () => {
    if (!selectedGroupId) return;
    const { data: userData } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('sessions')
      .insert({ group_id: selectedGroupId, teacher_id: userData.user?.id ?? null })
      .select()
      .maybeSingle();
    if (error || !data) {
      setFeedback({ kind: 'error', text: 'تعذر بدء الجلسة، حاول مرة أخرى' });
      return;
    }
    navigate(`/scan/${data.id}`, { replace: true });
  };

  const markPresent = useCallback(
    async (student: Student, sid: string) => {
      const { error } = await supabase
        .from('attendance')
        .insert({ session_id: sid, student_id: student.id, status: 'present' });
      if (error) {
        if (error.code === '23505') {
          if (!seenStudentIdsRef.current.has(student.id)) {
            seenStudentIdsRef.current.add(student.id);
            setFeedback({ kind: 'duplicate', text: `${student.name}: تم تسجيله بالفعل` });
          }
        } else {
          setFeedback({ kind: 'error', text: `تعذر تسجيل الحضور: ${errorMessage(error)}` });
        }
        return;
      }
      seenStudentIdsRef.current.add(student.id);
      setRecords((prev) => [
        ...prev,
        {
          id: `tmp-${Date.now()}`,
          session_id: sid,
          student_id: student.id,
          status: 'present',
          scanned_at: new Date().toISOString(),
        },
      ]);
      setFeedback({ kind: 'ok', text: `${student.name}: تم تسجيل الحضور` });
    },
    []
  );

  const handleCode = useCallback(
    async (code: string) => {
      if (!session) return;
      const now = Date.now();
      if (code === lastCodeRef.current && now - lastCodeTimeRef.current < 2500) return;
      lastCodeRef.current = code;
      lastCodeTimeRef.current = now;

      const findStudent = (pool: Student[]) =>
        pool.find((s) => s.code === code.trim()) ?? pool.find((s) => s.qr_code === code.trim());

      const student = findStudent(students);
      if (!student) {
        const elsewhere = findStudent(allStudents);
        if (elsewhere) {
          const g = groups.find((gr) => gr.id === elsewhere.group_id);
          setFeedback({
            kind: 'error',
            text: `${elsewhere.name} مسجل في مجموعة ${g?.name ?? 'أخرى'}، وليس في هذه الجلسة`,
          });
        } else {
          setFeedback({ kind: 'error', text: 'رمز غير معروف' });
        }
        return;
      }
      if (records.some((r) => r.student_id === student.id)) {
        if (!seenStudentIdsRef.current.has(student.id)) {
          seenStudentIdsRef.current.add(student.id);
          setFeedback({ kind: 'duplicate', text: `${student.name}: تم تسجيله بالفعل` });
        }
        return;
      }
      await markPresent(student, session.id);
    },
    [session, students, allStudents, groups, records, markPresent]
  );

  const tick = useCallback(() => {
    if (!scanningRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (code?.data) {
          handleCode(code.data);
        }
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [handleCode]);

  const stopCamera = useCallback(() => {
    scanningRef.current = false;
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      scanningRef.current = true;
      setCameraOn(true);
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setCameraError('تعذر فتح الكاميرا. تأكد من منح الإذن للمتصفح.');
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const closeSession = async () => {
    if (!session) return;
    if (!confirm('إغلاق الجلسة وتسجيل كل من لم يُسجل كغائب؟')) return;
    const presentIds = new Set(records.map((r) => r.student_id));
    const absent = students.filter((s) => !presentIds.has(s.id));
    if (absent.length > 0) {
      const { error } = await supabase.from('attendance').insert(
        absent.map((s) => ({
          session_id: session.id,
          student_id: s.id,
          status: 'absent' as const,
        }))
      );
      if (error && error.code !== '23505') {
        alert(`تعذر تسجيل الغياب: ${errorMessage(error)}`);
        return;
      }
    }
    const { data: fresh } = await supabase
      .from('sessions')
      .select('closed_at')
      .eq('id', session.id)
      .maybeSingle();
    if (fresh?.closed_at) {
      alert('هذه الجلسة مغلقة بالفعل');
      stopCamera();
      navigate(`/close/${session.id}`);
      return;
    }
    const { error: err } = await supabase
      .from('sessions')
      .update({ closed_at: new Date().toISOString() })
      .eq('id', session.id)
      .is('closed_at', null);
    if (err) {
      alert('هذه الجلسة مغلقة بالفعل');
      stopCamera();
      navigate(`/close/${session.id}`);
      return;
    }
    stopCamera();
    navigate(`/close/${session.id}`);
  };

  const manualMark = async (student: Student) => {
    if (!session) return;
    if (records.some((r) => r.student_id === student.id)) {
      if (!seenStudentIdsRef.current.has(student.id)) {
        seenStudentIdsRef.current.add(student.id);
        setFeedback({ kind: 'duplicate', text: `${student.name}: تم تسجيله بالفعل` });
      }
      return;
    }
    await markPresent(student, session.id);
    setManualQuery('');
  };

  const handleDeviceScan = async () => {
    const code = deviceScan.trim();
    if (!code) return;
    await handleCode(code);
    setDeviceScan('');
    deviceScanRef.current?.focus();
  };

  if (loading) return <Spinner />;

  // Unknown session id: show only a not-found card (3b)
  if (sessionId && sessionMissing) {
    return (
      <div className="mx-auto max-w-md">
        <Card className="p-6 text-center">
          <p className="mb-4 text-xl font-extrabold text-brand-900">الجلسة غير موجودة</p>
          <Button onClick={() => navigate('/scan')} className="w-full">
            العودة إلى المسح
          </Button>
        </Card>
      </div>
    );
  }

  // No session yet: pick a group first (came from /scan)
  if (!session && !sessionId) {
    return (
      <div className="mx-auto max-w-md space-y-5">
        <Card className="p-5">
          <h2 className="mb-4 text-xl font-extrabold text-brand-900">اختر مجموعة لبدء الجلسة</h2>
          <div className="space-y-3">
            {groups.map((g) => (
              <button
                key={g.id}
                onClick={() => setSelectedGroupId(g.id)}
                className={`w-full rounded-xl border-2 p-4 text-right text-lg font-bold transition-colors ${
                  selectedGroupId === g.id
                    ? 'border-brand-600 bg-brand-50 text-brand-800'
                    : 'border-gray-200 bg-white text-gray-700'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
          <Button onClick={startNewSession} disabled={!selectedGroupId} className="mt-4 w-full">
            <Camera size={20} />
            بدء الجلسة والمسح
          </Button>
        </Card>
      </div>
    );
  }

  if (!session) {
    return <EmptyState message="الجلسة غير موجودة" />;
  }

  // Closed session: no camera, no manual attendance, no close button (3b)
  if (session.closed_at) {
    return (
      <div className="mx-auto max-w-md">
        <Card className="p-6 text-center">
          <p className="mb-4 text-xl font-extrabold text-brand-900">هذه الجلسة مغلقة</p>
          <Button onClick={() => navigate(`/close/${session.id}`)} className="w-full">
            عرض ملخص الجلسة
          </Button>
        </Card>
      </div>
    );
  }

  const presentIds = new Set(records.filter((r) => r.status === 'present').map((r) => r.student_id));
  const absentCount = students.length - presentIds.size;
  const scannedList = records
    .filter((r) => r.status === 'present')
    .map((r) => ({ record: r, student: students.find((s) => s.id === r.student_id) }))
    .filter((x) => x.student);
  const manualMatches = manualQuery.trim()
    ? students
        .filter((s) => normalizeArabic(s.name).includes(normalizeArabic(manualQuery.trim())))
        .slice(0, 5)
    : [];

  return (
    <div className="mx-auto max-w-lg space-y-5">
      {/* Counter */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="p-2 text-center sm:p-4">
          <div className="text-xl font-extrabold text-green-600 sm:text-3xl">{toArabicDigits(presentIds.size)}</div>
          <div className="text-xs text-gray-500 sm:text-sm">حاضر</div>
        </Card>
        <Card className="p-2 text-center sm:p-4">
          <div className="text-xl font-extrabold text-red-500 sm:text-3xl">{toArabicDigits(absentCount)}</div>
          <div className="text-xs text-gray-500 sm:text-sm">غائب</div>
        </Card>
        <Card className="p-2 text-center sm:p-4">
          <div className="text-xl font-extrabold text-brand-900 sm:text-3xl">{toArabicDigits(students.length)}</div>
          <div className="text-xs text-gray-500 sm:text-sm">الإجمالي</div>
        </Card>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-center text-lg font-bold ${
            feedback.kind === 'ok'
              ? 'bg-green-100 text-green-800'
              : feedback.kind === 'duplicate'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-red-100 text-red-700'
          }`}
        >
          {feedback.kind === 'ok' && <CheckCircle2 size={20} className="ml-1 inline" />}
          {feedback.text}
        </div>
      )}

      {/* Camera */}
      <Card className="overflow-hidden">
        <div className="relative bg-black" style={{ minHeight: 240 }}>
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" style={{ minHeight: 240 }} />
          <canvas ref={canvasRef} className="hidden" />
          {!cameraOn && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-900 text-white">
              <CameraOff size={36} />
              <p className="text-base text-gray-300">الكاميرا متوقفة</p>
            </div>
          )}
        </div>
        <div className="flex gap-2 p-4">
          {cameraOn ? (
            <Button variant="secondary" onClick={stopCamera} className="flex-1">
              إيقاف الكاميرا
            </Button>
          ) : (
            <Button onClick={startCamera} className="flex-1">
              <Camera size={20} />
              فتح الكاميرا
            </Button>
          )}
          <Button variant="danger" onClick={closeSession} className="flex-1">
            <StopCircle size={20} />
            إغلاق الجلسة
          </Button>
        </div>
        {cameraError && (
          <p className="px-4 pb-4 text-center text-base font-bold text-red-600">{cameraError}</p>
        )}
      </Card>

      {/* Manual search */}
      <Card className="p-5">
        <h3 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-brand-900">
          <Search size={20} className="text-brand-600" />
          أو امسح بالجهاز
        </h3>
        <input
          ref={deviceScanRef}
          value={deviceScan}
          onChange={(e) => setDeviceScan(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleDeviceScan();
            }
          }}
          placeholder="امسح الكود هنا"
          autoFocus
          dir="ltr"
          className="w-full rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-base focus:border-brand-500 focus:outline-none"
        />
      </Card>

      {/* Manual search by name */}
      <Card className="p-5">
        <h3 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-brand-900">
          <Search size={20} className="text-brand-600" />
          تسجيل يدوي بالاسم
        </h3>
        <Input value={manualQuery} onChange={setManualQuery} placeholder="اكتب اسم الطالب..." />
        {manualQuery.trim() && manualMatches.length === 0 && (
          <p className="mt-3 text-center text-base font-bold text-gray-400">
            لا يوجد طالب بهذا الاسم في هذه المجموعة
          </p>
        )}
        {manualMatches.length > 0 && (
          <div className="mt-3 space-y-2">
            {manualMatches.map((s) => {
              const already = presentIds.has(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => manualMark(s)}
                  disabled={already}
                  className={`flex w-full items-center justify-between rounded-xl border-2 p-3 text-right ${
                    already
                      ? 'border-gray-100 bg-gray-50 text-gray-400'
                      : 'border-brand-200 bg-white hover:bg-brand-50'
                  }`}
                >
                  <span className="text-lg font-bold">{s.name}</span>
                  {already ? (
                    <span className="text-sm">تم تسجيله بالفعل</span>
                  ) : (
                    <UserCheck size={20} className="text-brand-600" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Scanned list */}
      <Card className="p-5">
        <h3 className="mb-3 text-lg font-extrabold text-brand-900">الطلاب المسجلون</h3>
        {scannedList.length === 0 ? (
          <EmptyState message="لم يتم مسح أي رمز بعد" />
        ) : (
          <div className="space-y-2">
            {scannedList.map(({ record, student }) => (
              <div
                key={record.id}
                className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3"
              >
                <span className="text-lg font-bold text-green-900">{student!.name}</span>
                <span className="text-sm text-green-600">{formatTime(record.scanned_at)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
