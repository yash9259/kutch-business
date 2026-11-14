// One place for every phone / mobile number rule on the site.

/** Keeps digits only, drops a +91 / 0 prefix on paste, and never allows more than 10 digits. */
export const sanitizeMobile = (value: string): string => {
  let digits = value.replace(/\D/g, "");
  if (digits.length > 10) {
    if (digits.startsWith("91") && digits.length >= 12) digits = digits.slice(2);
    else if (digits.startsWith("0")) digits = digits.slice(1);
  }
  return digits.slice(0, 10);
};

/** Valid Indian mobile: exactly 10 digits, starting with 6, 7, 8 or 9. */
export const isValidMobile = (value: string): boolean => /^[6-9][0-9]{9}$/.test(value);

export const MOBILE_ERROR = "Enter a valid 10-digit mobile number (starting with 6, 7, 8 or 9)";
