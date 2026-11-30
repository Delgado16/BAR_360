import { createClient } from '@supabase/supabase-js';
import { prisma } from '@/infrastructure/database/prisma-client';
import { getPublicOrigin, redirectWithPublicOrigin } from '@/infrastructure/auth/redirect-url';

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const identifier = String(formData.get('identifier') ?? formData.get('email') ?? '').trim();

  if (!identifier) {
    return redirectWithPublicOrigin(
      `/forgot-password?error=${encodeURIComponent('Ingresa tu correo electrónico o número de teléfono.')}`,
      request,
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return redirectWithPublicOrigin('/forgot-password?error=missing_supabase_env', request);
  }

  let targetEmail = '';
  if (identifier.includes('@')) {
    targetEmail = identifier.toLowerCase();
  } else {
    const inputDigits = digitsOnly(identifier);
    if (inputDigits.length < 7) {
      return redirectWithPublicOrigin(
        `/forgot-password?error=${encodeURIComponent('Ingresa un número de teléfono válido (mínimo 7 dígitos) o un correo electrónico.')}`,
        request,
      );
    }

    const candidates = await prisma.user.findMany({
      where: { phone: { not: null }, isActive: true },
      select: { email: true, phone: true },
    });

    const match = candidates.find((u) => {
      const storedDigits = digitsOnly(u.phone ?? '');
      if (storedDigits.length < 7) return false;
      return (
        storedDigits === inputDigits ||
        storedDigits.endsWith(inputDigits) ||
        inputDigits.endsWith(storedDigits)
      );
    });

    if (!match) {
      return redirectWithPublicOrigin(
        `/forgot-password?error=${encodeURIComponent('No se encontró una cuenta activa con ese número de teléfono.')}`,
        request,
      );
    }
    targetEmail = match.email;
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const origin = getPublicOrigin(request);
  const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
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
