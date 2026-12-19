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
  const donor1Email = `donor1.${ts}@ahara.test`;
  const donor2Email = `donor2.${ts}@ahara.test`;
  const orgEmail = `org.${ts}@ahara.test`;

  let server;
  const createdIds = [];

  try {
    await connectDB();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    const d1 = await request(server, 'POST', '/api/auth/register', {
      name: 'Donor One',
      email: donor1Email,
      password: 'password123',
      role: 'donor',
    });
    const d2 = await request(server, 'POST', '/api/auth/register', {
      name: 'Donor Two',
      email: donor2Email,
      password: 'password123',
      role: 'donor',
    });
    const org = await request(server, 'POST', '/api/auth/register', {
      name: 'Care Shelter',
      email: orgEmail,
      password: 'password123',
      role: 'organisation',
    });

    const donor1Token = d1.body.token;
    const donor2Token = d2.body.token;
    const orgToken = org.body.token;

    const now = Date.now();
    const validDonation = {
      foodName: 'Vegetable Biryani & Raita (Unserved)',
      description: 'Freshly prepared catering trays, untouched.',
      category: 'Cooked Meal',
      quantity: '25 portions',
      portions: 25,
      dietaryType: 'Vegetarian',
      preparedAt: new Date(now - 3600000).toISOString(),
      storageNeeds: 'Hot / Insulated Container',
      allergens: ['Dairy'],
      imageUrl: 'https://example.com/biryani.jpg',
      areaName: 'Indiranagar',
      fullAddress: '42 12th Main Road, Indiranagar, Bengaluru',
      pickupStart: new Date(now + 1800000).toISOString(),
      pickupDeadline: new Date(now + 14400000).toISOString(),
      isUntouchedConfirmed: true,
    };

    // 1. Non-donor cannot create a donation
    const orgCreate = await request(
      server,
      'POST',
      '/api/donations',
      validDonation,
      orgToken
    );
    assert.strictEqual(orgCreate.status, 403);
    console.log('PASS 1: Non-donor blocked from creating donation (403)');

    // 2. Reject leftover/unsafe food keywords
    const unsafeRes = await request(
      server,
      'POST',
      '/api/donations',
      { ...validDonation, foodName: 'Plate leftovers from event' },
      donor1Token
    );
    assert.strictEqual(unsafeRes.status, 400);
    console.log('PASS 2: Unsafe/leftover food rejected (400)');

    // 3. Reject missing untouched confirmation
    const unconfirmedRes = await request(
      server,
      'POST',
      '/api/donations',
      { ...validDonation, isUntouchedConfirmed: false },
      donor1Token
    );
    assert.strictEqual(unconfirmedRes.status, 400);
    console.log('PASS 3: Unconfirmed food rejected (400)');

    // 4. Create valid donation
    const createRes = await request(
      server,
      'POST',
      '/api/donations',
      validDonation,
      donor1Token
    );
    assert.strictEqual(createRes.status, 201);
    assert.strictEqual(createRes.body.donation.isFree, true);
    assert.strictEqual(createRes.body.donation.status, 'Available');
    const donationId = createRes.body.donation._id;
    createdIds.push(donationId);
    console.log('PASS 4: Valid free surplus donation created (201)');

    // 5. Public/org listing hides private fullAddress
    const listRes = await request(
      server,
      'GET',
      '/api/donations?category=Cooked%20Meal&search=Biryani',
      null,
      orgToken
    );
    assert.strictEqual(listRes.status, 200);
    const found = listRes.body.donations.find((d) => d._id === donationId);
    assert.ok(found);
    assert.strictEqual(found.fullAddress, undefined);
    console.log('PASS 5: Available listing omits private fullAddress');

    // 6. Donor 2 cannot edit Donor 1's donation
    const otherEdit = await request(
      server,
      'PATCH',
      `/api/donations/${donationId}`,
      { ...validDonation, portions: 30 },
      donor2Token
    );
    assert.strictEqual(otherEdit.status, 403);
    console.log('PASS 6: Non-owner blocked from editing donation (403)');

    // 7. Donor 1 updates own donation
    const ownerEdit = await request(
      server,
      'PATCH',
      `/api/donations/${donationId}`,
      { ...validDonation, portions: 30, quantity: '30 portions' },
      donor1Token
    );
    assert.strictEqual(ownerEdit.status, 200);
    assert.strictEqual(ownerEdit.body.donation.portions, 30);
    console.log('PASS 7: Owning donor updated donation (200)');

    // 8. Donor 1 views own donations
    const mineRes = await request(
      server,
      'GET',
      '/api/donations/mine',
      null,
      donor1Token
    );
    assert.strictEqual(mineRes.status, 200);
    assert.ok(mineRes.body.donations.some((d) => d._id === donationId));
    console.log('PASS 8: Donor retrieved own donations via /api/donations/mine');

    // 9. Donor 2 cannot cancel Donor 1's donation
    const otherCancel = await request(
      server,
      'PATCH',
      `/api/donations/${donationId}/cancel`,
      {},
      donor2Token
    );
    assert.strictEqual(otherCancel.status, 403);
    console.log('PASS 9: Non-owner blocked from cancelling donation (403)');

    // 10. Donation detail address privacy: owner sees fullAddress, other user does not
    const ownerDetail = await request(
      server,
      'GET',
      `/api/donations/${donationId}`,
      null,
      donor1Token
    );
    assert.strictEqual(ownerDetail.status, 200);
    assert.strictEqual(ownerDetail.body.donation.fullAddress, validDonation.fullAddress);

    const orgDetail = await request(
      server,
      'GET',
      `/api/donations/${donationId}`,
      null,
      orgToken
    );
    assert.strictEqual(orgDetail.status, 200);
    assert.strictEqual(orgDetail.body.donation.fullAddress, undefined);
    console.log('PASS 10: GET /api/donations/:id hides fullAddress from non-owners');

    // 11. Search with special regex characters does not crash
    const regexSearch = await request(
      server,
      'GET',
      `/api/donations?search=${encodeURIComponent('([.*+?^$\\')}`,
      null,
      orgToken
    );
    assert.strictEqual(regexSearch.status, 200);
    console.log('PASS 11: Regex special characters in search handled safely (200)');

    // 12. Dietary filter & pagination
    const createRes2 = await request(
      server,
      'POST',
      '/api/donations',
      {
        ...validDonation,
        foodName: 'Vegan Fruit Platter (Untouched)',
        category: 'Fresh Produce',
        dietaryType: 'Vegan',
      },
      donor2Token
    );
    assert.strictEqual(createRes2.status, 201);
    createdIds.push(createRes2.body.donation._id);

    const dietaryPage = await request(
      server,
      'GET',
      '/api/donations?dietaryType=Vegan&page=1&limit=1',
      null,
      orgToken
    );
    assert.strictEqual(dietaryPage.status, 200);
    assert.strictEqual(dietaryPage.body.pagination.limit, 1);
    assert.ok(dietaryPage.body.donations.every((d) => d.dietaryType === 'Vegan'));
    console.log('PASS 12: Dietary filter and pagination work cleanly');

    // 13. Reject future preparedAt and preparedAt > pickupDeadline
    const futurePrep = await request(
      server,
      'POST',
      '/api/donations',
      { ...validDonation, preparedAt: new Date(now + 3600000).toISOString() },
      donor1Token
    );
    assert.strictEqual(futurePrep.status, 400);

    const invalidOrderEdit = await request(
      server,
      'PATCH',
      `/api/donations/${donationId}`,
      { ...validDonation, pickupDeadline: new Date(now - 7200000).toISOString() },
      donor1Token
    );
    assert.strictEqual(invalidOrderEdit.status, 400);
    console.log('PASS 13: Future preparedAt and invalid date ordering rejected (400)');

    // 14. Expired donation handling: excluded from /api/donations, synced to Expired, blocked from edit/cancel
    const expiredDoc = await Donation.create({
      ...validDonation,
      foodName: 'Expired Test Tray (Untouched)',
      preparedAt: new Date(now - 18000000),
      pickupStart: new Date(now - 10800000),
      pickupDeadline: new Date(now - 3600000),
      donor: d1.body.user._id,
      status: 'Available',
    });
    const expiredId = expiredDoc._id.toString();
    createdIds.push(expiredId);

    const availAfterExp = await request(
      server,
      'GET',
      '/api/donations?search=Expired%20Test%20Tray',
      null,
      orgToken
    );
    assert.strictEqual(availAfterExp.status, 200);
    assert.ok(!availAfterExp.body.donations.some((d) => d._id === expiredId));

    const mineExpired = await request(
      server,
      'GET',
      '/api/donations/mine?status=Expired',
      null,
      donor1Token
    );
    assert.strictEqual(mineExpired.status, 200);
    assert.ok(mineExpired.body.donations.some((d) => d._id === expiredId && d.status === 'Expired'));

    const editExpired = await request(
      server,
      'PATCH',
      `/api/donations/${expiredId}`,
      validDonation,
      donor1Token
    );
    assert.strictEqual(editExpired.status, 400);

    const cancelExpired = await request(
      server,
      'PATCH',
      `/api/donations/${expiredId}/cancel`,
      {},
      donor1Token
    );
    assert.strictEqual(cancelExpired.status, 400);
    console.log('PASS 14: Expired donations excluded, synced to Expired, and blocked from edit/cancel');

    // 15. Donor 1 cancels donation & cancelling an already-cancelled donation fails (400)
    const cancelRes = await request(
      server,
      'PATCH',
      `/api/donations/${donationId}/cancel`,
      {},
      donor1Token
    );
    assert.strictEqual(cancelRes.status, 200);
    assert.strictEqual(cancelRes.body.donation.status, 'Cancelled');

    const doubleCancel = await request(
      server,
      'PATCH',
      `/api/donations/${donationId}/cancel`,
      {},
      donor1Token
    );
    assert.strictEqual(doubleCancel.status, 400);
    console.log('PASS 15: Donor cancelled donation (200) and duplicate cancel rejected (400)');

    console.log('ALL 15 DONATION INTEGRATION TESTS PASSED.');
  } finally {
    if (createdIds.length > 0) {
      await Donation.deleteMany({ _id: { $in: createdIds } }).catch(() => {});
    }
    await User.deleteMany({
      email: { $in: [donor1Email, donor2Email, orgEmail] },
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
