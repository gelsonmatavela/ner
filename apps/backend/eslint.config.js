import base from '@igreja/config/eslint/base';

export default [
  ...base,
  {
    files: ['src/**/*.ts'],
    rules: {
      // O logger (pino) e o unico canal de saida do backend.
      'no-console': 'error',
    },
  },
];
