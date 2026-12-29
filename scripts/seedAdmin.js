import env from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import { EMAIL_REGEX, USERNAME_REGEX } from '../src/utils/authValidation.js';

async function seedAdmin() {
  const username = env.adminUsername.trim();
  const email = env.adminEmail.trim().toLowerCase();
  const password = env.adminPassword;

  if (!username || !email || !password) {
    console.error(
      'Missing ADMIN_USERNAME, ADMIN_EMAIL, or ADMIN_PASSWORD in .env environment variables.'
    );
    process.exit(1);
  }

  if (!USERNAME_REGEX.test(username)) {
    console.error('ADMIN_USERNAME must be 3–30 valid characters.');
    process.exit(1);
  }

  if (!EMAIL_REGEX.test(email)) {
    console.error('ADMIN_EMAIL must be a valid email address.');
    process.exit(1);
  }

  if (password.length < 6) {
    console.error('ADMIN_PASSWORD must be at least 6 characters.');
    process.exit(1);
  }

  try {
    await connectDB();

    const existing = await User.findOne({ email }).select('+password');
    if (existing) {
      existing.username = username;
      existing.role = 'admin';
      existing.password = password;
      await existing.save();
      console.log(`Admin account updated for ${email} (role: admin).`);
    } else {
      await User.create({
        username,
        email,
        password,
        role: 'admin',
      });
      console.log(`Admin account created for ${email} (role: admin).`);
    }
  } catch (err) {
    console.error('Admin seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

seedAdmin();
