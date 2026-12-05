// 解析器统一契约
// resolve(ctx) -> { url, headers?, filename?, note? }
// ctx: { url, pwd, env, request, provider }
export class ResolveError extends Error {
  constructor(message, hint = '') {
    super(message);
    this.name = 'ResolveError';
    this.hint = hint;
  }
}
