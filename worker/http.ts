/** An error whose message is meant for the person using the app. */
export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

export type Input = Record<string, unknown>;

/** Readers for untrusted request data. Each returns a clean value or refuses the request. */
export function text(input: Input, key: string, max = 200): string {
  const value = input[key];
  if (typeof value !== "string" || !value.trim()) throw new UserError(`Please fill in: ${key.replace(/_/g, " ")}.`);
  if (value.trim().length > max) throw new UserError(`Too long: ${key.replace(/_/g, " ")}.`);
  return value.trim();
}

export function optionalText(input: Input, key: string, max = 200): string | null {
  const value = input[key];
  return value === undefined || value === null || value === "" ? null : text(input, key, max);
}

export function number(input: Input, key: string, min: number, max: number): number {
  const value = input[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new UserError(`${key.replace(/_/g, " ")} must be between ${min} and ${max}.`);
  }
  return value;
}

export function oneOf<T extends string>(input: Input, key: string, allowed: readonly T[]): T {
  const value = allowed.find((a) => a === input[key]);
  if (!value) throw new UserError(`Choose a valid ${key.replace(/_/g, " ")}.`);
  return value;
}

export function time(value: unknown): string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new UserError("Enter a valid time.");
  return value;
}
