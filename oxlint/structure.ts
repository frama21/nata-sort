// Structure rules of "Structure Base Code Project Frontend ReactJS", section 4.1, for the folders listed in SCOPES.
// A rule only looks at files under a scope (not under tests/); the folder kind comes from the file's path.
// The file, import, barrel, layer and size rules live in scripts/check-structure.ts (they need the file system).

/** Source folders the rules apply to. Everything else is still PENDING (features, shared, app). */
export const SCOPES = ["/src/core/"]

/** The folder that holds each kind of content. */
export const KIND_FOLDERS = ["constants", "types", "helpers", "schemas", "services", "contexts", "hooks", "stores"]

interface Node {
  type: string
  parent?: Node
  id?: { type: string; name?: string } | null
  declarations?: Node[]
  declaration?: Node | null
  name?: string
}
interface Context {
  filename: string
  report(descriptor: { node: Node; message: string }): void
}

/**
 * The kind folder a path sits in, when the file is a checked source file.
 * @param filename - Absolute path of the linted file.
 * @returns "" for a source file outside a kind folder, the folder name, or null when the file is not checked.
 */
export const kindOf = (filename: string): string | null => {
  const path = filename.replaceAll("\\", "/")
  const scope = SCOPES.find(s => path.includes(s))
  if (!scope || path.includes("/tests/")) return null
  const parts = path.slice(path.indexOf(scope) + scope.length).split("/")
  return parts.slice(0, -1).findLast(p => KIND_FOLDERS.includes(p)) ?? ""
}

const UPPER = /^[A-Z][A-Z0-9_]*$/
const HOOK = /^use[A-Z]/

/**
 * The names a variable declaration introduces, at the top of the module only.
 * @param node - A VariableDeclaration.
 * @returns Identifier nodes of its declarators.
 */
const declaredIds = (node: Node) =>
  (node.declarations ?? []).flatMap(d => (d.id?.type === "Identifier" ? [d.id as Node] : []))

/** One block per folder kind, as the page asks, so the options never overwrite each other. */
export const structureRule = {
  meta: {
    type: "problem",
    docs: { description: "Constants, types, hooks and exports live in their own folders." },
    schema: []
  },
  create(context: Context) {
    const kind = kindOf(context.filename)
    if (kind === null) return {}
    const top = (node: Node) =>
      node.parent?.type === "Program" ||
      (node.parent?.type === "ExportNamedDeclaration" && node.parent.parent?.type === "Program")
    return {
      ExportAllDeclaration(node: Node) {
        context.report({ node, message: "`export *` is forbidden: re-export the public names explicitly." })
      },
      TSInterfaceDeclaration(node: Node) {
        if (kind !== "types") context.report({ node, message: "Interfaces live in `types/<topic>.types.ts`." })
      },
      TSTypeAliasDeclaration(node: Node) {
        if (kind !== "types") context.report({ node, message: "Types live in `types/<topic>.types.ts`." })
      },
      VariableDeclaration(node: Node) {
        if (!top(node)) return
        for (const id of declaredIds(node)) {
          const name = id.name ?? ""
          if (kind === "constants" && node.parent?.type === "ExportNamedDeclaration" && !UPPER.test(name))
            context.report({ node: id, message: `Exports of \`constants/\` are UPPER_SNAKE_CASE: ${name}.` })
          if (kind !== "constants" && UPPER.test(name))
            context.report({ node: id, message: `Constant ${name} lives in \`constants/<topic>.constants.ts\`.` })
          if (kind !== "hooks" && kind !== "stores" && HOOK.test(name))
            context.report({ node: id, message: `Hook ${name} lives in \`hooks/useXxx.ts\`.` })
        }
      },
      FunctionDeclaration(node: Node) {
        if (kind !== "hooks" && kind !== "stores" && HOOK.test(node.id?.name ?? ""))
          context.report({ node, message: `Hook ${node.id?.name} lives in \`hooks/useXxx.ts\`.` })
      }
    }
  }
}
