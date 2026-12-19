const assert = require('assert');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = require('../server');
const connectDB = require('../config/db');
const User = require('../models/User');
const Donation = require('../models/Donation');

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
  const ts = Date.now();
  const donorEmail = `m3.donor.${ts}@ahara.test`;
  const org1Email = `m3.org1.${ts}@ahara.test`;
  const org2Email = `m3.org2.${ts}@ahara.test`;

  let server;
  const donationIds = [];

  try {
    await connectDB();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    const dRes = await request(server, 'POST', '/api/auth/register', {
      name: 'M3 Donor',
      email: donorEmail,
      password: 'password123',
      role: 'donor',
    });
    const o1Res = await request(server, 'POST', '/api/auth/register', {
      name: 'M3 Org One',
      email: org1Email,
      password: 'password123',
      role: 'organisation',
      organisationName: 'Hope Kitchen',
      organisationType: 'NGO',
      registrationNumber: 'NGO-101',
      capacityPortions: 50,
    });
    const o2Res = await request(server, 'POST', '/api/auth/register', {
      name: 'M3 Org Two',
      email: org2Email,
      password: 'password123',
      role: 'organisation',
      organisationName: 'Care Home',
      organisationType: 'Old-Age Home',
      registrationNumber: 'OLD-202',
      capacityPortions: 40,
    });

    const donorToken = dRes.body.token;
    const org1Token = o1Res.body.token;
    const org2Token = o2Res.body.token;

    // 1. Unauthorised access to /api/organisations/profile
    const unauthProf = await request(server, 'GET', '/api/organisations/profile');
    assert.strictEqual(unauthProf.status, 401);
    console.log('PASS 1: Unauthorised access to /api/organisations/profile rejected (401)');

    // 2. Donor cannot access/update organisation profile
    const donorProf = await request(
      server,
      'PATCH',
      '/api/organisations/profile',
      { capacityPortions: 100 },
      donorToken
    );
    assert.strictEqual(donorProf.status, 403);
    console.log('PASS 2: Non-organisation blocked from updating org profile (403)');

    // 3. Organisation views & updates its own profile (even while pending_verification)
    const getProf = await request(
      server,
      'GET',
      '/api/organisations/profile',
      null,
      org1Token
    );
    assert.strictEqual(getProf.status, 200);
    assert.strictEqual(getProf.body.organisation.status, 'pending_verification');

    const updProf = await request(
      server,
      'PATCH',
      '/api/organisations/profile',
      {
        organisationName: 'Hope Community Kitchen',
        description: 'Serving warm vegetarian meals daily.',
        capacityPortions: 80,
        foodRequirements: 'Cooked vegetarian meals and fresh produce',
        location: { lat: 12.9716, lng: 77.5946 },
      },
      org1Token
    );
    assert.strictEqual(updProf.status, 200);
    assert.strictEqual(updProf.body.organisation.organisationDetails.capacityPortions, 80);
    assert.strictEqual(updProf.body.organisation.organisationDetails.location.lat, 12.9716);
    console.log('PASS 3: Organisation retrieved and updated its own profile with coordinates');

    // Create a donor donation for claim tests
    const now = Date.now();
    const baseDonation = {
      foodName: 'Dal Tadka & Jeera Rice (Untouched)',
      description: 'Freshly packed catering containers.',
      category: 'Cooked Meal',
      quantity: '30 portions',
      portions: 30,
      dietaryType: 'Vegetarian',
      preparedAt: new Date(now - 3600000).toISOString(),
      storageNeeds: 'Hot / Insulated Container',
      allergens: ['Dairy'],
      areaName: 'Indiranagar',
      location: { lat: 12.9784, lng: 77.6408 },
      fullAddress: '99 100 Feet Road, Indiranagar',
      pickupStart: new Date(now + 1800000).toISOString(),
      pickupDeadline: new Date(now + 14400000).toISOString(),
      isUntouchedConfirmed: true,
    };

    const dCreate1 = await request(
      server,
      'POST',
      '/api/donations',
      baseDonation,
      donorToken
    );
    assert.strictEqual(dCreate1.status, 201);
    const donId1 = dCreate1.body.donation._id;
    donationIds.push(donId1);

    // 4. Pending organisation cannot accept or reject donations
    const pendingAccept = await request(
      server,
      'POST',
      `/api/donations/${donId1}/accept`,
      {},
      org1Token
    );
    assert.strictEqual(pendingAccept.status, 403);
    console.log('PASS 4: Pending organisation blocked from accepting donation (403)');

    // Verify both organisations via DB (simulating admin approval)
    await User.updateMany(
      { email: { $in: [org1Email, org2Email] } },
      { $set: { status: 'active' } }
    );

    // 5. Verified org locations endpoint returns active org with coordinates without email/phone
    const locsRes = await request(
      server,
      'GET',
      '/api/organisations/locations',
      null,
      org2Token
    );
    assert.strictEqual(locsRes.status, 200);
    const org1Loc = locsRes.body.organisations.find(
      (o) => o._id === o1Res.body.user._id
    );
    assert.ok(org1Loc);
    assert.strictEqual(org1Loc.email, undefined);
    assert.strictEqual(org1Loc.organisationDetails.location.lat, 12.9716);
    console.log('PASS 5: Verified organisation locations returned safely');

    // 6. Rejection workflow: org1 rejects donId1 -> hidden from org1, still visible to org2
    const rejectRes = await request(
      server,
      'POST',
      `/api/donations/${donId1}/reject`,
      {},
      org1Token
    );
    assert.strictEqual(rejectRes.status, 200);

    const org1Feed = await request(server, 'GET', '/api/donations', null, org1Token);
    assert.ok(!org1Feed.body.donations.some((d) => d._id === donId1));

    const org2Feed = await request(server, 'GET', '/api/donations', null, org2Token);
    assert.ok(org2Feed.body.donations.some((d) => d._id === donId1));
    console.log('PASS 6: Rejected donation hidden from org1 feed but still available to org2');

    // 7. Concurrent race condition: org1 and org2 attempt to accept same donation simultaneously
    const dCreate2 = await request(
      server,
      'POST',
      '/api/donations',
      { ...baseDonation, foodName: 'Race Condition Pulao (Untouched)' },
      donorToken
    );
    const donId2 = dCreate2.body.donation._id;
    donationIds.push(donId2);

    const [race1, race2] = await Promise.all([
      request(server, 'POST', `/api/donations/${donId2}/accept`, {}, org1Token),
      request(server, 'POST', `/api/donations/${donId2}/accept`, {}, org2Token),
    ]);
    const statuses = [race1.status, race2.status].sort();
    assert.deepStrictEqual(statuses, [200, 409]);
    const winnerToken = race1.status === 200 ? org1Token : org2Token;
    const loserToken = race1.status === 200 ? org2Token : org1Token;
    console.log('PASS 7: Atomic acceptance allowed exactly one winner (200) and blocked duplicate claim (409)');

    // 8. Private address visibility: winner sees fullAddress, loser does not
    const winnerView = await request(
      server,
      'GET',
      `/api/donations/${donId2}`,
      null,
      winnerToken
    );
    assert.strictEqual(winnerView.status, 200);
    assert.strictEqual(winnerView.body.donation.fullAddress, baseDonation.fullAddress);

    const loserView = await request(
      server,
      'GET',
      `/api/donations/${donId2}`,
      null,
      loserToken
    );
    assert.strictEqual(loserView.status, 200);
    assert.strictEqual(loserView.body.donation.fullAddress, undefined);
    console.log('PASS 8: Private fullAddress revealed only to claiming organisation');

    // 9. Expired donation cannot be accepted
    const expDoc = await Donation.create({
      ...baseDonation,
      foodName: 'Expired Organisation Test (Untouched)',
      preparedAt: new Date(now - 18000000),
      pickupStart: new Date(now - 10800000),
      pickupDeadline: new Date(now - 3600000),
      donor: dRes.body.user._id,
      status: 'Available',
    });
    donationIds.push(expDoc._id.toString());

    const expAccept = await request(
      server,
      'POST',
      `/api/donations/${expDoc._id}/accept`,
      {},
      org2Token
    );
    assert.strictEqual(expAccept.status, 400);
    console.log('PASS 9: Expired donation rejected on acceptance (400)');

    // 10. Suspended organisation blocked
    await User.updateOne({ email: org2Email }, { $set: { status: 'suspended' } });
    const suspAccept = await request(
      server,
      'POST',
      `/api/donations/${donId1}/accept`,
      {},
      org2Token
    );
    assert.strictEqual(suspAccept.status, 403);
    console.log('PASS 10: Suspended organisation blocked (403)');

    console.log('ALL 10 ORGANISATION INTEGRATION TESTS PASSED.');
  } finally {
    if (donationIds.length > 0) {
      await Donation.deleteMany({ _id: { $in: donationIds } }).catch(() => {});
    }
    await User.deleteMany({
      email: { $in: [donorEmail, org1Email, org2Email] },
    }).catch(() => {});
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
