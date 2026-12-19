import { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button, Input, Label, ErrorBanner } from '../components/ui';

export default function AuthPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('يرجى إدخال البريد الإلكتروني');
      return;
    }
    if (!password) {
      setError('يرجى إدخال كلمة المرور');
      return;
    }
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) throw err;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'حدث خطأ غير متوقع';
      if (msg.includes('Invalid login credentials')) {
        setError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
      } else if (msg.includes('Email not confirmed')) {
        setError('يرجى تأكيد بريدك الإلكتروني أولاً من الرسالة المرسلة إليك');
      } else {
        setError('تعذر إتمام العملية، حاول مرة أخرى');
      }
    } finally {
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('أدخل بريدك الإلكتروني أولاً');
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (err) {
      setError('تعذر إرسال رابط إعادة التعيين، حاول مرة أخرى');
      return;
    }
    setInfo('تم إرسال رابط إعادة التعيين إلى بريدك');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white">
            <GraduationCap size={36} />
          </div>
          <h1 className="text-3xl font-extrabold text-brand-900">نظام الحضور</h1>
          <p className="mt-2 text-lg text-gray-500">مركز الدروس الخصوصية</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-6 text-center text-xl font-extrabold text-brand-900">تسجيل الدخول</h2>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="space-y-4"
          >
            <div>
              <Label>البريد الإلكتروني</Label>
              <Input value={email} onChange={setEmail} type="email" placeholder="example@mail.com" />
            </div>
            <div>
              <Label>كلمة المرور</Label>
              <Input value={password} onChange={setPassword} type="password" placeholder="••••••••" />
            </div>

            <ErrorBanner message={error} />

            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'جارٍ المعالجة...' : 'دخول'}
            </Button>
          </form>

          <button
            onClick={forgotPassword}
            disabled={busy}
            className="mt-4 w-full text-center text-sm font-bold text-brand-600 hover:text-brand-700"
          >
            نسيت كلمة المرور؟
          </button>

          {info && !error && (
            <p className="mt-4 rounded-xl border-2 border-green-200 bg-green-50 px-4 py-3 text-center text-base font-bold text-green-700">
              {info}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
