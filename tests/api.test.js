import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

// Configure test environment before loading app/env modules
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_automated_suite_32chars';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/payment_mgmt_test';
process.env.CORS_ORIGINS = 'http://localhost:5173';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: PaymentMethod } = await import('../src/models/PaymentMethod.js');

describe('Payment Information Management API', () => {
  let user1Token;
  let user2Token;
  let adminToken;
  let bankPaymentId;

  before(async () => {
    await connectDB(process.env.MONGODB_URI);
    await Promise.all([User.deleteMany({}), PaymentMethod.deleteMany({})]);

    // Seed an admin directly for admin endpoint tests
    await User.create({
      username: 'superadmin',
      email: 'admin@test.com',
      password: 'AdminPassword123',
      role: 'admin',
    });
  });

  after(async () => {
    await Promise.all([User.deleteMany({}), PaymentMethod.deleteMany({})]);
    await disconnectDB();
  });

  it('GET /api/health returns healthy connected state', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('POST /api/auth/register always creates a user role and rejects duplicate email', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      username: 'alice_dev',
      email: 'Alice@Example.com',
      password: 'password123',
      role: 'admin',
    });

    assert.equal(res1.status, 201);
    assert.equal(res1.body.success, true);
    assert.equal(res1.body.user.role, 'user');
    assert.equal(res1.body.user.email, 'alice@example.com');
    assert.ok(res1.body.token);
    user1Token = res1.body.token;

    const dup = await request(app).post('/api/auth/register').send({
      username: 'alice2',
      email: 'alice@example.com',
      password: 'password123',
    });
    assert.equal(dup.status, 409);

    const res2 = await request(app).post('/api/auth/register').send({
      username: 'bob_user',
      email: 'bob@example.com',
      password: 'password123',
    });
    assert.equal(res2.status, 201);
    user2Token = res2.body.token;
  });

  it('POST /api/auth/login authenticates user and admin, and GET /api/auth/me returns profile', async () => {
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'wrongpassword',
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@test.com',
      password: 'AdminPassword123',
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.user.role, 'admin');
    adminToken = adminLogin.body.token;

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${user1Token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.username, 'alice_dev');
  });

  it('POST /api/payments validates format and stores ONLY selected type fields', async () => {
    const invalidBank = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        paymentType: 'Bank',
        accountHolderName: 'Alice Doe',
        bankName: 'State Bank of India',
        accountNumber: '12345678901',
        ifscCode: 'INVALID',
        branchName: 'MG Road',
      });
    assert.equal(invalidBank.status, 400);
    assert.ok(invalidBank.body.errors.ifscCode);

    const validBank = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        paymentType: 'Bank',
        accountHolderName: 'Alice Doe',
        bankName: 'State Bank of India',
        accountNumber: '123456789012',
        ifscCode: 'sbin0001234',
        branchName: 'MG Road',
        upiId: 'shouldnot@bestored',
        paytmNumber: '9876543210',
      });
    assert.equal(validBank.status, 201);
    assert.equal(validBank.body.payment.ifscCode, 'SBIN0001234');
    assert.equal(validBank.body.payment.upiId, undefined);
    assert.equal(validBank.body.payment.paytmNumber, undefined);
    bankPaymentId = validBank.body.payment._id;

    const paytm = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ paymentType: 'Paytm', paytmNumber: '9876543210' });
    assert.equal(paytm.status, 201);

    const upi = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ paymentType: 'UPI', upiId: 'Alice.Pay@OKAxis' });
    assert.equal(upi.status, 201);
    assert.equal(upi.body.payment.upiId, 'alice.pay@okaxis');

    const paypal = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ paymentType: 'PayPal', paypalEmail: 'Bob@PayPal.com' });
    assert.equal(paypal.status, 201);
    assert.equal(paypal.body.payment.paypalEmail, 'bob@paypal.com');

    const usdt = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        paymentType: 'USDT',
        usdtAddress: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL',
      });
    assert.equal(usdt.status, 201);

    const usdtErc20 = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        paymentType: 'USDT',
        usdtAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      });
    assert.equal(usdtErc20.status, 201);

    const badPaytm = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ paymentType: 'Paytm', paytmNumber: '12345' });
    assert.equal(badPaytm.status, 400);
    assert.ok(badPaytm.body.errors.paytmNumber);

    const badUpi = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ paymentType: 'UPI', upiId: 'not-a-upi' });
    assert.equal(badUpi.status, 400);
    assert.ok(badUpi.body.errors.upiId);

    const badPaypal = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ paymentType: 'PayPal', paypalEmail: 'invalid-email' });
    assert.equal(badPaypal.status, 400);
    assert.ok(badPaypal.body.errors.paypalEmail);

    const badUsdt = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ paymentType: 'USDT', usdtAddress: 'invalid-wallet' });
    assert.equal(badUsdt.status, 400);
    assert.ok(badUsdt.body.errors.usdtAddress);

    const secondBank = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        paymentType: 'Bank',
        accountHolderName: 'Alice Doe',
        bankName: 'HDFC Bank',
        accountNumber: '998877665544',
        ifscCode: 'HDFC0000123',
        branchName: 'Indiranagar',
      });
    assert.equal(secondBank.status, 201);
  });

  it('PUT /api/payments/:id enforces ownership and unsets fields from previous type', async () => {
    const forbidden = await request(app)
      .put(`/api/payments/${bankPaymentId}`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ paymentType: 'UPI', upiId: 'bob@ybl' });
    assert.equal(forbidden.status, 403);

    const switched = await request(app)
      .put(`/api/payments/${bankPaymentId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        paymentType: 'UPI',
        upiId: 'alice.new@icici',
        bankName: 'Leftover Bank',
      });
    assert.equal(switched.status, 200);
    assert.equal(switched.body.payment.paymentType, 'UPI');
    assert.equal(switched.body.payment.upiId, 'alice.new@icici');
    assert.equal(switched.body.payment.bankName, undefined);
    assert.equal(switched.body.payment.ifscCode, undefined);

    const rawDoc = await PaymentMethod.findById(bankPaymentId).lean();
    assert.equal(rawDoc.bankName, undefined);
    assert.equal(rawDoc.accountNumber, undefined);
    assert.equal(rawDoc.ifscCode, undefined);
  });

  it('GET /api/payments returns only the logged-in user records and DELETE enforces ownership', async () => {
    const aliceList = await request(app)
      .get('/api/payments')
      .set('Authorization', `Bearer ${user1Token}`);
    assert.equal(aliceList.status, 200);
    assert.equal(aliceList.body.count, 4);

    const bobDeleteForbidden = await request(app)
      .delete(`/api/payments/${bankPaymentId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    assert.equal(bobDeleteForbidden.status, 403);

    const aliceDelete = await request(app)
      .delete(`/api/payments/${bankPaymentId}`)
      .set('Authorization', `Bearer ${user1Token}`);
    assert.equal(aliceDelete.status, 200);
  });

  it('GET /api/admin/payments requires admin, filters with escaped regex, and paginates', async () => {
    const nonAdmin = await request(app)
      .get('/api/admin/payments')
      .set('Authorization', `Bearer ${user1Token}`);
    assert.equal(nonAdmin.status, 403);

    const byUser = await request(app)
      .get('/api/admin/payments?username=ALICE')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(byUser.status, 200);
    assert.equal(byUser.body.pagination.total, 3);
    assert.ok(byUser.body.payments.every((p) => p.user.username === 'alice_dev'));

    const byIfsc = await request(app)
      .get('/api/admin/payments?ifscCode=hdfc')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(byIfsc.status, 200);
    assert.equal(byIfsc.body.pagination.total, 1);
    assert.equal(byIfsc.body.payments[0].bankName, 'HDFC Bank');

    const regexChars = await request(app)
      .get('/api/admin/payments?upiId=' + encodeURIComponent('alice.pay+([test])*'))
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(regexChars.status, 200);
    assert.equal(regexChars.body.pagination.total, 0);

    const page1 = await request(app)
      .get('/api/admin/payments?page=1&limit=2')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(page1.status, 200);
    assert.equal(page1.body.payments.length, 2);
    assert.equal(page1.body.pagination.total, 6);
    assert.equal(page1.body.pagination.totalPages, 3);
    assert.equal(page1.body.pagination.hasNextPage, true);
  });
});
