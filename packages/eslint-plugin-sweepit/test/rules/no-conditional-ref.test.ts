import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import rule from '../../src/rules/no-conditional-ref';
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

describe('no-conditional-ref', () => {
  ruleTester.run('no-conditional-ref', rule, {
    valid: [
      'const a = <div ref={contentRef} />;',
      'const a = <div ref={useMergedRefs(forwardedRef, contentRef)} />;',
      // A nullish fallback is not a condition on state
      'const a = <div ref={forwardedRef ?? localRef} />;',
      // Conditions on other props are not refs
      'const a = <div hidden={open ? undefined : true} />;',
      // Only merge-ref helpers are checked among calls
      'const value = compute(open ? a : null);',
    ],
    invalid: [
      // Base UI #6476
      {
        code: 'const a = <Content ref={open ? activeContentRef : null} />;',
        errors: [{ messageId: 'noConditionalRef' }],
      },
      {
        code: 'const a = <div ref={open && contentRef} />;',
        errors: [{ messageId: 'noConditionalRef' }],
      },
      {
        code: 'const merged = useMergedRefs(forwardedRef, open ? contentRef : undefined);',
        errors: [{ messageId: 'noConditionalRef' }],
      },
      {
        code: 'const merged = React.useForkRef(open && contentRef, forwardedRef);',
        errors: [{ messageId: 'noConditionalRef' }],
      },
    ],
  });
});
