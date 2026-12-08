import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import rule from '../../src/rules/no-data-attribute-reads';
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

describe('no-data-attribute-reads', () => {
  ruleTester.run('no-data-attribute-reads', rule, {
    valid: [
      // Rendering data attributes for styling is fine
      'const a = <div data-open={open ? "" : undefined} />;',
      "element.setAttribute('data-open', '');",
      'element.dataset.open = "";',
      'delete element.dataset.open;',
      "element.getAttribute('role');",
      "element.hasAttribute('hidden');",
      'element.querySelector(\'[role="dialog"]\');',
      'element.getAttribute(name);',
    ],
    invalid: [
      // Base UI #6476
      {
        code: "const opening = popup.hasAttribute('data-starting-style');",
        errors: [{ messageId: 'noDataAttributeRead' }],
      },
      {
        code: "const open = popup.getAttribute('data-open') != null;",
        errors: [{ messageId: 'noDataAttributeRead' }],
      },
      {
        code: 'const id = node.getAttribute(`data-${key}`);',
        errors: [{ messageId: 'noDataAttributeRead' }],
      },
      {
        code: 'const open = popup.dataset.open;',
        errors: [{ messageId: 'noDataAttributeRead' }],
      },
      {
        code: "const owner = target.closest('[data-rootownerid]');",
        errors: [{ messageId: 'noDataAttributeRead' }],
      },
      {
        code: 'const items = root.querySelectorAll(`[data-index="${index}"]`);',
        errors: [{ messageId: 'noDataAttributeRead' }],
      },
    ],
  });
});
