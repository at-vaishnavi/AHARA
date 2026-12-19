const assert = require('assert');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Provide an in-memory test JWT secret only if server/.env does not define one yet
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'ahara_local_test_jwt_secret_key';
}

const app = require('../server');
const connectDB = require('../config/db');
const User = require('../models/User');

function request(server, method, reqPath, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const headers = {};

    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path: reqPath,
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            resolve({
              status: res.statusCode,
              body: raw ? JSON.parse(raw) : {},
            });
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  const uniqueSuffix = Date.now();
  const donorEmail = `test.donor.${uniqueSuffix}@ahara.test`;
  const orgEmail = `test.org.${uniqueSuffix}@ahara.test`;

  let server;

  try {
    await connectDB();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    // 1. Health check
    const health = await request(server, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.body.database, 'connected');
    console.log('PASS 1: GET /api/health returned 200 with database connected');

    // 2. Reject admin registration
    const adminAttempt = await request(server, 'POST', '/api/auth/register', {
      name: 'Blocked Admin',
      email: `admin.${uniqueSuffix}@ahara.test`,
      password: 'password123',
      role: 'admin',
    });
    assert.strictEqual(adminAttempt.status, 403);
    console.log('PASS 2: Public registration as admin rejected with 403');

    // 3. Reject missing fields
    const invalidAttempt = await request(server, 'POST', '/api/auth/register', {
      email: 'bad-email',
      password: '123',
    });
    assert.strictEqual(invalidAttempt.status, 400);
    console.log('PASS 3: Invalid registration input rejected with 400');

    // 4. Register donor -> active, hashed password, no password in JSON
    const donorRes = await request(server, 'POST', '/api/auth/register', {
      name: 'Test Donor',
      email: donorEmail,
      password: 'password123',
      phone: '+91 9876543210',
      role: 'donor',
    });
    assert.strictEqual(donorRes.status, 201);
    assert.strictEqual(donorRes.body.user.role, 'donor');
    assert.strictEqual(donorRes.body.user.status, 'active');
    assert.strictEqual(donorRes.body.user.password, undefined);
    assert.ok(donorRes.body.token);

    const dbDonor = await User.findOne({ email: donorEmail }).select('+password');
    assert.ok(dbDonor.password.startsWith('$2'));
    assert.notStrictEqual(dbDonor.password, 'password123');
    console.log('PASS 4: Donor registered with bcrypt-hashed password and JWT token');

    // 5. Register organisation -> pending_verification
    const orgRes = await request(server, 'POST', '/api/auth/register', {
      name: 'Hope Shelter',
      email: orgEmail,
      password: 'password123',
      phone: '+91 9876500000',
      role: 'organisation',
    });
    assert.strictEqual(orgRes.status, 201);
    assert.strictEqual(orgRes.body.user.role, 'organisation');
    assert.strictEqual(orgRes.body.user.status, 'pending_verification');
    console.log('PASS 5: Organisation registered with status pending_verification');

    // 6. Reject duplicate email
    const dupRes = await request(server, 'POST', '/api/auth/register', {
      name: 'Duplicate Donor',
      email: donorEmail,
      password: 'password123',
      role: 'donor',
    });
    assert.strictEqual(dupRes.status, 409);
    console.log('PASS 6: Duplicate email rejected with 409');

    // 7. Reject wrong login password
    const badLogin = await request(server, 'POST', '/api/auth/login', {
      email: donorEmail,
      password: 'wrongpassword',
    });
    assert.strictEqual(badLogin.status, 401);
    console.log('PASS 7: Invalid password rejected with 401');

    // 8. Valid login
    const goodLogin = await request(server, 'POST', '/api/auth/login', {
      email: donorEmail,
      password: 'password123',
    });
    assert.strictEqual(goodLogin.status, 200);
    assert.strictEqual(goodLogin.body.user.password, undefined);
    assert.ok(goodLogin.body.token);
    console.log('PASS 8: Valid login returned 200 and JWT token');

    // 9. Reject /api/auth/me without token
    const noAuthMe = await request(server, 'GET', '/api/auth/me');
    assert.strictEqual(noAuthMe.status, 401);
    console.log('PASS 9: GET /api/auth/me without token rejected with 401');

    // 10. Valid /api/auth/me
    const validMe = await request(
      server,
      'GET',
      '/api/auth/me',
      null,
      goodLogin.body.token
    );
    assert.strictEqual(validMe.status, 200);
    assert.strictEqual(validMe.body.user.email, donorEmail);
    assert.strictEqual(validMe.body.user.password, undefined);
    console.log('PASS 10: GET /api/auth/me returned authenticated user without password');

    // 11. Reject malformed or tampered JWT
    const badJwtMe = await request(
      server,
      'GET',
      '/api/auth/me',
      null,
      `${goodLogin.body.token}tampered`
    );
    assert.strictEqual(badJwtMe.status, 401);
    console.log('PASS 11: Malformed/tampered JWT rejected with 401');

    // 12 & 13. Suspended account rejected on login and /api/auth/me
    await User.updateOne({ email: donorEmail }, { $set: { status: 'suspended' } });
    const suspendedLogin = await request(server, 'POST', '/api/auth/login', {
      email: donorEmail,
      password: 'password123',
    });
    assert.strictEqual(suspendedLogin.status, 403);
    console.log('PASS 12: Suspended user login rejected with 403');

    const suspendedMe = await request(
      server,
      'GET',
      '/api/auth/me',
      null,
      goodLogin.body.token
    );
    assert.strictEqual(suspendedMe.status, 403);
    console.log('PASS 13: Suspended user token rejected on /api/auth/me with 403');

    console.log('ALL 13 AUTHENTICATION INTEGRATION TESTS PASSED.');
  } finally {
    await User.deleteMany({ email: { $in: [donorEmail, orgEmail] } }).catch(() => {});
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
