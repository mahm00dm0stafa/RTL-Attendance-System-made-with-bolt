import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Card, Label, Select, Spinner, EmptyState } from '../components/ui';
import { toArabicDigits, todayLocalDate } from '../lib/format';
import type { AttendanceRecord, Group, Student } from '../lib/types';

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<Group[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [sessionDates, setSessionDates] = useState<Record<string, string>>({});
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(todayLocalDate());
  const [groupFilter, setGroupFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [groupsRes, studentsRes, sessionsRes, recordsRes] = await Promise.all([
      supabase.from('groups').select('*').order('name'),
      supabase.from('students').select('*').order('name'),
      supabase.from('sessions').select('id, date, group_id').gte('date', daysAgo(365)),
      supabase.from('attendance').select('*'),
    ]);
    setGroups((groupsRes.data as Group[]) ?? []);
    setStudents((studentsRes.data as Student[]) ?? []);
    const sessions = (sessionsRes.data as { id: string; date: string; group_id: string }[]) ?? [];
    const datesMap: Record<string, string> = {};
    sessions.forEach((s) => {
      datesMap[s.id] = s.date;
    });
    setSessionDates(datesMap);
    setRecords((recordsRes.data as AttendanceRecord[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRecords = useMemo(
    () =>
      records.filter((r) => {
        const date = sessionDates[r.session_id];
        if (!date) return false;
        return date >= from && date <= to;
      }),
    [records, sessionDates, from, to]
  );

  const perStudent = useMemo(() => {
    return students
      .filter((s) => !groupFilter || s.group_id === groupFilter)
      .map((s) => {
        const recs = filteredRecords.filter((r) => r.student_id === s.id);
        const present = recs.filter((r) => r.status === 'present').length;
        const absent = recs.filter((r) => r.status === 'absent').length;
        const total = present + absent;
        const rate = total > 0 ? Math.round((present / total) * 100) : null;
        return { student: s, present, absent, total, rate };
      })
      .filter((row) => row.total > 0)
      .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
  }, [students, filteredRecords, groupFilter]);

  const perGroup = useMemo(() => {
    return groups
      .filter((g) => !groupFilter || g.id === groupFilter)
      .map((g) => {
        const members = students.filter((s) => s.group_id === g.id);
        const memberIds = new Set(members.map((m) => m.id));
        const recs = filteredRecords.filter((r) => memberIds.has(r.student_id));
        const present = recs.filter((r) => r.status === 'present').length;
        const total = recs.length;
        const rate = total > 0 ? Math.round((present / total) * 100) : null;
        return { group: g, members: members.length, present, total, rate };
      })
      .filter((row) => row.total > 0);
  }, [groups, students, filteredRecords, groupFilter]);

  const exportCsv = () => {
    const rows: string[][] = [
      [`الفترة: من ${from} إلى ${to}`],
      ['التاريخ', 'اسم الطالب', 'المجموعة', 'حاضر', 'غائب', 'إجمالي الجلسات', 'نسبة الحضور %'],
    ];
    perStudent.forEach((row) => {
      const dates = Array.from(
        new Set(
          filteredRecords
            .filter((r) => r.student_id === row.student.id)
            .map((r) => sessionDates[r.session_id])
            .filter(Boolean)
        )
      ).sort();
      rows.push([
        dates.join(', '),
        row.student.name,
        groups.find((g) => g.id === row.student.group_id)?.name ?? '',
        String(row.present),
        String(row.absent),
        String(row.total),
        row.rate === null ? '' : String(row.rate),
      ]);
    });
    const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `تقرير-الحضور-${from}-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>من تاريخ</Label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-base focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <Label>إلى تاريخ</Label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-base focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <Label>المجموعة</Label>
            <Select
              value={groupFilter}
              onChange={setGroupFilter}
              options={[
                { value: '', label: 'كل المجموعات' },
                ...groups.map((g) => ({ value: g.id, label: g.name })),
              ]}
            />
          </div>
        </div>
        <Button onClick={exportCsv} className="mt-4 w-full sm:w-auto">
          <Download size={20} />
          تصدير CSV
        </Button>
      </Card>

      <Card className="p-5">
        <h3 className="mb-4 text-xl font-extrabold text-brand-900">الحضور حسب المجموعة</h3>
        {perGroup.length === 0 ? (
          <EmptyState message="لا توجد بيانات في هذه الفترة" />
        ) : (
          <div className="space-y-3">
            {perGroup.map((row) => (
              <div key={row.group.id} className="rounded-xl bg-gray-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-brand-900">{row.group.name}</span>
                  <span className="text-xl font-extrabold text-brand-600">
                    {row.rate !== null ? `${toArabicDigits(row.rate)}٪` : '—'}
                  </span>
                </div>
                <div className="mt-1 text-sm text-gray-500">
                  حاضر {toArabicDigits(row.present)} من {toArabicDigits(row.total)} تسجيل
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <h3 className="mb-4 text-xl font-extrabold text-brand-900">الحضور حسب الطالب</h3>
        {perStudent.length === 0 ? (
          <EmptyState message="لا توجد بيانات في هذه الفترة" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b-2 border-gray-100 text-sm text-gray-500">
                  <th className="px-2 py-3">الطالب</th>
                  <th className="px-2 py-3">حاضر</th>
                  <th className="px-2 py-3">غائب</th>
                  <th className="px-2 py-3">النسبة</th>
                </tr>
              </thead>
              <tbody>
                {perStudent.map((row) => (
                  <tr key={row.student.id} className="border-b border-gray-50">
                    <td className="px-2 py-3 text-base font-bold text-brand-900">{row.student.name}</td>
                    <td className="px-2 py-3 text-green-600">{toArabicDigits(row.present)}</td>
                    <td className="px-2 py-3 text-red-500">{toArabicDigits(row.absent)}</td>
                    <td className="px-2 py-3 text-base font-extrabold text-brand-700">
                      {row.rate !== null ? `${toArabicDigits(row.rate)}٪` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
