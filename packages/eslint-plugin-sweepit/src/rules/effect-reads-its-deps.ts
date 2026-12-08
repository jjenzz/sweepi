import type { Rule, Scope } from 'eslint';

type Node = Rule.Node;
type CallExpression = Extract<Node, { type: 'CallExpression' }>;

const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect', 'useInsertionEffect']);

interface DependencyPath {
  root: Node & { type: 'Identifier'; name: string };
  path: string[];
}

function getCalleeName(node: CallExpression): string | null {
  const callee = node.callee;
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
    return callee.property.name;
  }
  return null;
}

function getAdditionalEffectHooks(settings: Rule.RuleContext['settings']): RegExp | null {
  const reactHooksSettings = settings['react-hooks'] as
    | { additionalEffectHooks?: unknown }
    | undefined;
  const pattern = reactHooksSettings?.additionalEffectHooks;
  return typeof pattern === 'string' && pattern.length > 0 ? new RegExp(pattern) : null;
}

function getDependencyPath(node: Node): DependencyPath | null {
  const path: string[] = [];
  let current = (node.type === 'ChainExpression' ? node.expression : node) as Node;
  while (current.type === 'MemberExpression') {
    if (current.computed || current.property.type !== 'Identifier') return null;
    path.unshift(current.property.name);
    current = current.object as Node;
  }
  if (current.type !== 'Identifier') return null;
  return { root: current, path };
}

function getReadPath(identifier: Scope.Reference['identifier']): string[] {
  const path: string[] = [];
  let current = identifier as Node;
  let parent = current.parent as Node | null;
  while (
    parent?.type === 'MemberExpression' &&
    parent.object === current &&
    !parent.computed &&
    parent.property.type === 'Identifier'
  ) {
    path.push(parent.property.name);
    current = parent;
    parent = current.parent as Node | null;
  }
  return path;
}

function startsWith(path: string[], prefix: string[]): boolean {
  return prefix.every((segment, index) => path[index] === segment);
}

function resolveVariable(
  scope: Scope.Scope,
  identifier: DependencyPath['root'],
): Scope.Variable | null {
  const reference = scope.references.find((ref) => ref.identifier === identifier);
  return reference?.resolved ?? null;
}

function collectReads(scope: Scope.Scope, reads: Map<Scope.Variable, string[][]>): void {
  for (const reference of scope.references) {
    const valueReference = reference as Scope.Reference & { isValueReference?: boolean };
    if (!reference.resolved || !reference.isRead() || valueReference.isValueReference === false) {
      continue;
    }
    const paths = reads.get(reference.resolved) ?? [];
    paths.push(getReadPath(reference.identifier));
    reads.set(reference.resolved, paths);
  }
  for (const child of scope.childScopes) collectReads(child, reads);
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: "Require an effect's body to read every value listed in its dependency array.",
      url: 'https://github.com/jjenzz/sweepit/tree/main/skills/sweepi/rules/effect-reads-its-deps.md',
    },
    messages: {
      unreadDependency:
        "'{{dependency}}' is listed in the {{hook}} dependencies but the effect body never reads it. Pass it to what the body calls, or remove it from the array.",
    },
    schema: [],
  },
  create(context) {
    const additionalEffectHooks = getAdditionalEffectHooks(context.settings);

    function isEffectHook(name: string): boolean {
      return EFFECT_HOOKS.has(name) || (additionalEffectHooks?.test(name) ?? false);
    }

    return {
      CallExpression(node: CallExpression) {
        const hook = getCalleeName(node);
        if (!hook || !isEffectHook(hook)) return;
        const [callback, dependencies] = node.arguments;
        if (
          callback?.type !== 'ArrowFunctionExpression' &&
          callback?.type !== 'FunctionExpression'
        ) {
          return;
        }
        if (dependencies?.type !== 'ArrayExpression') return;

        const reads = new Map<Scope.Variable, string[][]>();
        collectReads(context.sourceCode.getScope(callback), reads);
        const outerScope = context.sourceCode.getScope(node);

        for (const element of dependencies.elements) {
          if (!element) continue;
          const dependency = getDependencyPath(element as Node);
          if (!dependency) continue;
          const variable = resolveVariable(outerScope, dependency.root);
          // Module and global values are reported by react-hooks/exhaustive-deps.
          if (!variable || variable.scope.type === 'module' || variable.scope.type === 'global') {
            continue;
          }
          const readPaths = reads.get(variable) ?? [];
          const isRead = readPaths.some(
            (readPath) =>
              startsWith(readPath, dependency.path) || startsWith(dependency.path, readPath),
          );
          if (isRead) continue;
          context.report({
            node: element,
            messageId: 'unreadDependency',
            data: { dependency: context.sourceCode.getText(element), hook },
          });
        }
      },
    };
  },
};

export default rule;
