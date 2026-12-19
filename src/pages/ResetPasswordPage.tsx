import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Button, Input, Label, ErrorBanner } from '../components/ui';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    if (!password) {
      setError('يرجى إدخال كلمة المرور الجديدة');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    if (password !== confirm) {
      setError('كلمتا المرور غير متطابقتين');
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError('تعذر تحديث كلمة المرور، قد يكون الرابط منتهي الصلاحية. اطلب رابطًا جديدًا.');
      return;
    }
    navigate('/');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h1 className="mb-1 text-2xl font-extrabold text-brand-900">تعيين كلمة مرور جديدة</h1>
        <p className="mb-5 text-base text-gray-500">أدخل كلمة المرور الجديدة لحسابك</p>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4"
        >
          <div>
            <Label>كلمة المرور الجديدة</Label>
            <Input value={password} onChange={setPassword} type="password" />
          </div>
          <div>
            <Label>تأكيد كلمة المرور</Label>
            <Input value={confirm} onChange={setConfirm} type="password" />
          </div>
          <ErrorBanner message={error} />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور'}
          </Button>
        </form>
      </div>
    </div>
  );
}
