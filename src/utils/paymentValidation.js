export const PAYMENT_TYPES = ['Bank', 'Paytm', 'UPI', 'PayPal', 'USDT'];

export const PAYMENT_TYPE_FIELDS = {
  Bank: ['accountHolderName', 'bankName', 'accountNumber', 'ifscCode', 'branchName'],
  Paytm: ['paytmNumber'],
  UPI: ['upiId'],
  PayPal: ['paypalEmail'],
  USDT: ['usdtAddress'],
};

export const ALL_PAYMENT_FIELDS = Object.values(PAYMENT_TYPE_FIELDS).flat();

export const FIELD_RULES = {
  accountHolderName: {
    label: 'Account Holder Name',
    normalize: (val) => val.trim(),
    regex: /^[a-zA-Z][a-zA-Z\s.'-]{1,99}$/,
    message:
      'Account holder name must be 2–100 characters and start with a letter',
  },
  bankName: {
    label: 'Bank Name',
    normalize: (val) => val.trim(),
    regex: /^[a-zA-Z0-9\s.&'()-]{2,100}$/,
    message: 'Bank name must be 2–100 valid characters',
  },
  accountNumber: {
    label: 'Account Number',
    normalize: (val) => val.trim(),
    regex: /^\d{6,20}$/,
    message: 'Account number must be 6 to 20 digits',
  },
  ifscCode: {
    label: 'IFSC Code',
    normalize: (val) => val.trim().toUpperCase(),
    regex: /^[A-Z]{4}0[A-Z0-9]{6}$/,
    message: 'IFSC code must be 11 characters (e.g., SBIN0001234)',
  },
  branchName: {
    label: 'Branch Name',
    normalize: (val) => val.trim(),
    regex: /^[a-zA-Z0-9\s.,&'()-]{2,100}$/,
    message: 'Branch name must be 2–100 valid characters',
  },
  paytmNumber: {
    label: 'Paytm Number',
    normalize: (val) => val.trim(),
    regex: /^[6-9]\d{9}$/,
    message: 'Paytm number must be a valid 10-digit Indian mobile number',
  },
  upiId: {
    label: 'UPI ID',
    normalize: (val) => val.trim().toLowerCase(),
    regex: /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/,
    message: 'UPI ID must be in a valid format (e.g., username@okaxis)',
  },
  paypalEmail: {
    label: 'PayPal Email',
    normalize: (val) => val.trim().toLowerCase(),
    regex: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
    message: 'PayPal email must be a valid email address',
  },
  usdtAddress: {
    label: 'USDT Address',
    normalize: (val) => val.trim(),
    regex: /^(T[1-9A-HJ-NP-Za-km-z]{33}|0x[a-fA-F0-9]{40})$/,
    message:
      'USDT address must be a valid TRC20 (starts with T, 34 chars) or ERC20/BEP20 (starts with 0x, 42 chars) address',
  },
};

/**
 * Validate and extract ONLY fields belonging to the selected paymentType.
 * Also returns `unsetFields` so updates remove stale fields from other payment types.
 */
export function validateAndSanitizePayment(body = {}) {
  const errors = {};
  const paymentType = typeof body.paymentType === 'string' ? body.paymentType.trim() : '';

  if (!PAYMENT_TYPES.includes(paymentType)) {
    errors.paymentType = `Payment type must be one of: ${PAYMENT_TYPES.join(', ')}`;
    return {
      isValid: false,
      errors,
      sanitizedData: null,
      unsetFields: {},
    };
  }

  const allowedFields = PAYMENT_TYPE_FIELDS[paymentType];
  const sanitizedData = { paymentType };

  for (const field of allowedFields) {
    const rule = FIELD_RULES[field];
    const rawValue = body[field];

    if (typeof rawValue !== 'string' || !rawValue.trim()) {
      errors[field] = `${rule.label} is required`;
      continue;
    }

    const normalized = rule.normalize(rawValue);
    if (!rule.regex.test(normalized)) {
      errors[field] = rule.message;
      continue;
    }

    sanitizedData[field] = normalized;
  }

  const unsetFields = {};
  for (const field of ALL_PAYMENT_FIELDS) {
    if (!allowedFields.includes(field)) {
      unsetFields[field] = 1;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitizedData,
    unsetFields,
  };
}

/**
 * Escape special regular expression characters for safe MongoDB $regex queries.
 */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
