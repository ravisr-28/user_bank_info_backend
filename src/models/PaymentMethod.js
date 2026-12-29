import mongoose from 'mongoose';
import {
  PAYMENT_TYPES,
  PAYMENT_TYPE_FIELDS,
  ALL_PAYMENT_FIELDS,
  validateAndSanitizePayment,
} from '../utils/paymentValidation.js';

const paymentMethodSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    paymentType: {
      type: String,
      enum: PAYMENT_TYPES,
      required: [true, 'Payment type is required'],
      index: true,
    },
    // Bank fields
    accountHolderName: { type: String, trim: true },
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, trim: true, uppercase: true },
    branchName: { type: String, trim: true },
    // Paytm field
    paytmNumber: { type: String, trim: true },
    // UPI field
    upiId: { type: String, trim: true, lowercase: true },
    // PayPal field
    paypalEmail: { type: String, trim: true, lowercase: true },
    // USDT field
    usdtAddress: { type: String, trim: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Enforce that only fields for the selected paymentType are validated and stored
paymentMethodSchema.pre('validate', async function enforceSelectedTypeFields() {
  if (!PAYMENT_TYPES.includes(this.paymentType)) {
    return;
  }

  const allowedFields = PAYMENT_TYPE_FIELDS[this.paymentType];
  for (const field of ALL_PAYMENT_FIELDS) {
    if (!allowedFields.includes(field)) {
      this[field] = undefined;
    }
  }

  const { isValid, errors, sanitizedData } = validateAndSanitizePayment(this.toObject());
  if (!isValid) {
    for (const [field, message] of Object.entries(errors)) {
      this.invalidate(field, message);
    }
    return;
  }

  for (const field of allowedFields) {
    this[field] = sanitizedData[field];
  }
});

paymentMethodSchema.index({ user: 1, createdAt: -1 });

const PaymentMethod = mongoose.model('PaymentMethod', paymentMethodSchema);
export default PaymentMethod;
