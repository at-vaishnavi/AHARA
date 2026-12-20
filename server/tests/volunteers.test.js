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
const { removeLocalDeliveryPhotos } = require('../middleware/uploadMiddleware');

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
  const donorEmail = `vol.donor.${ts}@ahara.test`;
  const orgEmail = `vol.org.${ts}@ahara.test`;
  const org2Email = `vol.org2.${ts}@ahara.test`;
  const vol1Email = `vol.v1.${ts}@ahara.test`;
  const vol2Email = `vol.v2.${ts}@ahara.test`;

  let server;
  const donationIds = [];

  try {
    await connectDB();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    const dRes = await request(server, 'POST', '/api/auth/register', {
      name: 'Vol Test Donor',
      email: donorEmail,
      phone: '+91 9876500001',
      password: 'password123',
      role: 'donor',
    });
    const oRes = await request(server, 'POST', '/api/auth/register', {
      name: 'Vol Test Org',
      email: orgEmail,
      phone: '+91 9876500002',
      address: '12 MG Road, Bengaluru',
      password: 'password123',
      role: 'organisation',
      organisationName: 'Hope Trust',
      organisationType: 'NGO',
      registrationNumber: 'NGO-900',
      capacityPortions: 100,
    });
    const o2Res = await request(server, 'POST', '/api/auth/register', {
      name: 'Vol Other Org',
      email: org2Email,
      password: 'password123',
      role: 'organisation',
      organisationName: 'Other Shelter',
      organisationType: 'NGO',
      registrationNumber: 'NGO-901',
      capacityPortions: 50,
    });

    // 1. Volunteer registration and login
    const v1Reg = await request(server, 'POST', '/api/auth/register', {
      name: 'Volunteer One',
      email: vol1Email,
      phone: '+91 9876500003',
      password: 'password123',
      role: 'volunteer',
      serviceArea: 'Indiranagar',
      transportMode: 'Two-Wheeler',
    });
    assert.strictEqual(v1Reg.status, 201);
    assert.strictEqual(v1Reg.body.user.role, 'volunteer');
    assert.strictEqual(v1Reg.body.user.status, 'active');

    const v1Login = await request(server, 'POST', '/api/auth/login', {
      email: vol1Email,
      password: 'password123',
    });
    assert.strictEqual(v1Login.status, 200);

    const v2Reg = await request(server, 'POST', '/api/auth/register', {
      name: 'Volunteer Two',
      email: vol2Email,
      phone: '+91 9876500004',
      password: 'password123',
      role: 'volunteer',
    });
    assert.strictEqual(v2Reg.status, 201);
    console.log('PASS 1: Volunteer registration and login verified');

    const donorToken = dRes.body.token;
    const orgToken = oRes.body.token;
    const org2Token = o2Res.body.token;
    const vol1Token = v1Login.body.token;
    const vol2Token = v2Reg.body.token;

    await User.updateMany(
      { email: { $in: [orgEmail, org2Email] } },
      { $set: { status: 'active' } }
    );

    // 2. Non-volunteers blocked from volunteer APIs
    const donorTasks = await request(server, 'GET', '/api/volunteers/tasks', null, donorToken);
    assert.strictEqual(donorTasks.status, 403);
    const orgTasks = await request(server, 'GET', '/api/volunteers/tasks', null, orgToken);
    assert.strictEqual(orgTasks.status, 403);
    console.log('PASS 2: Non-volunteers blocked from volunteer APIs (403)');

    // Create two donations
    const now = Date.now();
    const baseDonation = {
      foodName: 'Idli Sambar Breakfast Packs (Untouched)',
      description: 'Sealed foil containers.',
      category: 'Cooked Meal',
      quantity: '40 packs',
      portions: 40,
      dietaryType: 'Vegetarian',
      preparedAt: new Date(now - 3600000).toISOString(),
      storageNeeds: 'Hot / Insulated Container',
      allergens: ['Not sure / May contain traces'],
      areaName: 'Indiranagar',
      fullAddress: '55 12th Main, Indiranagar, Bengaluru',
      pickupStart: new Date(now + 1800000).toISOString(),
      pickupDeadline: new Date(now + 14400000).toISOString(),
      isUntouchedConfirmed: true,
    };

    const don1 = await request(server, 'POST', '/api/donations', baseDonation, donorToken);
    const donId1 = don1.body.donation._id;
    donationIds.push(donId1);

    // 3. Unclaimed donation cannot be accepted by volunteer
    const unclaimedAccept = await request(
      server,
      'POST',
      `/api/volunteers/tasks/${donId1}/accept`,
      {},
      vol1Token
    );
    assert.strictEqual(unclaimedAccept.status, 400);
    console.log('PASS 3: Unclaimed Available donation rejected for volunteer assignment (400)');

    // Org accepts donId1 -> becomes eligible for volunteer feed without fullAddress
    const orgAccept1 = await request(
      server,
      'POST',
      `/api/donations/${donId1}/accept`,
      {},
      orgToken
    );
    assert.strictEqual(orgAccept1.status, 200);
    assert.ok(orgAccept1.body.donation.delivery?.windowExpiresAt);

    const tasksFeed = await request(server, 'GET', '/api/volunteers/tasks', null, vol1Token);
    assert.strictEqual(tasksFeed.status, 200);
    const listedTask = tasksFeed.body.tasks.find((t) => t._id === donId1);
    assert.ok(listedTask);
    assert.strictEqual(listedTask.fullAddress, undefined);
    console.log('PASS 4: Accepted donation appears in volunteer feed without private fullAddress');

    // 5. Simultaneous assignment race condition
    const [race1, race2] = await Promise.all([
      request(server, 'POST', `/api/volunteers/tasks/${donId1}/accept`, {}, vol1Token),
      request(server, 'POST', `/api/volunteers/tasks/${donId1}/accept`, {}, vol2Token),
    ]);
    assert.deepStrictEqual([race1.status, race2.status].sort(), [200, 409]);
    const winnerToken = race1.status === 200 ? vol1Token : vol2Token;
    const loserToken = race1.status === 200 ? vol2Token : vol1Token;

    const loserFeed = await request(server, 'GET', '/api/volunteers/tasks', null, loserToken);
    assert.ok(!loserFeed.body.tasks.some((t) => t._id === donId1));
    console.log('PASS 5: Simultaneous volunteer assignment allowed 1 winner (200) & 409 conflict');

    // 6. Unauthorised volunteer cannot update another volunteer's task
    const unauthPickup = await request(
      server,
      'POST',
      `/api/volunteers/deliveries/${donId1}/pickup`,
      {},
      loserToken
    );
    assert.strictEqual(unauthPickup.status, 403);
    console.log('PASS 6: Unrelated volunteer blocked from updating assigned task (403)');

    // 7. Cancellation & safe reopening
    const cancelRes = await request(
      server,
      'POST',
      `/api/volunteers/deliveries/${donId1}/cancel`,
      { reason: 'Flat tire' },
      winnerToken
    );
    assert.strictEqual(cancelRes.status, 200);
    assert.strictEqual(cancelRes.body.reopened, true);

    const cancelledUpdate = await request(
      server,
      'POST',
      `/api/volunteers/deliveries/${donId1}/pickup`,
      {},
      winnerToken
    );
    assert.strictEqual(cancelledUpdate.status, 403);
    console.log('PASS 7: Volunteer cancellation reopened task & blocked cancelled volunteer (403)');

    // Reassign to vol1 for pickup -> delivery -> org receipt -> distribute -> review
    const reassign = await request(
      server,
      'POST',
      `/api/volunteers/tasks/${donId1}/accept`,
      {},
      vol1Token
    );
    assert.strictEqual(reassign.status, 200);
    assert.strictEqual(reassign.body.delivery.fullAddress, baseDonation.fullAddress);

    // 8. Delivery before pickup rejected; pickup & delivery order enforced
    const earlyDeliver = await request(
      server,
      'POST',
      `/api/volunteers/deliveries/${donId1}/deliver`,
      {},
      vol1Token
    );
    assert.strictEqual(earlyDeliver.status, 400);

    const earlyOrgReceipt = await request(
      server,
      'POST',
      `/api/donations/${donId1}/confirm-received`,
      {},
      orgToken
    );
    assert.strictEqual(earlyOrgReceipt.status, 400);

    const pickupOk = await request(
      server,
      'POST',
      `/api/volunteers/deliveries/${donId1}/pickup`,
      {},
      vol1Token
    );
    assert.strictEqual(pickupOk.status, 200);
    assert.strictEqual(pickupOk.body.delivery.delivery.status, 'PickedUp');

    const dupPickup = await request(
      server,
      'POST',
      `/api/volunteers/deliveries/${donId1}/pickup`,
      {},
      vol1Token
    );
    assert.strictEqual(dupPickup.status, 409);

    const deliverOk = await request(
      server,
      'POST',
      `/api/volunteers/deliveries/${donId1}/deliver`,
      {},
      vol1Token
    );
    assert.strictEqual(deliverOk.status, 200);
    assert.strictEqual(deliverOk.body.delivery.delivery.status, 'Delivered');
    assert.strictEqual(deliverOk.body.delivery.status, 'Accepted'); // Not auto-Collected!
    console.log('PASS 8: Pickup and delivery workflow enforced; Donation remains Accepted until org confirms receipt');

    // 9. Organisation receipt confirmation
    const otherOrgReceipt = await request(
      server,
      'POST',
      `/api/donations/${donId1}/confirm-received`,
      {},
      org2Token
    );
    assert.strictEqual(otherOrgReceipt.status, 403);

    const receiptOk = await request(
      server,
      'POST',
      `/api/donations/${donId1}/confirm-received`,
      {},
      orgToken
    );
    assert.strictEqual(receiptOk.status, 200);
    assert.strictEqual(receiptOk.body.donation.status, 'Collected');

    const dupReceipt = await request(
      server,
      'POST',
      `/api/donations/${donId1}/confirm-received`,
      {},
      orgToken
    );
    assert.strictEqual(dupReceipt.status, 409);
    console.log('PASS 9: Organisation receipt confirmed (Collected) & duplicate/unrelated blocked');

    // 10. Distribution -> Review -> Donor sees delivery progress & review
    const distRes = await request(
      server,
      'POST',
      `/api/donations/${donId1}/distribute`,
      {},
      orgToken
    );
    assert.strictEqual(distRes.status, 200);

    const revRes = await request(
      server,
      'POST',
      `/api/donations/${donId1}/review`,
      { rating: 5, feedback: 'Delivered safely on time by volunteer!' },
      orgToken
    );
    assert.strictEqual(revRes.status, 201);

    const donorMine = await request(server, 'GET', '/api/donations/mine', null, donorToken);
    const tracked = donorMine.body.donations.find((d) => d._id === donId1);
    assert.strictEqual(tracked.status, 'Reviewed');
    assert.strictEqual(tracked.delivery.volunteer.name, 'Volunteer One');
    assert.strictEqual(tracked.review.rating, 5);
    console.log('PASS 10: Distribution, review, and full donor tracking verified');

    // 11. Inactive volunteer blocked & Donor self-delivery removes task from feed
    const don2 = await request(
      server,
      'POST',
      '/api/donations',
      { ...baseDonation, foodName: 'Self Delivery Puliyogare (Untouched)' },
      donorToken
    );
    const donId2 = don2.body.donation._id;
    donationIds.push(donId2);
    await request(server, 'POST', `/api/donations/${donId2}/accept`, {}, orgToken);

    const selfDel = await request(
      server,
      'POST',
      `/api/donations/${donId2}/self-delivery`,
      {},
      donorToken
    );
    assert.strictEqual(selfDel.status, 200);
    assert.strictEqual(selfDel.body.donation.delivery.status, 'SelfDelivery');

    await User.updateOne({ email: vol2Email }, { $set: { status: 'suspended' } });
    const suspendedVol = await request(server, 'GET', '/api/volunteers/tasks', null, vol2Token);
    assert.strictEqual(suspendedVol.status, 403);
    console.log('PASS 11: Self-delivery option & inactive volunteer restriction (403) verified');

    // 12. Regression test: legacy Accepted donation without a delivery subdocument in MongoDB
    const legacyInsert = await Donation.collection.insertOne({
      foodName: 'Legacy Pulav Regression (Untouched)',
      description: 'Accepted before delivery subdocument existed.',
      category: 'Cooked Meal',
      quantity: '20 portions',
      portions: 20,
      dietaryType: 'Vegetarian',
      preparedAt: new Date(now - 3600000),
      storageNeeds: 'Hot / Insulated Container',
      allergens: ['Dairy'],
      areaName: 'Jayanagar',
      fullAddress: '101 4th Block, Jayanagar',
      pickupStart: new Date(now + 1800000),
      pickupDeadline: new Date(now + 14400000),
      isUntouchedConfirmed: true,
      isFree: true,
      donor: new mongoose.Types.ObjectId(dRes.body.user._id),
      claimedBy: new mongoose.Types.ObjectId(oRes.body.user._id),
      acceptedAt: new Date(now - 600000),
      status: 'Accepted',
    });
    const legacyId = legacyInsert.insertedId.toString();
    donationIds.push(legacyId);

    const legacyFeed = await request(server, 'GET', '/api/volunteers/tasks', null, vol1Token);
    assert.strictEqual(legacyFeed.status, 200);
    const legacyTask = legacyFeed.body.tasks.find((t) => t._id === legacyId);
    assert.ok(legacyTask, 'Legacy accepted donation without delivery field must appear in task feed');
    assert.strictEqual(legacyTask.fullAddress, undefined);

    const legacyAccept = await request(
      server,
      'POST',
      `/api/volunteers/tasks/${legacyId}/accept`,
      {},
      vol1Token
    );
    assert.strictEqual(legacyAccept.status, 200);
    assert.strictEqual(legacyAccept.body.delivery.delivery.status, 'Assigned');
    console.log('PASS 12: Legacy accepted donation without delivery subdocument appears and assigns cleanly');

    // 13. Volunteer profile location save, validation, retrieval, and privacy
    const badLocRes = await request(
      server,
      'PATCH',
      '/api/volunteers/profile',
      { location: { lat: 190, lng: 77.5 } },
      vol1Token
    );
    assert.strictEqual(badLocRes.status, 400);

    const saveLocRes = await request(
      server,
      'PATCH',
      '/api/volunteers/profile',
      {
        serviceArea: 'Koramangala',
        transportMode: 'Two-wheeler',
        location: { lat: 12.9352, lng: 77.6245 },
      },
      vol1Token
    );
    assert.strictEqual(saveLocRes.status, 200);
    assert.strictEqual(saveLocRes.body.volunteer.volunteerDetails.location.lat, 12.9352);

    const getLocRes = await request(
      server,
      'GET',
      '/api/volunteers/profile',
      null,
      vol1Token
    );
    assert.strictEqual(getLocRes.status, 200);
    assert.strictEqual(getLocRes.body.volunteer.volunteerDetails.location.lng, 77.6245);

    const donorViewLegacy = await request(
      server,
      'GET',
      `/api/donations/${legacyId}`,
      null,
      donorToken
    );
    assert.strictEqual(donorViewLegacy.status, 200);
    assert.strictEqual(
      donorViewLegacy.body.donation.delivery.volunteer.volunteerDetails?.location,
      undefined
    );
    console.log('PASS 13: Volunteer location save/validation/retrieval verified & private from donor');

    // 14. Delivery proof upload by assigned volunteer, validation, privacy, and org/donor viewing
    const uploadedProofs = [];
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      // Advance legacyId from Assigned -> PickedUp -> Delivered
      const pickupLegacy = await request(
        server,
        'POST',
        `/api/volunteers/deliveries/${legacyId}/pickup`,
        {},
        vol1Token
      );
      assert.strictEqual(pickupLegacy.status, 200);

      const deliverLegacy = await request(
        server,
        'POST',
        `/api/volunteers/deliveries/${legacyId}/deliver`,
        {},
        vol1Token
      );
      assert.strictEqual(deliverLegacy.status, 200);

      // Unassigned volunteer (vol2) cannot upload proof
      const unauthProofForm = new FormData();
      unauthProofForm.append(
        'deliveryProofs',
        new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], {
          type: 'image/png',
        }),
        'unauth.png'
      );
      const unauthProofRes = await fetch(
        `${baseUrl}/api/volunteers/deliveries/${legacyId}/proof`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${vol2Token}` },
          body: unauthProofForm,
        }
      );
      assert.strictEqual(unauthProofRes.status, 403);

      // Invalid file type rejected (400)
      const badTypeForm = new FormData();
      badTypeForm.append(
        'deliveryProofs',
        new Blob(['invalid'], { type: 'text/plain' }),
        'bad.txt'
      );
      const badTypeRes = await fetch(
        `${baseUrl}/api/volunteers/deliveries/${legacyId}/proof`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${vol1Token}` },
          body: badTypeForm,
        }
      );
      assert.strictEqual(badTypeRes.status, 400);

      // Oversized file (>5 MB) rejected (400)
      const bigProofForm = new FormData();
      bigProofForm.append(
        'deliveryProofs',
        new Blob([Buffer.alloc(5 * 1024 * 1024 + 64, 1)], { type: 'image/jpeg' }),
        'huge-proof.jpg'
      );
      const bigProofRes = await fetch(
        `${baseUrl}/api/volunteers/deliveries/${legacyId}/proof`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${vol1Token}` },
          body: bigProofForm,
        }
      );
      assert.strictEqual(bigProofRes.status, 400);

      // Valid 2 proof photos uploaded by assigned volunteer
      const validProofForm = new FormData();
      for (let i = 0; i < 2; i += 1) {
        validProofForm.append(
          'deliveryProofs',
          new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, i])], {
            type: 'image/png',
          }),
          `proof-${i + 1}.png`
        );
      }
      const validProofRes = await fetch(
        `${baseUrl}/api/volunteers/deliveries/${legacyId}/proof`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${vol1Token}` },
          body: validProofForm,
        }
      );
      const validProofJson = await validProofRes.json();
      assert.strictEqual(validProofRes.status, 200);
      assert.strictEqual(validProofJson.delivery.delivery.proofImages.length, 2);
      assert.strictEqual(validProofJson.delivery.status, 'Accepted');
      assert.strictEqual(validProofJson.delivery.delivery.status, 'Delivered');
      uploadedProofs.push(...validProofJson.delivery.delivery.proofImages);

      // Organisation and Donor can both view delivery proof, and volunteer location stays hidden
      const orgViewProof = await request(
        server,
        'GET',
        `/api/donations/${legacyId}`,
        null,
        orgToken
      );
      assert.strictEqual(orgViewProof.status, 200);
      assert.strictEqual(orgViewProof.body.donation.delivery.proofImages.length, 2);

      const donorViewProof = await request(
        server,
        'GET',
        `/api/donations/${legacyId}`,
        null,
        donorToken
      );
      assert.strictEqual(donorViewProof.status, 200);
      assert.strictEqual(donorViewProof.body.donation.delivery.proofImages.length, 2);
      assert.strictEqual(
        donorViewProof.body.donation.delivery.volunteer.volunteerDetails?.location,
        undefined
      );

      // Organisation must still explicitly confirm receipt (Accepted -> Collected)
      const confirmLegacy = await request(
        server,
        'POST',
        `/api/donations/${legacyId}/confirm-received`,
        {},
        orgToken
      );
      assert.strictEqual(confirmLegacy.status, 200);
      assert.strictEqual(confirmLegacy.body.donation.status, 'Collected');
      console.log('PASS 14: Delivery proof upload, access control, validation, and org/donor viewing verified');
    } finally {
      removeLocalDeliveryPhotos(uploadedProofs);
    }

    console.log('ALL 14 VOLUNTEER INTEGRATION TESTS PASSED.');
  } finally {
    if (donationIds.length > 0) {
      await Review.deleteMany({ donation: { $in: donationIds } }).catch(() => {});
      await Donation.deleteMany({ _id: { $in: donationIds } }).catch(() => {});
    }
    await User.deleteMany({
      email: { $in: [donorEmail, orgEmail, org2Email, vol1Email, vol2Email] },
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
