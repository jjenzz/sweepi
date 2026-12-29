import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import rule from '../../src/rules/no-flag-arguments';
import tsParser from '@typescript-eslint/parser';
import { fileURLToPath } from 'node:url';

const tsconfigRootDir = fileURLToPath(new URL('../../', import.meta.url));

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      ecmaFeatures: { jsx: true },
      projectService: {
        allowDefaultProject: ['estree.ts', 'estree.tsx'],
      },
      tsconfigRootDir,
    },
  },
});

const flag = (name: string) => [{ messageId: 'noFlagArgument', data: { name } }];

describe('no-flag-arguments', () => {
  ruleTester.run('no-flag-arguments', rule, {
    valid: [
      // The boolean is data the function stores or passes on
      'function toTask(id: string, done = false) { return { id, done }; }',
      'function compile(pattern: string, dot = false) { return makeRe(pattern, { dot }); }',
      'function describe(id: string, done = false) { const pending = !done; return { id, pending }; }',
      // Callers pass state to a required boolean
      "function formatYesNo(value: boolean) { return value ? 'Yes' : 'No'; }",
      'function getSide(side: string, rtl: boolean) { return rtl ? flip(side) : side; } getSide(a, isRtl);',
      'const a = <Dialog onOpenChange={(open: boolean, event) => { if (open) focus(event); }} />;',
      'class Menu { set open(value: boolean) { if (value) this.focus(); } }',
      // The literal belongs to another parameter
      "function move(side: string, rtl: boolean, id: unknown) { if (rtl) flip(side); } move('left', isRtl, true);",
      // A parameter that is called with a literal is not the function itself
      'function run(done: (ok: boolean) => void, ok: boolean) { if (ok) done(true); }',
      // Callers pass state to a method
      'class Shop { book(id: string, isMember: boolean) { if (isMember) rush(id); } } new Shop().book(id, user.isMember);',
      // Methods that share a name are told apart by their type
      `
        class Shop { book(id: string, isMember: boolean) { if (isMember) rush(id); } }
        class Library { book(id: string, loud: boolean) { return { id, loud }; } }
        new Library().book(id, true);
      `,
      // Named functions hide the flag from callers
      `
        function publish(id: string) { return updatePost(id, true); }
        const unpublish = (id: string) => updatePost(id, false);
        function updatePost(id: string, isPublic: boolean) { lock(id); if (isPublic) notify(id); }
      `,
      `
        class Posts {
          publish(id: string) { this.#update(id, true); }
          unpublish(id: string) { this.#update(id, false); }
          #update(id: string, isPublic: boolean) { if (isPublic) notify(id); }
        }
      `,
      // The value that differs is passed instead
      'function memoize(create: () => object, limit = 1500) { if (size > limit) reset(); }',
      'function find(name: string, scope?: boolean | string) { if (scope) search(scope); }',
      // A derived constant that refers to itself must not loop forever
      'function read(id: string, done = false) { const a = done || (() => a); return a; }',
      'function read(id: string, done = false) { const a = done || a; return a; }',
    ],
    invalid: [
      // @tokenami/css memoize
      {
        code: `
          function memoize(create: () => object, selectionOnly = false) {
            return () => {
              if (!selectionOnly) step();
              if (++size > (selectionOnly ? 750 : 1500)) reset();
              return create();
            };
          }
        `,
        errors: flag('selectionOnly'),
      },
      // @tokenami/css apply, where the flag reaches the branch through a constant
      {
        code: `
          function apply(style: object, extract?: boolean) {
            const isSuperseded = key in result && (extract || isMasked);
            if (isSuperseded) remove(key);
          }
        `,
        errors: flag('extract'),
      },
      {
        code: 'function reload(initial = false) { if (initial) boot(); }',
        errors: flag('initial'),
      },
      {
        code: 'const load = (id: string, force?: boolean) => force ? get(id) : read(id);',
        errors: flag('force'),
      },
      {
        code: 'function log(text: string, loud = false) { loud && alert(text); }',
        errors: flag('loud'),
      },
      {
        code: 'function load(id: string, force?: boolean | undefined) { while (force === true) get(id); }',
        errors: flag('force'),
      },
      {
        code: 'function load(id: string, force = false) { switch (force) { case true: get(id); } }',
        errors: flag('force'),
      },
      {
        code: 'class Cache { load(id: string, force = false) { if (force) this.clear(); } }',
        errors: flag('force'),
      },
      {
        code: 'function render(a: string, dot = false, wide = false) { if (dot) x(); if (wide) y(); }',
        errors: [...flag('dot'), ...flag('wide')],
      },
      // Making the parameter required does not hide the flag from its callers
      {
        code: 'function load(id: string, force: boolean) { if (force) clear(id); } load(id, true);',
        errors: flag('force'),
      },
      {
        code: 'const load = (id: string, force: boolean) => force ? get(id) : read(id); load(id, false);',
        errors: flag('force'),
      },
      // A required flag on a method
      {
        code: `
          class Shop { book(id: string, isPremium: boolean) { if (isPremium) rush(id); } }
          new Shop().book(id, false);
        `,
        errors: flag('isPremium'),
      },
      {
        code: `
          export class Shop {
            open() { warmUp(); this.#load(id, true); }
            #load(id: string, force: boolean) { if (force) clear(id); }
          }
        `,
        errors: flag('force'),
      },
      // One direct call is enough, even when named functions also call it
      {
        code: `
          export function updatePost(id: string, isPublic: boolean) { if (isPublic) notify(id); }
          function publish(id: string) { return updatePost(id, true); }
          button.addEventListener('click', () => updatePost(id, false));
        `,
        errors: flag('isPublic'),
      },
    ],
  });
});
