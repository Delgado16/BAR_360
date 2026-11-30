import { createClient } from '@supabase/supabase-js';
import { getPublicOrigin, redirectWithPublicOrigin } from '@/infrastructure/auth/redirect-url';

export async function POST(request: Request) {
  const formData = await request.formData();
  const email = String(formData.get('email') ?? '').trim();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return redirectWithPublicOrigin('/forgot-password?error=missing_supabase_env', request);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const origin = getPublicOrigin(request);
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/login`,
  });

  if (error) {
    return redirectWithPublicOrigin(
      `/forgot-password?error=${encodeURIComponent(error.message)}`,
      request,
    );
  }

  return redirectWithPublicOrigin('/login?reset_sent=1', request);
}
