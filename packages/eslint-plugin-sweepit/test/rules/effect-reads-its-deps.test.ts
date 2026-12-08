import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import rule from '../../src/rules/effect-reads-its-deps';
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
  settings: {
    'react-hooks': { additionalEffectHooks: '^useIsoLayoutEffect$' },
  },
});

describe('effect-reads-its-deps', () => {
  ruleTester.run('effect-reads-its-deps', rule, {
    valid: [
      // Base UI #6476 fix: the value is passed to the callback
      `function useSize(value: string, handleValueChange: (v: string) => void) {
        useIsoLayoutEffect(() => {
          handleValueChange(value);
        }, [value, handleValueChange]);
      }`,
      // Reads inside nested listeners and cleanup count
      `function useListener(element: HTMLElement, onResize: () => void) {
        useEffect(() => {
          const observer = new ResizeObserver(() => onResize());
          return () => observer.unobserve(element);
        }, [element, onResize]);
      }`,
      // A dependency path is read when the body reads it or a longer path from it
      `function Popup(props: { open: { now: boolean } }) {
        React.useLayoutEffect(() => {
          log(props.open.now);
        }, [props.open]);
        return null;
      }`,
      // Reading the whole object covers a member dependency
      `function Popup(props: { open: boolean }) {
        useEffect(() => {
          log(props);
        }, [props.open]);
        return null;
      }`,
      `function Popup(state: { open?: boolean } | null) {
        useEffect(() => {
          log(state?.open);
        }, [state?.open]);
        return null;
      }`,
      // Module values are left to react-hooks/exhaustive-deps
      `const config = {};
      function useConfig() {
        useEffect(() => {}, [config]);
      }`,
      // Only effect hooks are checked
      `function useHandler(value: string) {
        return useCallback(() => {}, [value]);
      }`,
      // A callback passed by reference cannot be inspected
      `function useSync(value: string, sync: () => void) {
        useEffect(sync, [value]);
      }`,
    ],
    invalid: [
      // Base UI #6476: value only triggers the effect; the callback reads it from its closure
      {
        code: `function useSize(value: string, handleValueChange: () => void) {
          useIsoLayoutEffect(() => {
            handleValueChange();
          }, [value, handleValueChange]);
        }`,
        errors: [
          {
            messageId: 'unreadDependency',
            data: { dependency: 'value', hook: 'useIsoLayoutEffect' },
          },
        ],
      },
      {
        code: `function Popup({ open, transitionStatus }: { open: boolean; transitionStatus: string }) {
          React.useEffect(() => {
            measure();
          }, [open, transitionStatus]);
          return null;
        }`,
        errors: [
          { messageId: 'unreadDependency', data: { dependency: 'open', hook: 'useEffect' } },
          {
            messageId: 'unreadDependency',
            data: { dependency: 'transitionStatus', hook: 'useEffect' },
          },
        ],
      },
      // Reading a sibling member does not read the listed one
      {
        code: `function Popup(props: { open: boolean; value: string }) {
          useLayoutEffect(() => {
            log(props.value);
          }, [props.open]);
          return null;
        }`,
        errors: [
          {
            messageId: 'unreadDependency',
            data: { dependency: 'props.open', hook: 'useLayoutEffect' },
          },
        ],
      },
      // A body variable with the same name is a different value
      {
        code: `function useValue(value: string) {
          useEffect(() => {
            const value = read();
            log(value);
          }, [value]);
        }`,
        errors: [
          { messageId: 'unreadDependency', data: { dependency: 'value', hook: 'useEffect' } },
        ],
      },
      // Writing a dependency does not read it
      {
        code: `function useCounter(count: number) {
          useEffect(() => {
            count = 0;
          }, [count]);
        }`,
        errors: [
          { messageId: 'unreadDependency', data: { dependency: 'count', hook: 'useEffect' } },
        ],
      },
    ],
  });
});
