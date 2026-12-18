module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
  plugins: ['@typescript-eslint', 'import'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'prettier',
  ],
  settings: { 'import/resolver': { node: { extensions: ['.js', '.jsx', '.ts', '.tsx'] } } },
  ignorePatterns: ['dist/', 'android/', 'node_modules/', '*.cjs'],
  rules: {
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    '@typescript-eslint/consistent-type-imports': ['warn', { prefer: 'type-imports' }],
  },
  overrides: [
    {
      files: ['src/ui/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': ['error', {
          patterns: [
            { group: ['@/features/*', '../features/*', '../../features/*'], message: 'ui/ tidak boleh mengimpor dari features/ (PRD 4.1).' },
            { group: ['@/core/db/*', '../core/db/*', '../../core/db/*', '../../../core/db/*'], message: 'ui/ tidak boleh mengimpor dari core/db/ (PRD 4.1).' },
            { group: ['@/core/platform/*', '../core/platform/*', '../../core/platform/*', '../../../core/platform/*'], message: 'ui/ tidak boleh mengimpor dari core/platform/ (PRD 4.1).' },
          ],
        }],
      },
    },
    {
      files: ['src/features/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': ['error', {
          patterns: [
            {
              group: ['@capacitor/*', '@capacitor-community/*', '@capawesome/*'],
              message: 'Akses plugin Capacitor hanya di core/platform/* atau core/db/capacitor-driver.ts (PRD 4.5).',
            },
            {
              group: ['@/features/*/*', '../*/!(index)', '../../*/!(index)'],
              message: 'Dilarang impor internal fitur lain. Gunakan API publik features/<nama>/index.ts atau event bus (PRD 4.2).',
            },
          ],
        }],
      },
    },
    {
      files: ['src/core/db/capacitor-driver.ts', 'src/core/platform/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': 'off',
      },
    },
  ],
};
