import createMiddleware from 'next-intl/middleware';
import { routing } from '@/i18n/routing';

// No Next.js 16 o ficheiro "middleware" passou a chamar-se "proxy".
// E ele que escolhe o idioma e redirecciona /en/... quando preciso.
export default createMiddleware(routing);

export const config = {
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
