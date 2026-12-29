import type { Rule, Scope } from 'eslint';
import type ts from 'typescript';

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
    const { program, esTreeNodeToTSNodeMap } = sourceCode.parserServices as ParserServices;
    const functions: any[] = [];
    const literalPositions = new Map<ts.Node, Set<number>>();

    function collectFunction(node: any) {
      functions.push(node);
    }

    function collectLiteralArguments(call: any) {
      const positions = getLiteralPositions(call);
      if (!program || !esTreeNodeToTSNodeMap || positions.length === 0) return;
      if (isNamedWrapperCall(call)) return;

      const callNode = esTreeNodeToTSNodeMap.get(call) as ts.CallExpression;
      const declaration = program.getTypeChecker().getResolvedSignature(callNode)?.declaration;
      if (!declaration) return;
      const knownPositions = literalPositions.get(declaration) ?? [];
      literalPositions.set(declaration, new Set([...knownPositions, ...positions]));
    }

    function checkParameters(node: any) {
      const declaration = esTreeNodeToTSNodeMap?.get(node);
      const positions = declaration && literalPositions.get(declaration);
      const variables = sourceCode.getDeclaredVariables(node);

      for (const [index, parameter] of node.params.entries()) {
        if (!isBooleanParameter(parameter)) continue;
        // Callers usually pass state to a required boolean, such as `rtl`, and a literal to a flag.
        const isFlag = !isRequired(parameter) || positions?.has(index);
        if (!isFlag) continue;

        const { name } = getIdentifier(parameter);
        const variable = variables.find((candidate) => candidate.name === name);
        if (!variable || !decidesBranch(variable, sourceCode)) continue;
        context.report({ node: parameter, messageId: 'noFlagArgument', data: { name } });
      }
    }

    return {
      FunctionDeclaration: collectFunction,
      FunctionExpression: collectFunction,
      ArrowFunctionExpression: collectFunction,
      CallExpression: collectLiteralArguments,
      // A function can be declared before the calls that show how it is used.
      'Program:exit'() {
        functions.forEach(checkParameters);
      },
    };
  },
};

interface ParserServices {
  program?: ts.Program;
  esTreeNodeToTSNodeMap?: { get(node: unknown): ts.Node | undefined };
}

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
 * getLiteralPositions
 * -----------------------------------------------------------------------------------------------*/

function getLiteralPositions(call: any): number[] {
  return call.arguments.flatMap((argument: any, index: number) =>
    typeof argument.value === 'boolean' ? [index] : [],
  );
}

/* -------------------------------------------------------------------------------------------------
 * isNamedWrapperCall
 * -----------------------------------------------------------------------------------------------*/

// `const archive = (id) => update(id, true)` gives callers a clear name and hides the flag, so
// the shared implementation can keep it.
function isNamedWrapperCall(call: any): boolean {
  const { parent } = call;
  const isStatement = parent.type === 'ReturnStatement' || parent.type === 'ExpressionStatement';
  const isOnlyStatement =
    isStatement && parent.parent.type === 'BlockStatement' && parent.parent.body.length === 1;
  const wrapper = isOnlyStatement ? parent.parent.parent : parent;
  switch (wrapper?.type) {
    case 'FunctionDeclaration':
      return true;
    case 'FunctionExpression':
    case 'ArrowFunctionExpression':
      return Boolean(wrapper.parent.id ?? wrapper.parent.key);
    default:
      return false;
  }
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
