// Without a time limit: a server that is slow to answer is still running
export const isServerReachable = async (
  // Stops asking, and the answer means nothing then
  signal?: AbortSignal,
): Promise<boolean> => {
  try {
    await fetch('/api/ping', { cache: 'no-store', signal })
    return true
  } catch {
    return false
  }
}
