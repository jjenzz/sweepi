import type { Rule } from 'eslint';

type Node = Rule.Node;

const MERGE_REF_FUNCTIONS = new Set(['useMergedRefs', 'useForkRef', 'mergeRefs']);

function isConditional(node: { type: string; operator?: string } | null | undefined): boolean {
  if (!node) return false;
  return (
    node.type === 'ConditionalExpression' ||
    (node.type === 'LogicalExpression' && node.operator === '&&')
  );
}

function getCalleeName(node: Extract<Node, { type: 'CallExpression' }>): string | null {
  const callee = node.callee;
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
    return callee.property.name;
  }
  return null;
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow refs that are attached only while a condition holds.',
      url: 'https://github.com/jjenzz/sweepit/tree/main/skills/sweepi/rules/no-conditional-ref.md',
    },
    messages: {
      noConditionalRef:
        'Attach this ref for as long as the element exists. A conditional ref turns a state change into a detach that the receiver has to interpret; report the change as an event instead.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node: Node) {
        const attribute = node as unknown as {
          name: { type: string; name?: string };
          value: { type: string; expression?: Node } | null;
        };
        if (attribute.name.type !== 'JSXIdentifier' || attribute.name.name !== 'ref') return;
        if (attribute.value?.type !== 'JSXExpressionContainer') return;
        const expression = attribute.value.expression;
        if (!expression || !isConditional(expression)) return;
        context.report({ node: expression, messageId: 'noConditionalRef' });
      },
      CallExpression(node: Extract<Node, { type: 'CallExpression' }>) {
        const name = getCalleeName(node);
        if (!name || !MERGE_REF_FUNCTIONS.has(name)) return;
        for (const argument of node.arguments) {
          if (!isConditional(argument)) continue;
          context.report({ node: argument, messageId: 'noConditionalRef' });
        }
      },
    };
  },
};

export default rule;
