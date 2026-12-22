export const console = {
  log: (...args: defined[]) => print(...args),
  warn: (...args: defined[]) => warn(...args),
  error: (...args: defined[]) => warn(...args), // warn, so it doesn't throw
}