const assert = require('assert');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = require('../server');
const connectDB = require('../config/db');
const User = require('../models/User');
const Donation = require('../models/Donation');
const Review = require('../models/Review');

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

    // 8. Exclusive acceptance & private address visibility: winner sees fullAddress, loser blocked (403) & hidden from feed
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
    assert.strictEqual(loserView.status, 403);

    const loserFeed = await request(server, 'GET', '/api/donations', null, loserToken);
    assert.ok(!loserFeed.body.donations.some((d) => d._id === donId2));
    console.log('PASS 8: Exclusive acceptance blocks other orgs (403) and removes from available feed');

    // 9. Collection workflow checks
    const collectBeforeAccept = await request(
      server,
      'POST',
      `/api/donations/${donId1}/collect`,
      {},
      org2Token
    );
    assert.strictEqual(collectBeforeAccept.status, 403); // not claimed by org2

    const unrelatedCollect = await request(
      server,
      'POST',
      `/api/donations/${donId2}/collect`,
      {},
      loserToken
    );
    assert.strictEqual(unrelatedCollect.status, 403);

    const distributeBeforeCollect = await request(
      server,
      'POST',
      `/api/donations/${donId2}/distribute`,
      {},
      winnerToken
    );
    assert.strictEqual(distributeBeforeCollect.status, 400);

    const collectOk = await request(
      server,
      'POST',
      `/api/donations/${donId2}/collect`,
      {},
      winnerToken
    );
    assert.strictEqual(collectOk.status, 200);
    assert.strictEqual(collectOk.body.donation.status, 'Collected');
    assert.ok(collectOk.body.donation.collectedAt);

    const dupCollect = await request(
      server,
      'POST',
      `/api/donations/${donId2}/collect`,
      {},
      winnerToken
    );
    assert.strictEqual(dupCollect.status, 409);
    console.log('PASS 9: Collection enforces ownership, order, and blocks duplicates (409)');

    // 10. Distribution workflow checks
    const reviewBeforeDist = await request(
      server,
      'POST',
      `/api/donations/${donId2}/review`,
      { rating: 5, feedback: 'Too early' },
      winnerToken
    );
    assert.strictEqual(reviewBeforeDist.status, 400);

    const unrelatedDist = await request(
      server,
      'POST',
      `/api/donations/${donId2}/distribute`,
      {},
      loserToken
    );
    assert.strictEqual(unrelatedDist.status, 403);

    const distOk = await request(
      server,
      'POST',
      `/api/donations/${donId2}/distribute`,
      {},
      winnerToken
    );
    assert.strictEqual(distOk.status, 200);
    assert.strictEqual(distOk.body.donation.status, 'Distributed');
    assert.ok(distOk.body.donation.distributedAt);

    const dupDist = await request(
      server,
      'POST',
      `/api/donations/${donId2}/distribute`,
      {},
      winnerToken
    );
    assert.strictEqual(dupDist.status, 409);
    console.log('PASS 10: Distribution enforces collection prerequisite, ownership, and blocks duplicates');

    // 11. Review workflow checks
    const unrelatedReview = await request(
      server,
      'POST',
      `/api/donations/${donId2}/review`,
      { rating: 5, feedback: 'Unrelated org' },
      loserToken
    );
    assert.strictEqual(unrelatedReview.status, 403);

    const badRating = await request(
      server,
      'POST',
      `/api/donations/${donId2}/review`,
      { rating: 6, feedback: 'Out of range' },
      winnerToken
    );
    assert.strictEqual(badRating.status, 400);

    const emptyFeedback = await request(
      server,
      'POST',
      `/api/donations/${donId2}/review`,
      { rating: 5, feedback: '  ' },
      winnerToken
    );
    assert.strictEqual(emptyFeedback.status, 400);

    const reviewOk = await request(
      server,
      'POST',
      `/api/donations/${donId2}/review`,
      { rating: 5, feedback: 'Fresh, hot, and well packed for our shelter residents.' },
      winnerToken
    );
    assert.strictEqual(reviewOk.status, 201);
    assert.strictEqual(reviewOk.body.donation.status, 'Reviewed');
    assert.strictEqual(reviewOk.body.review.rating, 5);

    const dupReview = await request(
      server,
      'POST',
      `/api/donations/${donId2}/review`,
      { rating: 4, feedback: 'Duplicate attempt' },
      winnerToken
    );
    assert.strictEqual(dupReview.status, 409);

    const donorReviewView = await request(
      server,
      'GET',
      `/api/donations/${donId2}/review`,
      null,
      donorToken
    );
    assert.strictEqual(donorReviewView.status, 200);
    assert.strictEqual(donorReviewView.body.review.rating, 5);

    const unrelatedReviewView = await request(
      server,
      'GET',
      `/api/donations/${donId2}/review`,
      null,
      loserToken
    );
    assert.strictEqual(unrelatedReviewView.status, 403);

    const donorMine = await request(server, 'GET', '/api/donations/mine', null, donorToken);
    const reviewedDon = donorMine.body.donations.find((d) => d._id === donId2);
    assert.ok(reviewedDon && reviewedDon.status === 'Reviewed' && reviewedDon.review.rating === 5);
    console.log('PASS 11: Review validation, uniqueness (409), donor access (200), and privacy (403) verified');

    // 12. Expired donation cannot be accepted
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
    console.log('PASS 12: Expired donation rejected on acceptance (400)');

    // 13. Suspended organisation blocked
    await User.updateOne({ email: org2Email }, { $set: { status: 'suspended' } });
    const suspAccept = await request(
      server,
      'POST',
      `/api/donations/${donId1}/accept`,
      {},
      org2Token
    );
    assert.strictEqual(suspAccept.status, 403);
    console.log('PASS 13: Suspended organisation blocked (403)');

    console.log('ALL 13 ORGANISATION & LIFECYCLE INTEGRATION TESTS PASSED.');
  } finally {
    if (donationIds.length > 0) {
      await Review.deleteMany({ donation: { $in: donationIds } }).catch(() => {});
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
