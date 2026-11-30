import { NextResponse } from 'next/server';

/**
 * Resolves the public origin for redirects, avoiding internal bind hosts like 0.0.0.0
 * when running inside Next.js standalone in Docker.
 */
export function getPublicOrigin(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();

  if (host && !host.startsWith('0.0.0.0')) {
    const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    return `${proto}://${host}`;
  }

  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, '');
  }

  const urlOrigin = new URL(request.url).origin;
  return urlOrigin.replace('://0.0.0.0', '://localhost');
}

export function redirectWithPublicOrigin(path: string, request: Request): NextResponse {
  return NextResponse.redirect(new URL(path, getPublicOrigin(request)));
}
