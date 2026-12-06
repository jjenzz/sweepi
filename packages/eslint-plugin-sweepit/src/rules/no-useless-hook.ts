import type { Rule, SourceCode } from 'eslint';

function isUseName(name: string): boolean {
  return name.startsWith('use') && name.length > 3;
}

function isHookName(name: string): boolean {
  return name === 'use' || isUseName(name);
}

function isHookCall(node: Rule.Node): boolean {
  if (node.type !== 'CallExpression') return false;
  const callee = node.callee;
  if (callee.type === 'Identifier') return isHookName(callee.name);
  return (
    callee.type === 'MemberExpression' &&
    callee.property.type === 'Identifier' &&
    isHookName(callee.property.name)
  );
}

function callsAnyHook(node: Rule.Node, visitorKeys: SourceCode.VisitorKeys): boolean {
  if (isHookCall(node)) return true;
  const typedNode = node as unknown as Record<string, unknown>;
  for (const key of visitorKeys[node.type] ?? []) {
    const value = typedNode[key];
    const children = Array.isArray(value) ? value : [value];
    for (const child of children) {
      if (child && typeof child === 'object' && 'type' in child) {
        if (callsAnyHook(child as Rule.Node, visitorKeys)) return true;
      }
    }
  }
  return false;
}

function getFunctionBody(
  node:
    | { type: 'FunctionDeclaration'; body: Rule.Node }
    | { type: 'FunctionExpression'; body: Rule.Node }
    | { type: 'ArrowFunctionExpression'; body: Rule.Node },
): Rule.Node {
  return node.body;
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow use* functions that do not call a React hook or another use* function',
      url: 'https://github.com/jjenzz/sweepit/tree/main/skills/sweepi/rules/no-useless-hook.md',
    },
    messages: {
      noUselessHook: "Function '{{name}}' is named like a hook but does not call React hooks.",
    },
    schema: [],
  },
  create(context) {
    function checkHookLikeFunction(
      name: string,
      body: Rule.Node | null | undefined,
      reportNode: Rule.Node,
    ) {
      if (!isUseName(name)) return;
      if (body && callsAnyHook(body, context.sourceCode.visitorKeys)) return;
      context.report({
        node: reportNode,
        messageId: 'noUselessHook',
        data: { name },
      });
    }

    return {
      FunctionDeclaration(node: Rule.Node) {
        const fn = node as unknown as {
          id: { name: string } | null;
          body: Rule.Node;
        };
        if (!fn.id) return;
        checkHookLikeFunction(fn.id.name, getFunctionBody(node as never), fn.id as Rule.Node);
      },
      VariableDeclarator(node: Rule.Node) {
        const decl = node as unknown as {
          id: Rule.Node;
          init: Rule.Node | null | undefined;
        };
        const { id, init } = decl;
        if (id.type !== 'Identifier') return;
        const name = (id as unknown as { name: string }).name;
        if (!isUseName(name)) return;
        if (init?.type !== 'ArrowFunctionExpression' && init?.type !== 'FunctionExpression') {
          return;
        }
        const body = getFunctionBody(init as never);
        checkHookLikeFunction(name, body, id);
      },
    };
  },
};

export default rule;
