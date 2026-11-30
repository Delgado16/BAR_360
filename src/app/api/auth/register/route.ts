import { createClient } from '@supabase/supabase-js';
import { redirectWithPublicOrigin } from '@/infrastructure/auth/redirect-url';

export async function POST(request: Request) {
  const formData = await request.formData();
  const tradeName = String(formData.get('tradeName') ?? '').trim();
  const fullName = String(formData.get('fullName') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return redirectWithPublicOrigin('/register?error=missing_supabase_env', request);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        trade_name: tradeName,
      },
    },
  });

  if (error) {
    return redirectWithPublicOrigin(
      `/register?error=${encodeURIComponent(error.message)}`,
      request,
    );
  }

  return redirectWithPublicOrigin('/login?registered=1', request);
}
