type TaskQueue = {
  // Runs after every earlier task with the same key
  enqueue: <T>(key: string, task: () => Promise<T>) => Promise<T>
  // For tests
  clear: () => void
}

type Tails = Map<string, Promise<unknown>>

// Why not a plain Map: context/docs/git-vault-notes.md § Index lock
const sharedTails = (name: string): Tails => {
  const shared = globalThis as unknown as Record<symbol, Tails | undefined>
  return (shared[Symbol.for(`devvault.queue.${name}`)] ??= new Map())
}

// A failure goes only to its own caller, and the next task still runs
export const createTaskQueue = (name: string): TaskQueue => {
  const tails = sharedTails(name)

  return {
    enqueue: (key, task) => {
      const previous = tails.get(key) ?? Promise.resolve()
      const next = previous.then(task, task)

      tails.set(
        key,
        next.catch(() => undefined),
      )

      return next
    },
    clear: () => tails.clear(),
  }
}
