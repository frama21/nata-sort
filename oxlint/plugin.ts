// Project lint rules that oxlint has no native version of (ESLint-compatible rule API, loaded through
// `jsPlugins` in .oxlintrc.json). Each rule has a valid/invalid test in src/shared/tests/unit-test/lint.
import { structureRule } from "./structure.ts"

// The parts of the ESTree / rule-context API these rules use (oxlint ships no types for its plugin API).
interface Comment {
  type: string
  value: string
}
interface AstNode {
  type: string
  parent?: AstNode
  id?: { name: string } | null
  body?: unknown
  params: AstNode[]
  name?: string
  left?: AstNode
  argument?: AstNode
  parameter?: AstNode
}
interface RuleContext {
  sourceCode: { getCommentsBefore(node: AstNode): Comment[] }
  report(descriptor: { node: AstNode | { name: string }; message: string }): void
}

/**
 * A JSDoc block is a block comment that starts with two asterisks.
 * @param comment - The comment.
 * @returns Whether it is a JSDoc block.
 */
const isJsdoc = (comment: Comment) => comment.type === "Block" && comment.value.startsWith("*")

/**
 * The same as eslint-plugin-jsdoc's `require-jsdoc` with its defaults: every function declaration needs a
 * JSDoc block directly before it (before `export` when exported). Arrow functions and methods are not required.
 */
const requireJsdoc = {
  meta: {
    type: "suggestion",
    docs: { description: "Require a JSDoc block before function declarations." },
    schema: []
  },
  create(context: RuleContext) {
    const source = context.sourceCode
    return {
      FunctionDeclaration(node: AstNode) {
        if (!node.body) return // an overload signature or `declare function`
        const exported =
          node.parent?.type === "ExportNamedDeclaration" || node.parent?.type === "ExportDefaultDeclaration"
        const comments = source.getCommentsBefore(exported && node.parent ? node.parent : node)
        if (comments.length > 0 && isJsdoc(comments[comments.length - 1])) return
        context.report({
          node: node.id ?? node,
          message: `Missing JSDoc comment for function ${node.id ? `'${node.id.name}'` : "declaration"}.`
        })
      }
    }
  }
}

/**
 * The statement a JSDoc block is attached to for a function node.
 * @param fn - Function node.
 * @returns The node whose leading comment documents the function.
 */
const anchor = (fn: AstNode): AstNode => {
  let node = fn
  if (fn.type !== "FunctionDeclaration") {
    const parent = fn.parent
    if (parent?.type === "VariableDeclarator") node = parent.parent ?? parent
    else if (parent && ["Property", "MethodDefinition", "PropertyDefinition"].includes(parent.type)) node = parent
  }
  const outer = node.parent
  return outer?.type === "ExportNamedDeclaration" || outer?.type === "ExportDefaultDeclaration" ? outer : node
}

/**
 * Identifier name of a parameter.
 * @param param - Parameter node.
 * @returns The name, or undefined for a destructured parameter (any root name is fine).
 */
const paramName = (param: AstNode | undefined): string | undefined => {
  if (!param) return undefined
  if (param.type === "Identifier") return param.name
  if (param.type === "AssignmentPattern") return paramName(param.left)
  if (param.type === "RestElement") return paramName(param.argument)
  if (param.type === "TSParameterProperty") return paramName(param.parameter)
  return undefined
}

/**
 * Names after `@param`, without types, brackets, defaults and nested `a.b` entries.
 * @param comment - JSDoc comment.
 * @returns Documented parameter names in order.
 */
const documentedNames = (comment: Comment) =>
  [...comment.value.matchAll(/@param\s+(?:\{[^}]*\}\s+)?(\[[^\]]*\]|\S+)/g)]
    .map(m =>
      m[1]
        .replace(/^\[|\]$/g, "")
        .replace(/=.*$/, "")
        .replace(/^\.\.\./, "")
    )
    .filter(name => !name.includes("."))

/** The same as eslint-plugin-jsdoc's `check-param-names`: `@param` names match the signature, in order. */
const checkParamNames = {
  meta: {
    type: "problem",
    docs: { description: "@param names match the function's parameters." },
    schema: []
  },
  create(context: RuleContext) {
    const check = (node: AstNode) => {
      const comment = context.sourceCode.getCommentsBefore(anchor(node)).at(-1)
      if (!comment || !isJsdoc(comment)) return
      documentedNames(comment).forEach((name, i) => {
        const param = node.params[i]
        const actual = param && paramName(param)
        if (!param) context.report({ node, message: `@param "${name}" does not exist in the signature.` })
        else if (actual !== undefined && actual !== name)
          context.report({ node, message: `Expected @param names to be "${actual}". Got "${name}".` })
      })
    }
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check }
  }
}

export default {
  meta: { name: "nata" },
  rules: { "require-jsdoc": requireJsdoc, "check-param-names": checkParamNames, structure: structureRule }
}
