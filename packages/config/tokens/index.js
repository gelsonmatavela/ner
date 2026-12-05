/**
 * Tokens de design partilhados (seccao 8 do guia de arquitectura).
 *
 * Framework-agnostico de proposito: o Admin e a Platform convertem isto num
 * preset Tailwind e o Mobile consome-o via NativeWind. A cor primaria e um
 * valor por defeito -- cada igreja pode sobrepo-la nas definicoes (tema por
 * tenant aplicado com CSS variables).
 */
export const colors = {
  primary: {
    50: '#eef6ff',
    100: '#d9eaff',
    200: '#bcdaff',
    300: '#8ec3ff',
    400: '#59a1ff',
    500: '#2f7df0',
    600: '#1b5fd0',
    700: '#174ca8',
    800: '#184185',
    900: '#19396b',
  },
  neutral: {
    50: '#f8f9fa',
    100: '#f1f3f5',
    200: '#e9ecef',
    300: '#dee2e6',
    400: '#ced4da',
    500: '#adb5bd',
    600: '#6c757d',
    700: '#495057',
    800: '#343a40',
    900: '#212529',
  },
  success: '#16a34a',
  warning: '#d97706',
  danger: '#dc2626',
  info: '#0284c7',
};

export const radii = {
  sm: '0.25rem',
  md: '0.5rem',
  lg: '0.75rem',
  xl: '1rem',
  full: '9999px',
};

export const spacing = {
  xs: '0.25rem',
  sm: '0.5rem',
  md: '1rem',
  lg: '1.5rem',
  xl: '2rem',
  '2xl': '3rem',
};

export const typography = {
  fontFamily: {
    sans: ['Inter', 'system-ui', 'sans-serif'],
    mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
  },
};

export default { colors, radii, spacing, typography };
