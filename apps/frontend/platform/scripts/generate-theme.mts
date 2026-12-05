/**
 * Gera o esquema de cor do Material Design 3.
 *
 * Usa a biblioteca oficial da Google (@material/material-color-utilities) --
 * o mesmo algoritmo (HCT) que o Material Theme Builder e o Android usam. As
 * cores NAO sao escolhidas a mao: damos duas sementes e a biblioteca deriva as
 * paletas tonais e os 60 papeis de cor, para claro e para escuro, com os
 * contrastes que a norma exige.
 *
 *   pnpm --filter platform theme
 *
 * O resultado e src/app/theme.css. Nao editar esse ficheiro a mao.
 */
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DynamicScheme,
  Hct,
  MaterialDynamicColors,
  TonalPalette,
  Variant,
  argbFromHex,
  hexFromArgb,
} from '@material/material-color-utilities';

/** Verde institucional: a semente de todo o esquema. */
const SOURCE = '#1F714C';
/** Vermelho das accoes (Doar, destaques). Entra como paleta terciaria. */
const TERTIARY = '#C2362B';

/**
 * Papeis que o site usa, na ordem em que aparecem no ficheiro. Sao nomes da
 * norma M3: cada um ja traz o contraste certo contra o seu par `on*`.
 */
const ROLES = [
  'primary',
  'onPrimary',
  'primaryContainer',
  'onPrimaryContainer',
  'inversePrimary',
  'secondary',
  'onSecondary',
  'secondaryContainer',
  'onSecondaryContainer',
  'tertiary',
  'onTertiary',
  'tertiaryContainer',
  'onTertiaryContainer',
  'error',
  'onError',
  'errorContainer',
  'onErrorContainer',
  'background',
  'onBackground',
  'surface',
  'onSurface',
  'surfaceVariant',
  'onSurfaceVariant',
  'surfaceDim',
  'surfaceBright',
  'surfaceContainerLowest',
  'surfaceContainerLow',
  'surfaceContainer',
  'surfaceContainerHigh',
  'surfaceContainerHighest',
  'outline',
  'outlineVariant',
  'inverseSurface',
  'inverseOnSurface',
  'surfaceTint',
  'scrim',
  'shadow',
] as const;

type RoleName = (typeof ROLES)[number];
type ColorResolver = Record<RoleName, () => { getArgb(scheme: DynamicScheme): number }>;

const colors = new MaterialDynamicColors() as unknown as ColorResolver;

function buildScheme(isDark: boolean): DynamicScheme {
  return new DynamicScheme({
    sourceColorHct: Hct.fromInt(argbFromHex(SOURCE)),
    // TONAL_SPOT e a variante por defeito do M3: cores suaves, boa leitura.
    variant: Variant.TONAL_SPOT,
    contrastLevel: 0,
    isDark,
    // So a paleta terciaria e imposta; o resto deriva da semente.
    tertiaryPalette: TonalPalette.fromInt(argbFromHex(TERTIARY)),
  });
}

/** primaryContainer -> --md-sys-color-primary-container */
function cssName(role: string): string {
  return `--md-sys-color-${role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

function declarations(isDark: boolean, indent: string): string {
  const scheme = buildScheme(isDark);
  return ROLES.map((role) => `${indent}${cssName(role)}: ${hexFromArgb(colors[role]().getArgb(scheme))};`).join(
    '\n',
  );
}

const output = `/*
 * GERADO AUTOMATICAMENTE -- nao editar.
 * Correr: pnpm --filter platform theme   (scripts/generate-theme.mts)
 *
 * Esquema Material Design 3, variante tonal spot.
 *   semente (primary): ${SOURCE}
 *   terciaria:         ${TERTIARY}
 *
 * O tema escuro aplica-se por preferencia do sistema e pode ser forcado com
 * data-theme="dark" ou data-theme="light" no elemento <html>.
 */

:root {
${declarations(false, '  ')}
}

:root[data-theme='dark'] {
${declarations(true, '  ')}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) {
${declarations(true, '    ')}
  }
}
`;

const outputPath = resolve(dirname(fileURLToPath(import.meta.url)), '../src/app/theme.css');
await writeFile(outputPath, output, 'utf8');
process.stdout.write(`Tema M3 escrito em ${outputPath}\n`);
