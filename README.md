# Payment Information Management System — Backend

Node.js + Express + MongoDB (Mongoose) REST API for managing multiple payment methods (`Bank`, `Paytm`, `UPI`, `PayPal`, `USDT`) with JWT authentication, role-based access control (`user` / `admin`), and Vercel serverless readiness.

## Project Structure

```
backend/
├── api/index.js                  # Vercel serverless entry point
├── scripts/seedAdmin.js          # Idempotent admin seeder from .env
├── src/
│   ├── app.js                    # Express app, security middleware, routes
│   ├── server.js                 # Local HTTP server entry point
│   ├── config/
│   │   ├── db.js                 # Cached MongoDB connection (Atlas/Vercel-ready)
│   │   └── env.js                # Environment configuration loader
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── authController.js
│   │   └── paymentController.js
│   ├── middleware/
│   │   ├── auth.js               # JWT verify & admin guard
│   │   ├── errorHandler.js       # Central error handler & 404
│   │   └── rateLimiter.js        # Rate limit on auth endpoints
│   ├── models/
│   │   ├── PaymentMethod.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   └── paymentRoutes.js
│   └── utils/
│       ├── authValidation.js
│       └── paymentValidation.js
├── tests/api.test.js             # Integration tests (node:test + supertest)
├── .env.example
├── vercel.json
└── package.json
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```

3. Configure environment variables in `.env`:

| Variable | Description | Example |
|---|---|---|
| `PORT` | Local server port | `5000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `MONGODB_URI` | MongoDB Atlas connection URI | `mongodb+srv://...` |
| `JWT_SECRET` | Secret key for signing JWT tokens (32+ chars) | `your-random-secret` |
| `JWT_EXPIRES_IN` | Token expiration | `7d` |
| `CORS_ORIGINS` | Comma-separated allowed web origins | `http://localhost:5173,https://your-site.netlify.app` |
| `ADMIN_USERNAME` | Admin username for seed script | `admin` |
| `ADMIN_EMAIL` | Admin email for seed script | `admin@example.com` |
| `ADMIN_PASSWORD` | Admin password for seed script | `ChangeMe123!` |

4. Seed the admin user:
   ```bash
   npm run seed
   ```

5. Start the server:
   ```bash
   npm run dev   # development with nodemon
   npm start     # production
   ```

6. Run integration tests (requires local MongoDB or `MONGODB_URI`):
   ```bash
   npm test
   ```

## API Endpoints

### Health
- `GET /api/health` — Returns service and database connection status.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user (`username`, `email`, `password`). Always creates role `user`.
- `POST /api/auth/login` — Log in (`email`, `password`), returns JWT + user info.
- `GET /api/auth/me` — Get current authenticated user profile (`Authorization: Bearer <token>`).

### User Payment Methods (`/api/payments`)
All endpoints require `Authorization: Bearer <token>`. Users can access only their own records.
- `GET /api/payments` — List all payment methods owned by the logged-in user.
- `POST /api/payments` — Add a new payment method. Validates and stores **only** the fields for the chosen `paymentType`.
- `PUT /api/payments/:id` — Update a payment method. Validates and stores **only** the fields for the selected `paymentType` (clears old fields if type changes).
- `DELETE /api/payments/:id` — Delete a payment method.

#### Payment Type Fields & Validation
- **Bank**: `accountHolderName`, `bankName`, `accountNumber` (6–20 digits), `ifscCode` (`^[A-Z]{4}0[A-Z0-9]{6}$`), `branchName`
- **Paytm**: `paytmNumber` (`^[6-9]\d{9}$`)
- **UPI**: `upiId` (`^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$`)
- **PayPal**: `paypalEmail` (valid email)
- **USDT**: `usdtAddress` (TRC20 `T...` 34 chars or ERC20/BEP20 `0x...` 42 chars)

### Admin (`/api/admin`)
Requires `Authorization: Bearer <token>` for an `admin` user.
- `GET /api/admin/payments` — View all users' payment methods with case-insensitive partial filtering (regex-escaped) and pagination:
  - Query params: `username`, `paymentType`, `bankName`, `ifscCode`, `paytmNumber`, `upiId`, `paypalEmail`, `usdtAddress`, `search`, `page` (default `1`), `limit` (default `10`, max `100`).

## Deployment (Vercel + MongoDB Atlas)

1. Create a MongoDB Atlas cluster, database user, and allow network access (`0.0.0.0/0` for Vercel serverless or VPC peering).
2. Push the `backend/` folder as a GitHub repository.
3. Import the repository in **Vercel**:
   - Framework Preset: **Other**
   - Root Directory: `./`
   - Environment Variables: set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGINS` (your Netlify frontend URL).
4. `vercel.json` routes all incoming requests to `api/index.js`, and `src/config/db.js` caches the Mongoose connection across invocations.
5. Run `npm run seed` once locally pointing to your Atlas `MONGODB_URI` (or with production `.env`) to create the admin account.
