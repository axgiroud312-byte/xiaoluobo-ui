// 从 stdin 读取 JSON 或文本

export async function readStdin(): Promise<string> {
  // TTY 下 stdin 不会自动结束，避免挂起
  if (process.stdin.isTTY) return ''

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    process.stdin.on('data', (c: Buffer) => chunks.push(c))
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
    process.stdin.on('error', reject)
  })
}

export async function readStdinJson<T = unknown>(): Promise<T | null> {
  const text = await readStdin()
  if (!text.trim()) return null
  return JSON.parse(text) as T
}
