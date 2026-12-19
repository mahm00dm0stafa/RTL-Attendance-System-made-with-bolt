import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Spinner, EmptyState } from '../components/ui';
import type { Group, Student } from '../lib/types';

export default function PrintPage() {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const cardsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = async () => {
      const [studentsRes, groupsRes] = await Promise.all([
        supabase.from('students').select('*').order('name'),
        supabase.from('groups').select('*').order('name'),
      ]);
      setStudents((studentsRes.data as Student[]) ?? []);
      setGroups((groupsRes.data as Group[]) ?? []);
      setLoading(false);
    };
    load();
  }, []);

  useEffect(() => {
    if (loading) return;
    const container = cardsRef.current;
    if (!container) return;
    const canvases = container.querySelectorAll<HTMLCanvasElement>('canvas[data-qrcode]');
    canvases.forEach((canvas) => {
      QRCode.toCanvas(canvas, canvas.dataset.qrcode ?? '', {
        width: 120,
        margin: 1,
        color: { dark: '#17342a', light: '#ffffff' },
      });
    });
  }, [loading, students]);

  if (loading) return <Spinner />;
  if (students.length === 0) return <EmptyState message="لا يوجد طلاب بعد" />;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-5 flex items-center justify-between">
        <Button variant="secondary" onClick={() => window.history.back()}>
          <ArrowRight size={20} />
          رجوع
        </Button>
        <Button onClick={() => window.print()}>
          <Printer size={20} />
          طباعة البطاقات
        </Button>
      </div>

      <p className="no-print mb-4 text-center text-base text-gray-500">
        {students.length} بطاقة • ٦ بطاقات (٣ صفوف × عمودان) في كل صفحة A4
      </p>

      <div ref={cardsRef} className="print-grid">
        {students.map((s, i) => (
          <div
            key={s.id}
            className={`print-card flex flex-col items-center rounded-2xl border-2 border-gray-200 bg-white p-4 text-center ${
              (i + 1) % 6 === 0 ? 'print-page-break' : ''
            }`}
          >
            <h3 className="print-name text-lg font-extrabold text-brand-900">{s.name}</h3>
            <p className="mb-2 text-sm text-gray-500">
              {groups.find((g) => g.id === s.group_id)?.name ?? 'بدون مجموعة'}
            </p>
            <canvas data-qrcode={s.qr_code} className="rounded-lg" />
            <p className="mt-1 text-xs text-gray-400" dir="ltr">
              {s.qr_code}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
