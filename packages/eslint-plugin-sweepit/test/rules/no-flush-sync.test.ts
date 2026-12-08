import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import rule from '../../src/rules/no-flush-sync';
import tsParser from '@typescript-eslint/parser';

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      ecmaFeatures: { jsx: true },
    },
  },
});

describe('no-flush-sync', () => {
  ruleTester.run('no-flush-sync', rule, {
    valid: [
      "import { createPortal } from 'react-dom'; createPortal(child, node);",
      "import * as ReactDOM from 'react-dom'; ReactDOM.createPortal(child, node);",
      // flushSync from anything other than react-dom is someone else's API
      "import { flushSync } from './scheduler'; flushSync();",
      'function update(store: { flushSync(): void }) { store.flushSync(); }',
      // A local binding shadowing the import is not react-dom
      "import * as ReactDOM from 'react-dom'; function f(ReactDOM: { flushSync(): void }) { ReactDOM.flushSync(); }",
    ],
    invalid: [
      {
        code: "import { flushSync } from 'react-dom'; flushSync(() => setOpen(true));",
        errors: [{ messageId: 'noFlushSync' }],
      },
      {
        code: "import { flushSync as commit } from 'react-dom'; commit(update);",
        errors: [{ messageId: 'noFlushSync' }],
      },
      {
        code: "import * as ReactDOM from 'react-dom'; ReactDOM.flushSync(update);",
        errors: [{ messageId: 'noFlushSync' }],
      },
      {
        code: "import ReactDOM from 'react-dom'; ReactDOM['flushSync'](update);",
        errors: [{ messageId: 'noFlushSync' }],
      },
      {
        code: "import * as ReactDOM from 'react-dom'; const { flushSync } = ReactDOM; flushSync(update);",
        errors: [{ messageId: 'noFlushSync' }],
      },
    ],
  });
});
