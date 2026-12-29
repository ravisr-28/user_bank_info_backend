import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateRegisterInput, validateLoginInput } from '../utils/authValidation.js';

function signToken(user) {
  if (!env.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server', 500);
  }
  return jwt.sign({ id: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function formatUserResponse(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export async function register(req, res, next) {
  try {
    const { isValid, errors, sanitized } = validateRegisterInput(req.body);
    if (!isValid) {
      return next(new AppError('Validation failed', 400, errors));
    }

    const existingUser = await User.findOne({ email: sanitized.email });
    if (existingUser) {
      return next(new AppError('An account with this email already exists', 409));
    }

    // Registration always assigns the standard "user" role regardless of input
    const user = await User.create({
      username: sanitized.username,
      email: sanitized.email,
      password: sanitized.password,
      role: 'user',
    });

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { isValid, errors, sanitized } = validateLoginInput(req.body);
    if (!isValid) {
      return next(new AppError('Validation failed', 400, errors));
    }

    const user = await User.findOne({ email: sanitized.email }).select('+password');
    if (!user || !(await user.comparePassword(sanitized.password))) {
      return next(new AppError('Invalid email or password', 401));
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    return res.status(200).json({
      success: true,
      user: formatUserResponse(req.user),
    });
  } catch (err) {
    return next(err);
  }
}
