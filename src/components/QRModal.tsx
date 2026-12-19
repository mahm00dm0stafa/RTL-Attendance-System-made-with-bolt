import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { X, Printer } from 'lucide-react';
import { Button } from './ui';
import type { Student } from '../lib/types';

export default function QRModal({
  student,
  groupName,
  onClose,
}: {
  student: Student;
  groupName: string;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, student.qr_code, {
        width: 280,
        margin: 2,
        color: { dark: '#17342a', light: '#ffffff' },
      });
    }
  }, [student.qr_code]);

  const print = () => {
    const win = window.open('', '_blank', 'width=400,height=600');
    if (!win || !canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    win.document.write(`
      <html dir="rtl">
        <head><title>${student.name}</title></head>
        <body style="font-family: sans-serif; text-align: center; padding: 40px;">
          <h2 style="margin: 0 0 8px;">${student.name}</h2>
          <p style="color: #666; margin: 0 0 24px;">${groupName}</p>
          <img src="${dataUrl}" width="280" />
          <p style="margin-top: 16px; color: #999; direction: ltr;">${student.qr_code}</p>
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
        <canvas ref={canvasRef} className="mx-auto rounded-xl border-2 border-gray-100" />
        <p className="mt-3 text-base text-gray-500" dir="ltr">
          {student.qr_code}
        </p>
        <p className="mt-2 text-sm text-gray-400">امسح الرمز بكاميرا الهاتف من مسافة قريبة</p>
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
