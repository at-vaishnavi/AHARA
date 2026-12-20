const assert = require('assert');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = require('../server');
const connectDB = require('../config/db');
const User = require('../models/User');
const Donation = require('../models/Donation');
const { removeLocalDonationPhoto } = require('../middleware/uploadMiddleware');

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
  const uploadedPaths = [];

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

    // 16. Direct multipart food photo upload stores local file and serves it via /uploads
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const validForm = new FormData();
    validForm.append('foodName', 'Fresh Jeera Rice');
    validForm.append('description', 'Untouched catering rice');
    validForm.append('category', 'Cooked Meal');
    validForm.append('dietaryType', 'Vegetarian');
    validForm.append('quantity', '2 trays');
    validForm.append('portions', '15');
    validForm.append('preparedAt', new Date(now - 20 * 60 * 1000).toISOString());
    validForm.append('storageNeeds', 'Hot Case');
    validForm.append('allergens', JSON.stringify(['Not sure / May contain traces']));
    validForm.append('areaName', 'Koramangala');
    validForm.append('fullAddress', '88 4th Block, Koramangala');
    validForm.append('pickupStart', new Date(now + 10 * 60 * 1000).toISOString());
    validForm.append('pickupDeadline', new Date(now + 4 * 60 * 60 * 1000).toISOString());
    validForm.append('isUntouchedConfirmed', 'true');
    validForm.append(
      'foodPhoto',
      new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], {
        type: 'image/png',
      }),
      'meal.png'
    );

    const uploadRes = await fetch(`${baseUrl}/api/donations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${donor1Token}` },
      body: validForm,
    });
    const uploadJson = await uploadRes.json();
    assert.strictEqual(uploadRes.status, 201);
    assert.ok(
      uploadJson.donation.imageUrl.startsWith('/uploads/donations/'),
      'Expected uploaded imageUrl to start with /uploads/donations/'
    );
    createdIds.push(uploadJson.donation._id);
    uploadedPaths.push(uploadJson.donation.imageUrl);

    const staticFileRes = await fetch(`${baseUrl}${uploadJson.donation.imageUrl}`);
    assert.strictEqual(staticFileRes.status, 200);
    console.log('PASS 16: Multipart food photo upload stored and served via /uploads (201/200)');

    // 17. Invalid file type and oversized (> 5 MB) photo uploads rejected (400)
    const badTypeForm = new FormData();
    badTypeForm.append('foodName', 'Bad Photo Test');
    badTypeForm.append(
      'foodPhoto',
      new Blob(['not an image'], { type: 'text/plain' }),
      'notes.txt'
    );
    const badTypeRes = await fetch(`${baseUrl}/api/donations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${donor1Token}` },
      body: badTypeForm,
    });
    assert.strictEqual(badTypeRes.status, 400);

    const bigForm = new FormData();
    bigForm.append('foodName', 'Oversized Photo Test');
    bigForm.append(
      'foodPhoto',
      new Blob([Buffer.alloc(5 * 1024 * 1024 + 64, 1)], { type: 'image/jpeg' }),
      'huge.jpg'
    );
    const bigRes = await fetch(`${baseUrl}/api/donations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${donor1Token}` },
      body: bigForm,
    });
    assert.strictEqual(bigRes.status, 400);
    console.log('PASS 17: Invalid file type and >5MB food photo uploads rejected (400)');

    // Helper to build valid multipart donation FormData with N PNG files
    const buildMultiPhotoForm = (name, count, fieldName = 'foodPhotos') => {
      const f = new FormData();
      f.append('foodName', name);
      f.append('description', 'Freshly packed untouched catering food');
      f.append('category', 'Cooked Meal');
      f.append('dietaryType', 'Vegetarian');
      f.append('quantity', '3 trays');
      f.append('portions', '20');
      f.append('preparedAt', new Date(now - 20 * 60 * 1000).toISOString());
      f.append('storageNeeds', 'Hot Case');
      f.append('allergens', JSON.stringify(['Not sure / May contain traces']));
      f.append('areaName', 'Indiranagar');
      f.append('fullAddress', '100 Feet Road, Indiranagar');
      f.append('pickupStart', new Date(now + 10 * 60 * 1000).toISOString());
      f.append('pickupDeadline', new Date(now + 4 * 60 * 60 * 1000).toISOString());
      f.append('isUntouchedConfirmed', 'true');
      for (let i = 0; i < count; i += 1) {
        f.append(
          fieldName,
          new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, i])], {
            type: 'image/png',
          }),
          `dish-${i + 1}.png`
        );
      }
      return f;
    };

    // 18. Uploading 2, 3, 4, and 5 images succeeds and serves all files
    let fivePhotoDonation = null;
    for (const count of [2, 3, 4, 5]) {
      // eslint-disable-next-line no-await-in-loop
      const multiRes = await fetch(`${baseUrl}/api/donations`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${donor1Token}` },
        body: buildMultiPhotoForm(`Multi Dish ${count}`, count),
      });
      // eslint-disable-next-line no-await-in-loop
      const multiJson = await multiRes.json();
      assert.strictEqual(multiRes.status, 201);
      assert.strictEqual(multiJson.donation.imageUrls.length, count);
      assert.strictEqual(multiJson.donation.imageUrl, multiJson.donation.imageUrls[0]);
      createdIds.push(multiJson.donation._id);
      uploadedPaths.push(...multiJson.donation.imageUrls);
      if (count === 5) {
        fivePhotoDonation = multiJson.donation;
      }
    }
    console.log('PASS 18: Uploading 2, 3, 4, and 5 images succeeded (201)');

    // 19. Uploading 6 images rejected with 400
    const sixRes = await fetch(`${baseUrl}/api/donations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${donor1Token}` },
      body: buildMultiPhotoForm('Too Many Photos', 6),
    });
    assert.strictEqual(sixRes.status, 400);
    console.log('PASS 19: Uploading 6 images rejected with 400');

    // 20. Editing donation: preserves existing images without new files, removes 1 & adds replacement
    const keepUnchangedForm = buildMultiPhotoForm('Multi Dish 5 Edited', 0);
    const keepRes = await fetch(`${baseUrl}/api/donations/${fivePhotoDonation._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${donor1Token}` },
      body: keepUnchangedForm,
    });
    const keepJson = await keepRes.json();
    assert.strictEqual(keepRes.status, 200);
    assert.strictEqual(keepJson.donation.imageUrls.length, 5);

    const removedUrl = fivePhotoDonation.imageUrls[0];
    const keptSubset = fivePhotoDonation.imageUrls.slice(1);
    const replaceForm = buildMultiPhotoForm('Multi Dish 5 Replaced', 1);
    replaceForm.append('keptImageUrls', JSON.stringify(keptSubset));

    const replaceRes = await fetch(`${baseUrl}/api/donations/${fivePhotoDonation._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${donor1Token}` },
      body: replaceForm,
    });
    const replaceJson = await replaceRes.json();
    assert.strictEqual(replaceRes.status, 200);
    assert.strictEqual(replaceJson.donation.imageUrls.length, 5);
    assert.ok(!replaceJson.donation.imageUrls.includes(removedUrl));
    uploadedPaths.push(...replaceJson.donation.imageUrls);

    const removedFileCheck = await fetch(`${baseUrl}${removedUrl}`);
    assert.strictEqual(removedFileCheck.status, 404);
    console.log('PASS 20: Editing preserved existing images, removed 1, added replacement, and cleaned up unused file');

    // 21. Legacy donation with only imageUrl (no imageUrls) still retrieves cleanly
    const legacyDoc = await Donation.create({
      foodName: 'Legacy Sambar Rice',
      description: 'Legacy single imageUrl record',
      category: 'Cooked Meal',
      quantity: '1 vessel',
      portions: 10,
      dietaryType: 'Vegetarian',
      preparedAt: new Date(now - 25 * 60 * 1000),
      storageNeeds: 'Hot Case',
      allergens: ['Not sure / May contain traces'],
      imageUrl: 'https://example.com/legacy-sambar.jpg',
      areaName: 'Jayanagar',
      fullAddress: '12 4th Block, Jayanagar',
      pickupStart: new Date(now + 10 * 60 * 1000),
      pickupDeadline: new Date(now + 4 * 60 * 60 * 1000),
      isUntouchedConfirmed: true,
      donor: d1.body.user._id || d1.body.user.id,
      status: 'Available',
    });
    createdIds.push(legacyDoc._id);
    const legacyGet = await request(
      server,
      'GET',
      `/api/donations/${legacyDoc._id}`,
      null,
      donor1Token
    );
    assert.strictEqual(legacyGet.status, 200);
    assert.strictEqual(legacyGet.body.donation.imageUrl, 'https://example.com/legacy-sambar.jpg');
    console.log('PASS 21: Legacy donation with single imageUrl retrieved cleanly (200)');

    console.log('ALL 21 DONATION INTEGRATION TESTS PASSED.');
  } finally {
    uploadedPaths.forEach((p) => removeLocalDonationPhoto(p));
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
