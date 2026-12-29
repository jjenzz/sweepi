import type { Rule, Scope } from 'eslint';

const rule: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow boolean parameters that choose what a function does',
      url: 'https://github.com/jjenzz/sweepit/tree/main/skills/sweepi/rules/no-flag-arguments.md',
    },
    messages: {
      noFlagArgument:
        "'{{name}}' is a flag argument: it chooses what this function does. Split the behaviours into separate functions, or pass the value that differs.",
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context;

    function checkParameters(node: any) {
      const variables = sourceCode.getDeclaredVariables(node);
      for (const [index, parameter] of node.params.entries()) {
        if (!isBooleanParameter(parameter)) continue;
        // Callers usually pass state to a required boolean, such as `rtl`, and a literal to a flag.
        const isFlag = !isRequired(parameter) || receivesLiteral(node, index, sourceCode);
        if (!isFlag) continue;

        const { name } = getIdentifier(parameter);
        const variable = variables.find((candidate) => candidate.name === name);
        if (!variable || !decidesBranch(variable, sourceCode)) continue;
        context.report({ node: parameter, messageId: 'noFlagArgument', data: { name } });
      }
    }

    return {
      FunctionDeclaration: checkParameters,
      FunctionExpression: checkParameters,
      ArrowFunctionExpression: checkParameters,
    };
  },
};

/* -------------------------------------------------------------------------------------------------
 * isBooleanParameter
 * -----------------------------------------------------------------------------------------------*/

function isBooleanParameter(parameter: any): boolean {
  const identifier = getIdentifier(parameter);
  if (identifier.type !== 'Identifier') return false;

  const annotation = identifier.typeAnnotation?.typeAnnotation;
  if (annotation) return isBooleanType(annotation);
  return parameter.type === 'AssignmentPattern' && typeof parameter.right.value === 'boolean';
}

function isBooleanType(type: any): boolean {
  if (type.type === 'TSUnionType') {
    const definedTypes = type.types.filter(
      (member: any) => member.type !== 'TSUndefinedKeyword' && member.type !== 'TSNullKeyword',
    );
    return definedTypes.length > 0 && definedTypes.every(isBooleanType);
  }
  if (type.type === 'TSLiteralType') return typeof type.literal.value === 'boolean';
  return type.type === 'TSBooleanKeyword';
}

function isRequired(parameter: any): boolean {
  return parameter.type === 'Identifier' && !parameter.optional;
}

function getIdentifier(parameter: any): any {
  return parameter.type === 'AssignmentPattern' ? parameter.left : parameter;
}

/* -------------------------------------------------------------------------------------------------
 * receivesLiteral
 * -----------------------------------------------------------------------------------------------*/

// Only calls in the same file are visible to the rule.
function receivesLiteral(
  node: any,
  index: number,
  sourceCode: Rule.RuleContext['sourceCode'],
): boolean {
  const declaration = node.type === 'FunctionDeclaration' ? node : node.parent;
  const functionVariable = sourceCode
    .getDeclaredVariables(declaration)
    .find((variable) => variable.name === declaration.id?.name);
  if (!functionVariable) return false;

  return functionVariable.references.some(({ identifier }) => {
    const { parent } = identifier as any;
    const isCall = parent.type === 'CallExpression' && parent.callee === identifier;
    return isCall && typeof parent.arguments[index]?.value === 'boolean';
  });
}

/* -------------------------------------------------------------------------------------------------
 * decidesBranch
 * -----------------------------------------------------------------------------------------------*/

function decidesBranch(
  variable: Scope.Variable,
  sourceCode: Rule.RuleContext['sourceCode'],
  visited = new Set<Scope.Variable>(),
): boolean {
  if (visited.has(variable)) return false;
  visited.add(variable);

  return variable.references.some((reference) => {
    if (!reference.isRead()) return false;

    const { node, parent } = getWholeCondition(reference.identifier);
    if (parent.test === node || parent.discriminant === node) return true;
    // `flag && work()` as a statement is an if without the keyword.
    if (parent.type === 'ExpressionStatement') return node.type === 'LogicalExpression';
    // `const skip = !flag` still decides the branch that reads `skip`.
    if (parent.type !== 'VariableDeclarator' || parent.parent.kind !== 'const') return false;
    return sourceCode
      .getDeclaredVariables(parent)
      .some((derived) => decidesBranch(derived, sourceCode, visited));
  });
}

// Climb through `!flag`, `flag === true` and `flag && other` to the code that uses the result.
function getWholeCondition(identifier: any): { node: any; parent: any } {
  let node = identifier;
  while (isPartOfCondition(node.parent)) node = node.parent;
  return { node, parent: node.parent };
}

function isPartOfCondition(node: any): boolean {
  switch (node.type) {
    case 'LogicalExpression':
    case 'TSAsExpression':
    case 'TSNonNullExpression':
    case 'TSSatisfiesExpression':
      return true;
    case 'UnaryExpression':
      return node.operator === '!';
    case 'BinaryExpression':
      return /^[!=]==?$/.test(node.operator);
    default:
      return false;
  }
}

/* ---------------------------------------------------------------------------------------------- */

export default rule;
