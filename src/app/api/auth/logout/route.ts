import { redirectWithPublicOrigin } from '@/infrastructure/auth/redirect-url';

export async function GET(request: Request) {
  const response = redirectWithPublicOrigin('/login', request);
  response.cookies.delete('mnp360_access_token');
  response.cookies.delete('mnp360_user_email');
  response.cookies.delete('mnp360_role_code');
  response.cookies.delete('mnp360_role_name');
  return response;
}
