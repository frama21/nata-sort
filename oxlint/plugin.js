// Project lint rules that oxlint has no native version of (ESLint-compatible rule API, loaded through
// `jsPlugins` in .oxlintrc.json). Each rule has a valid/invalid test in src/shared/tests/unit-test/lint.

/** A JSDoc block is a block comment that starts with two asterisks. */
const isJsdoc = comment => comment.type === "Block" && comment.value.startsWith("*")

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
  create(context) {
    const source = context.sourceCode
    return {
      FunctionDeclaration(node) {
        if (!node.body) return // an overload signature or `declare function`
        const exported =
          node.parent?.type === "ExportNamedDeclaration" || node.parent?.type === "ExportDefaultDeclaration"
        const comments = source.getCommentsBefore(exported ? node.parent : node)
        if (comments.length > 0 && isJsdoc(comments[comments.length - 1])) return
        context.report({
          node: node.id ?? node,
          message: `Missing JSDoc comment for function ${node.id ? `'${node.id.name}'` : "declaration"}.`
        })
      }
    }
  }
}

export default { meta: { name: "nata" }, rules: { "require-jsdoc": requireJsdoc } }
