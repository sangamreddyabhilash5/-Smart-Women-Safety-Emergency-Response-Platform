import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app';
import { User } from '../src/models/User';
import { Journey } from '../src/models/Journey';
import { checkOverdueJourneys } from '../src/services/journeyMonitor';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

let userToken = '';
let secondUserToken = '';
let adminToken = '';
let inviteCode = '';
let groupId = '';
let contactId = '';
let incidentId = '';
let reportId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('safeher-test'));
  app = createApp();

  // Seed admin user directly (self-registration never grants admin role)
  const adminHash = await bcrypt.hash('AdminPass123', 10);
  await User.create({
    fullName: 'Test Admin',
    email: 'admin@safeher.test',
    phone: '+911111111111',
    passwordHash: adminHash,
    role: 'admin',
    isVerified: true,
    isActive: true,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('SafeHer Backend API Integration Suite', () => {
  it('registers a normal user with hashed password & optional emergency contact', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Ananya Rao',
      email: 'ananya@safeher.test',
      phone: '+919876543210',
      password: 'Password123',
      emergencyContact: {
        name: 'Lakshmi Rao',
        relationship: 'Mother',
        phone: '+919876500000',
        email: 'lakshmi@example.com',
      },
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.passwordHash).toBeUndefined();
    userToken = res.body.token;
  });

  it('rejects duplicate email registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate User',
      email: 'ananya@safeher.test',
      phone: '+919876543210',
      password: 'Password123',
    });
    expect(res.status).toBe(409);
  });

  it('logs in registered user and admin, rejects bad password', async () => {
    const bad = await request(app).post('/api/auth/login').send({
      email: 'ananya@safeher.test',
      password: 'WrongPassword1',
    });
    expect(bad.status).toBe(401);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@safeher.test',
      password: 'AdminPass123',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');
    adminToken = adminLogin.body.token;
  });

  it('enforces authentication and role-based access control', async () => {
    const noAuth = await request(app).get('/api/contacts');
    expect(noAuth.status).toBe(401);

    const normalToAdmin = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${userToken}`);
    expect(normalToAdmin.status).toBe(403);

    const adminOk = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminOk.status).toBe(200);
    expect(adminOk.body.stats.totalUsers).toBeGreaterThanOrEqual(2);
  });

  it('supports Trusted Contact CRUD & verification', async () => {
    const createRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        name: 'Kavya Nair',
        relationship: 'Sister',
        phone: '+919999988888',
        email: 'kavya@example.com',
        isPrimary: true,
      });
    expect(createRes.status).toBe(201);
    contactId = createRes.body.contact._id;

    const verifyRes = await request(app)
      .patch(`/api/contacts/${contactId}/verify`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.contact.isVerified).toBe(true);
  });

  it('creates Safety Group, joins with invite code, and enforces location privacy', async () => {
    const grpRes = await request(app)
      .post('/api/groups')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Family Circle', description: 'Trusted family members' });
    expect(grpRes.status).toBe(201);
    inviteCode = grpRes.body.group.inviteCode;
    groupId = grpRes.body.group._id;

    const reg2 = await request(app).post('/api/auth/register').send({
      fullName: 'Meera Iyer',
      email: 'meera@safeher.test',
      phone: '+919876511111',
      password: 'Password123',
    });
    secondUserToken = reg2.body.token;

    const joinRes = await request(app)
      .post('/api/groups/join')
      .set('Authorization', `Bearer ${secondUserToken}`)
      .send({ inviteCode });
    expect(joinRes.status).toBe(201);

    // First user updates GPS WITHOUT enabling location sharing
    await request(app)
      .post('/api/locations/update')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ latitude: 17.385, longitude: 78.4867 });

    const membersPrivate = await request(app)
      .get(`/api/groups/${groupId}/members`)
      .set('Authorization', `Bearer ${secondUserToken}`);
    const ownerEntry = membersPrivate.body.members.find((m: { role: string }) => m.role === 'owner');
    expect(ownerEntry.location).toBeNull();
  });

  it('triggers SOS truthfully (police not contacted) and prevents duplicate offline sync', async () => {
    const sosRes = await request(app)
      .post('/api/sos')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        clientEventId: 'evt-unique-001',
        triggerType: 'manual',
        message: 'Test SOS alert',
        location: { latitude: 17.385, longitude: 78.4867 },
      });
    expect(sosRes.status).toBe(201);
    expect(sosRes.body.incident.emergencyServicesContacted).toBe(false);
    incidentId = sosRes.body.incident._id;

    // Offline sync with the SAME clientEventId should be deduplicated
    const syncRes = await request(app)
      .post('/api/sos/sync')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        events: [
          {
            clientEventId: 'evt-unique-001',
            message: 'Duplicate retry',
            location: { latitude: 17.385, longitude: 78.4867 },
          },
          {
            clientEventId: 'evt-offline-002',
            message: 'New offline SOS event',
            location: { latitude: 17.4, longitude: 78.5 },
          },
        ],
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.syncedCount).toBe(1);
    expect(syncRes.body.duplicateCount).toBe(1);

    // Resolve incident
    const resolveRes = await request(app)
      .patch(`/api/sos/${incidentId}/status`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'resolved' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.incident.status).toBe('resolved');
  });

  it('starts journey and detects overdue check-in automatically', async () => {
    const jRes = await request(app)
      .post('/api/journeys')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Evening Walk',
        destination: { label: 'Home', latitude: 17.42, longitude: 78.45 },
        expectedArrivalAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        checkInIntervalMinutes: 10,
      });
    expect(jRes.status).toBe(201);

    // Force overdue timestamp in DB and run monitor
    await Journey.findByIdAndUpdate(jRes.body.journey._id, {
      nextCheckInDueAt: new Date(Date.now() - 60 * 1000),
    });
    const flagged = await checkOverdueJourneys();
    expect(flagged).toBeGreaterThanOrEqual(1);
  });

  it('handles community report submission, moderation, and anonymous public view', async () => {
    const repRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${userToken}`)
      .field('title', 'Unlit footpath near station')
      .field('description', 'Streetlights have been out for three days near the north exit.')
      .field('category', 'poor_lighting')
      .field('severity', 'high')
      .field('latitude', '17.39')
      .field('longitude', '78.49');
    expect(repRes.status).toBe(201);
    reportId = repRes.body.report._id;

    // Admin verifies & publishes report
    const modRes = await request(app)
      .patch(`/api/admin/reports/${reportId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified', moderatorNotes: 'Verified with local report' });
    expect(modRes.status).toBe(200);

    const pubRes = await request(app).get('/api/reports/public');
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.reports.length).toBe(1);
    // Ensure reporter email/userId is NOT leaked publicly
    expect(pubRes.body.reports[0].userId).toBeUndefined();
    expect(pubRes.body.reports[0].email).toBeUndefined();
  });

  it('creates revocable Emergency QR card exposing only selected fields', async () => {
    const saveRes = await request(app)
      .put('/api/qr/me')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        displayName: 'Ananya',
        bloodGroup: 'O+',
        selectedContactIds: [contactId],
        showPhone: false,
      });
    expect(saveRes.status).toBe(200);
    const oldToken = saveRes.body.qr.token;

    const scanRes = await request(app).get(`/api/qr/public/${oldToken}`);
    expect(scanRes.status).toBe(200);
    expect(scanRes.body.card.phone).toBeUndefined();
    expect(scanRes.body.card.contacts.length).toBe(1);

    // Rotate revokes old token immediately
    await request(app)
      .post('/api/qr/me/rotate')
      .set('Authorization', `Bearer ${userToken}`);
    const revokedRes = await request(app).get(`/api/qr/public/${oldToken}`);
    expect(revokedRes.status).toBe(404);
  });

  it('returns multilingual safety guidance from AI assistant fallback', async () => {
    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ message: 'How do I use SOS?', language: 'te' });
    expect(res.status).toBe(200);
    expect(res.body.language).toBe('te');
    expect(res.body.disclaimer).toContain('112');
  });
});
