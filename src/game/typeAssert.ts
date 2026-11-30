/**
 * Compile-time assertion: a call type-checks only when T is assignable to `true`.
 * Does nothing at runtime; it replaces `const _x: Check = true; void _x;` without an unused value.
 */
export function assertType<T extends true>(_value?: T): void {}
