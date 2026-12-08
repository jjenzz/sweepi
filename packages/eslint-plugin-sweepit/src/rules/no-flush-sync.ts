import type { Rule, Scope } from 'eslint';

type Node = Rule.Node;

function isReactDomImport(variable: Scope.Variable | undefined): boolean {
  const definition = variable?.defs[0];
  if (definition?.type !== 'ImportBinding') return false;
  const declaration = definition.parent as { source: { value: unknown } };
  return declaration.source.value === 'react-dom';
}

function findVariable(scope: Scope.Scope | null, name: string): Scope.Variable | undefined {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) return variable;
  }
  return undefined;
}

function getPropertyName(node: Node, computed: boolean): string | null {
  if (!computed && node.type === 'Identifier') return node.name;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  return null;
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow flushSync from react-dom.',
      url: 'https://github.com/jjenzz/sweepit/tree/main/skills/sweepi/rules/no-flush-sync.md',
    },
    messages: {
      noFlushSync:
        'Do not use flushSync. Read what you need before the update, or react to the commit through a ref callback on the element that changed.',
    },
    schema: [],
  },
  create(context) {
    function isReactDomBinding(node: Node): boolean {
      if (node.type !== 'Identifier') return false;
      return isReactDomImport(findVariable(context.sourceCode.getScope(node), node.name));
    }

    return {
      ImportSpecifier(node) {
        const declaration = (node as Rule.Node).parent as { source: { value: unknown } };
        if (declaration.source.value !== 'react-dom') return;
        if (getPropertyName(node.imported as Node, false) !== 'flushSync') return;
        context.report({ node, messageId: 'noFlushSync' });
      },
      MemberExpression(node) {
        if (getPropertyName(node.property as Node, node.computed) !== 'flushSync') return;
        if (!isReactDomBinding(node.object as Node)) return;
        context.report({ node, messageId: 'noFlushSync' });
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'ObjectPattern' || !node.init || !isReactDomBinding(node.init as Node))
          return;
        for (const property of node.id.properties) {
          if (property.type !== 'Property') continue;
          if (getPropertyName(property.key as Node, property.computed) !== 'flushSync') continue;
          context.report({ node: property, messageId: 'noFlushSync' });
        }
      },
    };
  },
};

export default rule;
