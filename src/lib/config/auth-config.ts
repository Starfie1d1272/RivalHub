export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_BYTES = 72;

export const PASSWORD_POLICY_MESSAGE = `密码至少 ${MIN_PASSWORD_LENGTH} 位，最多 ${MAX_PASSWORD_BYTES} 个 UTF-8 字节，并包含大写字母、小写字母、数字和特殊字符`;

/** Everyday guidance; the byte ceiling is reported by the server when it is exceeded. */
export const PASSWORD_COMPOSITION_MESSAGE = `密码至少 ${MIN_PASSWORD_LENGTH} 位，并包含大写字母、小写字母、数字和特殊字符`;

const PASSWORD_SPECIAL_CHARACTERS = "!@#$%^&*()_+-=[]{};':\"|<>?,./`~";

export function isPasswordPolicySatisfied(password: string): boolean {
  return (
    password.length >= MIN_PASSWORD_LENGTH &&
    new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    [...password].some((character) => PASSWORD_SPECIAL_CHARACTERS.includes(character))
  );
}
