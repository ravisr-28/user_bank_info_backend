import PaymentMethod from '../models/PaymentMethod.js';
import User from '../models/User.js';
import { escapeRegex } from '../utils/paymentValidation.js';

const DIRECT_FILTER_FIELDS = [
  'paymentType',
  'bankName',
  'ifscCode',
  'paytmNumber',
  'upiId',
  'paypalEmail',
  'usdtAddress',
];

export async function getAllPayments(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = {};

    for (const field of DIRECT_FILTER_FIELDS) {
      const raw = req.query[field];
      if (typeof raw === 'string' && raw.trim()) {
        filter[field] = { $regex: escapeRegex(raw.trim()), $options: 'i' };
      }
    }

    // Filter by username (case-insensitive partial match on User.username)
    const rawUsername = req.query.username;
    if (typeof rawUsername === 'string' && rawUsername.trim()) {
      const matchingUsers = await User.find({
        username: { $regex: escapeRegex(rawUsername.trim()), $options: 'i' },
      }).select('_id');

      if (matchingUsers.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          payments: [],
          pagination: {
            total: 0,
            page,
            limit,
            totalPages: 0,
            hasNextPage: false,
            hasPrevPage: false,
          },
        });
      }

      filter.user = { $in: matchingUsers.map((u) => u._id) };
    }

    // Optional general search across username and payment fields
    const rawSearch = req.query.search;
    if (typeof rawSearch === 'string' && rawSearch.trim()) {
      const safeRegex = { $regex: escapeRegex(rawSearch.trim()), $options: 'i' };
      const searchUsers = await User.find({
        $or: [{ username: safeRegex }, { email: safeRegex }],
      }).select('_id');

      const orConditions = [
        { paymentType: safeRegex },
        { accountHolderName: safeRegex },
        { bankName: safeRegex },
        { accountNumber: safeRegex },
        { ifscCode: safeRegex },
        { branchName: safeRegex },
        { paytmNumber: safeRegex },
        { upiId: safeRegex },
        { paypalEmail: safeRegex },
        { usdtAddress: safeRegex },
      ];

      if (searchUsers.length > 0) {
        orConditions.push({ user: { $in: searchUsers.map((u) => u._id) } });
      }

      filter.$or = orConditions;
    }

    const [payments, total] = await Promise.all([
      PaymentMethod.find(filter)
        .populate('user', 'username email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      PaymentMethod.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      count: payments.length,
      payments,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (err) {
    return next(err);
  }
}
