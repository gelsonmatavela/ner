import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/**
 * Usar SEMPRE estes em vez dos de next/link e next/navigation: sao eles que
 * mantem o prefixo de idioma ao navegar.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
