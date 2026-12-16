import fs from 'node:fs/promises'
import path from 'node:path'

const readName = async (folder: string): Promise<string | null> => {
  try {
    const text = await fs.readFile(path.join(folder, 'package.json'), 'utf8')
    const { name } = JSON.parse(text) as { name?: unknown }
    return typeof name === 'string' ? name : null
  } catch {
    return null
  }
}

// From `src/cli` in a checkout, or `dist/` in an installed copy
export const findPackageRoot = async (
  start: string,
  name: string,
): Promise<string> => {
  let folder = path.resolve(start)
  for (;;) {
    if ((await readName(folder)) === name) return folder
    const parent = path.dirname(folder)
    if (parent === folder) {
      throw new Error(`No package.json named ${name} above ${start}.`)
    }
    folder = parent
  }
}

// An installed copy has no source, so it can't be built where it is
export const isSourceCheckout = (root: string): Promise<boolean> =>
  fs.stat(path.join(root, 'src', 'app')).then(
    (stats) => stats.isDirectory(),
    () => false,
  )
