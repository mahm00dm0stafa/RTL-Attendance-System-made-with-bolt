import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface CreateBody {
  action: 'create';
  name: string;
  email: string;
  password: string;
}

interface RemoveBody {
  action: 'remove';
  teacherId: string;
}

type Body = CreateBody | RemoveBody;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Caller must be an authenticated admin
    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { data: callerRow } = await supabaseAdmin
      .from('teachers')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle();
    if (callerRow?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'forbidden: admin only' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as Body;

    if (body.action === 'create') {
      const name = String(body.name ?? '').trim();
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      if (!name || !email || password.length < 6) {
        return new Response(
          JSON.stringify({ error: 'invalid input: name, email and 6+ char password required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name },
      });
      if (createErr) {
        const message = createErr.message.includes('already')
          ? 'هذا البريد الإلكتروني مستخدم بالفعل'
          : 'تعذر إنشاء حساب المعلم';
        return new Response(JSON.stringify({ error: message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // The signup trigger creates the teachers row; make sure name/email are right
      const userId = created.user?.id;
      if (userId) {
        await supabaseAdmin
          .from('teachers')
          .upsert({ id: userId, name, email, role: 'teacher', active: true });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 'remove') {
      const teacherId = String(body.teacherId ?? '');
      if (!teacherId) {
        return new Response(JSON.stringify({ error: 'invalid input: teacherId required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: target } = await supabaseAdmin
        .from('teachers')
        .select('role')
        .eq('id', teacherId)
        .maybeSingle();
      if (target?.role === 'admin') {
        return new Response(JSON.stringify({ error: 'forbidden: cannot remove an admin' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(teacherId);
      if (delErr) {
        return new Response(JSON.stringify({ error: 'تعذر حذف حساب المعلم' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
