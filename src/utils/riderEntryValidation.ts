// Input checks are presentation assistance only. Firebase and the Rider API retain authority.
export function validateRiderEmail(value: string, typeMismatch = false): string {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter your email address.';
  if (typeMismatch || !/^[^\s@]+@[^\s@]+$/.test(trimmed)) return 'Enter a valid email address.';
  return '';
}

export function validateRiderPassword(value: string, isSignUp: boolean): string {
  if (!value.length) return 'Enter your password.';
  if (isSignUp && value.length < 6) return 'Use at least 6 characters.';
  return '';
}

export function validateRiderName(value: string): string {
  const length = value.trim().length;
  if (length < 2) return 'Enter at least 2 characters for your name.';
  if (length > 100) return 'Use 100 characters or fewer.';
  return '';
}

/**
 * Keep the original typed value in the form. Only normalize separators for submission,
 * without inserting a country code or dropping any digits.
 */
export function normalizeRiderPhone(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\+?[0-9][0-9 ()-]*$/.test(trimmed) && !/^\([0-9]+\)[0-9 ()-]*$/.test(trimmed)) return null;
  const compact = trimmed.replace(/[ ()-]/g, '');
  if (/^0\d{9}$/.test(compact)) return compact;
  if (compact.startsWith('+27')) return /^\+27[1-9]\d{8}$/.test(compact) ? compact : null;
  // Current server accepts international numbers. Explicit + prefix avoids guessing the country.
  if (/^\+[1-9]\d{6,14}$/.test(compact)) return compact;
  return null;
}

export function validateRiderPhone(value: string): string {
  if (!value.trim()) return 'Enter your phone number.';
  if (normalizeRiderPhone(value) === null) return 'Use 10 digits starting with 0, or +27 and 9 digits. For other countries, include + and the country code.';
  return '';
}
