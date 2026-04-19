// CLI 规范退出码
// 对 AI 调用者的契约：每一个非零码都代表一类可机读的失败

export const ExitCode = {
  Ok: 0,
  Generic: 1,
  BadArgs: 2,
  ApiError: 3,
  Cancelled: 4,
  InsufficientBalance: 5,
  CheckpointConflict: 6
} as const

export type ExitCodeValue = (typeof ExitCode)[keyof typeof ExitCode]
