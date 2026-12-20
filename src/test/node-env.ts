// `import "@/test/node-env"` as the first import of a test file that must run without a browser (was `@vitest-environment node`).
import { removeDom } from "./dom"

removeDom()
