import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LEAD_PRICE_ILS } from '@proptech/shared';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

const app = createApp();
const SELLER_PHONE = '+972501111111';
let propertyId: string;

async function resetDb() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE users, cities, streets, properties, property_images, buyer_preferences, matches, payments,
     property_views, government_deals, otp_codes, refresh_tokens RESTART IDENTITY CASCADE`,
  );
}

async function login(phone: string) {
  const otp = await request(app)
    .post('/api/auth/otp/request')
    .set('Content-Type', 'application/vnd.homematch+json')
    .send(JSON.stringify({ phone }))
    .expect(200);
  expect(otp.body.devCode).toMatch(/^\d{6}$/);
  const res = await request(app).post('/api/auth/otp/verify').send({ phone, code: otp.body.devCode }).expect(200);
  return { token: res.body.accessToken as string, cookies: res.headers['set-cookie'] as unknown as string[] };
}

beforeAll(async () => {
  await resetDb();
  const city = await prisma.city.create({ data: { slug: 'tel-aviv', nameHe: 'תל אביב', nameEn: 'Tel Aviv', lat: 32.08, lng: 34.78 } });
  await prisma.governmentDeal.createMany({
    data: Array.from({ length: 30 }, (_, i) => ({
      cityId: city.id,
      city: 'Tel Aviv',
      street: 'Dizengoff',
      rooms: 4,
      sqft: 100,
      dealPrice: 4_000_000 + (i % 5) * 50_000,
      dealDate: new Date(Date.now() - (i + 1) * 20 * 86400000),
      blockParcel: `6900-${i}`,
    })),
  });
  const seller = await prisma.user.create({ data: { phone: SELLER_PHONE, role: 'seller', fullName: 'Dana Seller', email: 'dana@example.com' } });
  const property = await prisma.property.create({
    data: {
      sellerId: seller.id,
      cityId: city.id,
      address: 'Dizengoff 180, Tel Aviv',
      streetName: 'Dizengoff',
      houseNumber: '180',
      geoLat: 32.0853,
      geoLng: 34.7748,
      rooms: 4,
      sqftBuilt: 95,
      askingPrice: 3_900_000,
      systemValPrice: 4_100_000,
      tagsJson: ['elevator'],
      status: 'active',
      publishedAt: new Date(),
    },
  });
  propertyId = property.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('buyer flow: preferences → feed → like → pay → contact', () => {
  let token = '';
  const auth = () => ({ Authorization: `Bearer ${token}` });
  let matchId = '';

  it('signs up with a phone code and becomes a buyer', async () => {
    const session = await login('050-2222222');
    token = session.token;
    expect(session.cookies.some((c) => c.startsWith('pt_rt='))).toBe(true);

    const me = await request(app).patch('/api/me').set(auth()).send({ fullName: 'Avi Buyer', role: 'buyer' }).expect(200);
    expect(me.body.user.role).toBe('buyer');
    token = me.body.accessToken;
  });

  it('requires preferences before showing the feed', async () => {
    const res = await request(app).get('/api/feed').set(auth()).expect(412);
    expect(res.body.error).toBe('preferences_required');
  });

  it('accepts the access token from X-Access-Token when Authorization is stripped', async () => {
    await request(app).get('/api/me').set('X-Access-Token', token).expect(200);
    const bad = await request(app).get('/api/me').set('X-Access-Token', 'not-a-token').expect(401);
    expect(bad.body.error).toBe('token_expired');
  });

  it('shows masked, scored cards matching the preferences', async () => {
    const city = await prisma.city.findFirstOrThrow();
    await request(app)
      .put('/api/preferences')
      .set(auth())
      .send({ dealType: 'sale', cityId: city.id, minPrice: 2_000_000, maxPrice: 5_000_000, minRooms: 3, requiredTags: ['elevator'] })
      .expect(200);

    const feed = await request(app).get('/api/feed').set(auth()).expect(200);
    expect(feed.body).toHaveLength(1);
    const card = feed.body[0];
    expect(card.id).toBe(propertyId);
    expect(card.matchScore).toBeGreaterThan(60);
    expect(card.goodDeal).toBe(true);
    expect(card).not.toHaveProperty('houseNumber');
    expect(card).not.toHaveProperty('sellerId');
    expect(JSON.stringify(card)).not.toContain(SELLER_PHONE);
  });

  it('records a view and turns a like into a match', async () => {
    await request(app).post(`/api/properties/${propertyId}/view`).set(auth()).expect(200);
    const res = await request(app).post('/api/swipes').set(auth()).send({ propertyId, action: 'like' }).expect(200);
    expect(res.body.matchId).toBeTruthy();
    matchId = res.body.matchId;

    const feed = await request(app).get('/api/feed').set(auth()).expect(200);
    expect(feed.body).toHaveLength(0);
  });

  it('keeps seller contact locked until payment', async () => {
    const match = await request(app).get(`/api/matches/${matchId}`).set(auth()).expect(200);
    expect(match.body.paidAccess).toBe(false);
    expect(match.body.seller).toBeNull();
    expect(match.body.fullAddress).toBeNull();
    expect(match.body.geo).toBeNull();
  });

  it('rejects unsigned payment webhooks', async () => {
    const checkout = await request(app).post(`/api/matches/${matchId}/checkout`).set(auth()).expect(200);
    const forged = JSON.stringify({ paymentId: checkout.body.paymentId, status: 'succeeded' });
    await request(app).post('/api/payments/webhook/mock').set('Content-Type', 'application/json').send(forged).expect(400);
    await request(app).post('/api/payments/webhook/mock').set('x-mock-signature', 'bad').set('Content-Type', 'application/json').send(forged).expect(400);

    const match = await request(app).get(`/api/matches/${matchId}`).set(auth()).expect(200);
    expect(match.body.paidAccess).toBe(false);
  });

  it('unlocks the lead after a ₪400 payment, idempotently', async () => {
    const checkout = await request(app).post(`/api/matches/${matchId}/checkout`).set(auth()).expect(200);
    expect(checkout.body).toMatchObject({ amount: LEAD_PRICE_ILS, currency: 'ILS' });
    expect(checkout.body.checkoutUrl).toBe(`/pay/${checkout.body.paymentId}`);

    const paid = await request(app).post(`/api/payments/${checkout.body.paymentId}/simulate`).set(auth()).send({ outcome: 'succeeded' }).expect(200);
    expect(paid.body.status).toBe('succeeded');
    const again = await request(app).post(`/api/payments/${checkout.body.paymentId}/simulate`).set(auth()).send({ outcome: 'failed' }).expect(200);
    expect(again.body.status).toBe('succeeded');

    const match = await request(app).get(`/api/matches/${matchId}`).set(auth()).expect(200);
    expect(match.body.paidAccess).toBe(true);
    expect(match.body.seller).toEqual({ fullName: 'Dana Seller', phone: SELLER_PHONE, email: 'dana@example.com' });
    expect(match.body.fullAddress).toBe('Dizengoff 180, Tel Aviv');

    await request(app).post(`/api/matches/${matchId}/checkout`).set(auth()).expect(409);
  });

  it('never downgrades a paid lead when swiped again', async () => {
    await request(app).post('/api/swipes').set(auth()).send({ propertyId, action: 'pass' }).expect(200);
    const match = await request(app).get(`/api/matches/${matchId}`).set(auth()).expect(200);
    expect(match.body.paidAccess).toBe(true);
  });

  it('blocks buyers from seller and admin endpoints', async () => {
    await request(app).get('/api/admin/kpis').set(auth()).expect(403);
    await request(app).get(`/api/properties/${propertyId}/stats`).set(auth()).expect(403);
  });
});

describe('seller view of the same lead', () => {
  it('shows stats and the paying buyer with full contact details', async () => {
    const { token } = await login(SELLER_PHONE);
    const auth = { Authorization: `Bearer ${token}` };

    const stats = await request(app).get(`/api/properties/${propertyId}/stats`).set(auth).expect(200);
    expect(stats.body).toMatchObject({ views: 1, likes: 1, paidLeads: 1 });

    const buyers = await request(app).get(`/api/properties/${propertyId}/interested`).set(auth).expect(200);
    expect(buyers.body).toHaveLength(1);
    expect(buyers.body[0]).toMatchObject({ paidAccess: true, phone: '+972502222222' });
  });

  it('refreshes the session with the rotating cookie', async () => {
    const { cookies } = await login(SELLER_PHONE);
    const first = await request(app).post('/api/auth/refresh').set('Cookie', cookies).expect(200);
    expect(first.body.accessToken).toBeTruthy();
    await request(app).post('/api/auth/refresh').set('Cookie', cookies).expect(401);
  });
});
