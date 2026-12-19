import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Printer, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Spinner, EmptyState } from '../components/ui';
import type { Group, Student } from '../lib/types';

export default function BarcodesPage() {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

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
    const svgs = containerRef.current?.querySelectorAll<SVGSVGElement>('svg[data-barcode]');
    svgs?.forEach((svg) => {
      const code = svg.dataset.barcode ?? '';
      try {
        JsBarcode(svg, code, {
          format: 'CODE128',
          width: 1.6,
          height: 44,
          displayValue: false,
          margin: 2,
          lineColor: '#17342a',
        });
      } catch {
        // skip invalid
      }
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
          طباعة الباركود
        </Button>
      </div>

      <p className="no-print mb-4 text-center text-base text-gray-500">
        {students.length} باركود • عدة باراكد في كل صف على A4
      </p>

      <div ref={containerRef} className="print-barcode-grid">
        {students.map((s) => (
          <div
            key={s.id}
            className="print-card flex flex-col items-center justify-center rounded-2xl border-2 border-gray-200 bg-white p-3 text-center"
          >
            <h3 className="print-name text-base font-extrabold text-brand-900">{s.name}</h3>
            <svg data-barcode={s.code ?? ''} />
            <p className="text-sm text-gray-500" dir="ltr">
              {s.code ?? ''}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
