import type { Rule } from 'eslint';

type Node = Rule.Node;

const ATTRIBUTE_METHODS = new Set(['getAttribute', 'hasAttribute', 'getAttributeNode']);
const SELECTOR_METHODS = new Set(['querySelector', 'querySelectorAll', 'closest', 'matches']);

function getStaticPrefix(node: Node | undefined): string | null {
  if (!node) return null;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral') return node.quasis[0]?.value.cooked ?? null;
  return null;
}

function getStaticText(node: Node | undefined): string | null {
  if (!node) return null;
  if (node.type === 'TemplateLiteral') {
    return node.quasis.map((quasi) => quasi.value.cooked ?? '').join('');
  }
  return getStaticPrefix(node);
}

function isWriteTarget(node: Node): boolean {
  let current = node;
  while (current.parent?.type === 'MemberExpression' && current.parent.object === current) {
    current = current.parent as Node;
  }
  const parent = current.parent as Node | null;
  if (parent?.type === 'AssignmentExpression' && parent.left === current) return true;
  return parent?.type === 'UnaryExpression' && parent.operator === 'delete';
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow reading data attributes from the DOM to learn what another part is doing.',
      url: 'https://github.com/jjenzz/sweepit/tree/main/skills/sweepi/rules/no-data-attribute-reads.md',
    },
    messages: {
      noDataAttributeRead:
        'Do not read data attributes to learn what another part is doing. Take that state as an input, or have its owner report the event.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node: Extract<Node, { type: 'CallExpression' }>) {
        const callee = node.callee;
        if (callee.type !== 'MemberExpression' || callee.property.type !== 'Identifier') return;
        const method = callee.property.name;
        const [firstArgument] = node.arguments as Node[];
        if (ATTRIBUTE_METHODS.has(method)) {
          if (!getStaticPrefix(firstArgument)?.startsWith('data-')) return;
          context.report({ node, messageId: 'noDataAttributeRead' });
          return;
        }
        if (SELECTOR_METHODS.has(method)) {
          if (!getStaticText(firstArgument)?.includes('[data-')) return;
          context.report({ node, messageId: 'noDataAttributeRead' });
        }
      },
      MemberExpression(node: Extract<Node, { type: 'MemberExpression' }>) {
        if (node.computed || node.property.type !== 'Identifier') return;
        if (node.property.name !== 'dataset') return;
        if (isWriteTarget(node)) return;
        context.report({ node, messageId: 'noDataAttributeRead' });
      },
    };
  },
};

export default rule;
