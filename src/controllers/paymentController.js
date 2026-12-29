import mongoose from 'mongoose';
import PaymentMethod from '../models/PaymentMethod.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateAndSanitizePayment } from '../utils/paymentValidation.js';

export async function getMyPayments(req, res, next) {
  try {
    const payments = await PaymentMethod.find({ user: req.user._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: payments.length,
      payments,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createPayment(req, res, next) {
  try {
    const { isValid, errors, sanitizedData } = validateAndSanitizePayment(req.body);
    if (!isValid) {
      return next(new AppError('Validation failed', 400, errors));
    }

    const payment = await PaymentMethod.create({
      user: req.user._id,
      ...sanitizedData,
    });

    return res.status(201).json({
      success: true,
      message: 'Payment method added successfully',
      payment,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updatePayment(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid payment method ID', 400));
    }

    const existing = await PaymentMethod.findById(id);
    if (!existing) {
      return next(new AppError('Payment method not found', 404));
    }

    if (existing.user.toString() !== req.user._id.toString()) {
      return next(
        new AppError('Access denied. You can only modify your own payment methods.', 403)
      );
    }

    const { isValid, errors, sanitizedData, unsetFields } =
      validateAndSanitizePayment(req.body);
    if (!isValid) {
      return next(new AppError('Validation failed', 400, errors));
    }

    const updated = await PaymentMethod.findByIdAndUpdate(
      existing._id,
      {
        $set: sanitizedData,
        $unset: unsetFields,
      },
      { returnDocument: 'after' }
    );

    return res.status(200).json({
      success: true,
      message: 'Payment method updated successfully',
      payment: updated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deletePayment(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid payment method ID', 400));
    }

    const existing = await PaymentMethod.findById(id);
    if (!existing) {
      return next(new AppError('Payment method not found', 404));
    }

    if (existing.user.toString() !== req.user._id.toString()) {
      return next(
        new AppError('Access denied. You can only delete your own payment methods.', 403)
      );
    }

    await existing.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Payment method deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}
