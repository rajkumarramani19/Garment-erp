export const RESET_COOKIE = "reset-phone";
export const MIN_PASSWORD = 8;

export const RESET_ERRORS = {
  phone: "That phone number doesn't look right. Use your 10-digit mobile number.",
  code: "That code is wrong or too old. Check it, or ask for a new one.",
  short: `Use at least ${MIN_PASSWORD} letters or numbers for the new password.`,
  match: "The two passwords are not the same.",
  refused: "That password was not accepted. Send a new code and choose a stronger one.",
  expired: "That took too long. Please start again.",
};
export type ResetError = keyof typeof RESET_ERRORS;
