import React from 'react';

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-sm">
        <div className="text-center mb-6">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
            MI NEGOCIO PRO 360
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100">
            Recuperar Contraseña
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ingresa tu correo electrónico o número de teléfono registrado y enviaremos el enlace de recuperación a tu correo
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error === 'missing_supabase_env'
              ? 'Faltan variables de entorno de Supabase.'
              : error}
          </div>
        )}

        <form className="space-y-4" action="/api/auth/forgot-password" method="POST">
          <div>
            <label htmlFor="identifier" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Correo electrónico o número de teléfono
            </label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              required
              autoComplete="username"
              placeholder="propietario@minegocio.com o +505 8888-0000"
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 text-sm transition-colors"
          >
            Enviar enlace de recuperación
          </button>
        </form>

        <p className="mt-4 text-xs text-center text-slate-500 dark:text-slate-400">
          Si eres colaborador y no tienes acceso a tu correo, solicita al administrador restablecer tu clave desde el módulo de Usuarios.
        </p>

        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
          <a href="/login" className="font-semibold text-blue-600 hover:underline">
            Volver al inicio de sesión
          </a>
        </div>
      </div>
    </div>
  );
}
