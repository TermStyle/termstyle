import { oxogConfig } from './eslint.base.mjs';

export default [
  ...oxogConfig(),
  {
    // The chainable formatter, conditional, template, theme and gradient APIs are
    // Proxy-based and variadic; their published 1.x declarations use `any`
    // (e.g. FormatterProxy = FormatterFunction & Record<string, any>). Typing them
    // strictly would change those declarations for consumers, so these modules
    // keep `any` (the 1.x config disabled no-explicit-any everywhere).
    files: [
      'src/conditional.ts',
      'src/formatter.ts',
      'src/template.ts',
      'src/themes/theme.ts',
      'src/effects/gradient.ts',
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
];
