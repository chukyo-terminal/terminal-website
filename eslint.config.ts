import { fixupConfigRules } from '@eslint/compat';
import { defineConfig, globalIgnores } from 'eslint/config';

// ESLint plugins
import js from '@eslint/js';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

import stylistic from '@stylistic/eslint-plugin';
import tsdoc from 'eslint-plugin-tsdoc';
import unicorn from 'eslint-plugin-unicorn';

export default defineConfig([
  // ビルド時に自動で生成されるファイル
  globalIgnores(['src/generated/*.mjs']),
  js.configs.recommended,
  unicorn.configs.recommended,
  // eslint-plugin-react などが ESLint 10 で削除された API を使うため、互換レイヤーを挟む
  ...fixupConfigRules([...nextVitals, ...nextTs]),
  {
    files: ['src/**/*.{js,mjs,cjs,ts,tsx}', 'eslint.config.ts'],
    plugins: {
      '@stylistic': stylistic,
      'tsdoc': tsdoc,
    },
    rules: {
      'arrow-spacing': 'error',
      'comma-dangle': ['error', 'always-multiline'],
      'comma-spacing': 'error',
      'keyword-spacing': 'error',
      'max-len': ['warn', { code: 120 }],
      'new-cap': ['error', { capIsNew: false }],
      'no-extra-semi': 'error',
      'no-trailing-spaces': 'error',
      'object-curly-spacing': ['error', 'always'],
      'require-jsdoc': 'off', // 経過措置
      'semi': ['error', 'always'],
      'space-before-blocks': 'error',
      'space-in-parens': ['error', 'never'],
      'space-infix-ops': 'error',

      '@stylistic/indent': ['error', 2],
      '@stylistic/quotes': ['error', 'single'],

      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],

      'react/jsx-tag-spacing': ['error', { beforeSelfClosing: 'always' }],

      'react-hooks/set-state-in-effect': 'off',

      'sonarjs/no-unused-vars': 'off', // 競合回避のため

      'tsdoc/syntax': 'error',
    },
  },
  // 設定ファイルにも同じ方針を適用するため、files を指定しない
  {
    rules: {
      'unicorn/catch-error-name': ['error', { name: 'e' }],
      'unicorn/expiring-todo-comments': 'off',
      'unicorn/filename-case': ['error', { cases: { camelCase: true, kebabCase: true } }],
      'unicorn/no-negated-condition': 'off',
      'unicorn/no-null': 'off',

      // TSDoc の書き方（行頭の * や 1 行の /** */）と衝突する
      'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
      'unicorn/single-line-block-comment-style': 'off',

      // 従うと動作が変わったり、対応ブラウザが狭くなったりする
      'unicorn/prefer-default-parameters': 'off',
      'unicorn/prefer-dom-node-html-methods': 'off',
      'unicorn/prefer-iterator-helpers': 'off',
      'unicorn/prefer-iterator-to-array': 'off',
      'unicorn/prefer-iterator-zip': 'off',
      'unicorn/prefer-number-coercion': 'off',

      // 書き方の好みの範囲
      'unicorn/consistent-boolean-name': 'off',
      'unicorn/max-nested-calls': 'off',
      'unicorn/no-break-in-nested-loop': 'off',
      'unicorn/no-computed-property-existence-check': 'off',
      'unicorn/no-magic-escape-sequences': 'off',
      'unicorn/no-top-level-assignment-in-function': 'off',
      'unicorn/no-unnecessary-array-flat-map': 'off',
      'unicorn/no-unnecessary-global-this': 'off',
      'unicorn/no-unnecessary-parameters': 'off',
      'unicorn/no-unreadable-array-destructuring': 'off',
      'unicorn/prefer-await': 'off',
      'unicorn/prefer-continue': 'off',
      'unicorn/prefer-early-return': 'off',
      'unicorn/prefer-simple-condition-first': 'off',
      'unicorn/prefer-smaller-scope': 'off',
      'unicorn/prefer-ternary': 'off',
      'unicorn/prefer-unicode-code-point-escapes': 'off',

      'unicorn/name-replacements': [
        'warn',
        {
          allowList: {
            'db': true,
            'e': true,
            'Props': true,
            'str': true,
            'utils': true,
          },
        },
      ],
    },
  },
]);
