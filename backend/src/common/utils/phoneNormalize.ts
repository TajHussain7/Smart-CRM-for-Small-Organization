export const DEFAULT_COUNTRY_CODE = "92";

/**
 * Normalizes a phone number into E.164 digits-only format (no leading "+"),
 * which is required by Meta's WhatsApp Cloud API.
 *
 * Examples with defaultCountryCode = "92":
 *   "0300-1234567"   -> "923001234567"
 *   "+92 300 1234567" -> "923001234567"
 *   "00923001234567" -> "923001234567"
 *   "3001234567"     -> "923001234567"
 */
export function normalizePhoneNumber(
  raw: string,
  defaultCountryCode: string = process.env.DEFAULT_COUNTRY_CODE || DEFAULT_COUNTRY_CODE
): string {
  const cc = defaultCountryCode.replace(/\D/g, "") || DEFAULT_COUNTRY_CODE;
  let digits = (raw || "").replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  // Strip international exit prefix "00"
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  // Local trunk prefix "0" (e.g., 03001234567 -> 923001234567)
  if (digits.startsWith("0") && digits.length >= 10 && digits.length <= 12) {
    digits = `${cc}${digits.slice(1)}`;
  } else if (
    // Missing country code for 10-digit mobile numbers (e.g., PK 3001234567)
    digits.length === 10 &&
    !digits.startsWith(cc) &&
    (cc !== "92" || digits.startsWith("3"))
  ) {
    digits = `${cc}${digits}`;
  }

  return digits;
}

/**
 * Returns true if the normalized phone number is plausible E.164 (10-15 digits).
 */
export function isValidWhatsAppPhone(
  raw: string,
  defaultCountryCode: string = process.env.DEFAULT_COUNTRY_CODE || DEFAULT_COUNTRY_CODE
): boolean {
  const normalized = normalizePhoneNumber(raw, defaultCountryCode);
  return /^\d{10,15}$/.test(normalized);
}
