import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { X, Printer } from 'lucide-react';
import { Button } from './ui';
import type { Student } from '../lib/types';

export default function BarcodeModal({
  student,
  groupName,
  onClose,
}: {
  student: Student;
  groupName: string;
  onClose: () => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (svgRef.current && student.code) {
      try {
        JsBarcode(svgRef.current, student.code, {
          format: 'CODE128',
          width: 3,
          height: 120,
          displayValue: false,
          margin: 8,
          lineColor: '#17342a',
          background: '#ffffff',
        });
      } catch {
        // invalid value for the format; leave empty
      }
    }
  }, [student.code]);

  const print = () => {
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win || !svgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(svgRef.current);
    win.document.write(`
      <html dir="rtl">
        <head><title>${student.name}</title></head>
        <body style="font-family: sans-serif; text-align: center; padding: 40px;">
          <h2 style="margin: 0 0 8px;">${student.name}</h2>
          <p style="color: #666; margin: 0 0 24px;">${groupName}</p>
          <div style="width: 320px; margin: 0 auto;">${svgData}</div>
          <p style="margin-top: 16px; font-size: 22px; letter-spacing: 4px; color: #333; direction: ltr;">${student.code ?? ''}</p>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-2xl bg-white p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <button onClick={onClose} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100">
            <X size={22} />
          </button>
        </div>
        <h3 className="text-2xl font-extrabold text-brand-900">{student.name}</h3>
        <p className="mb-4 text-base text-gray-500">{groupName}</p>
        <div className="mx-auto flex justify-center rounded-xl border-2 border-gray-100 bg-white p-4">
          <svg ref={svgRef} />
        </div>
        <p className="mt-3 text-2xl font-bold tracking-widest text-brand-900" dir="ltr">
          {student.code ?? ''}
        </p>
        <p className="mt-2 text-sm text-gray-400">امسح الباركود بقارئ الكود أو الكاميرا</p>
        <div className="mt-5 flex gap-2">
          <Button onClick={print} className="flex-1">
            <Printer size={20} />
            طباعة
          </Button>
          <Button variant="secondary" onClick={onClose} className="flex-1">
            إغلاق
          </Button>
        </div>
      </div>
    </div>
  );
}
