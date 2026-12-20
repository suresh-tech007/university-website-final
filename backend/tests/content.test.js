import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setup, loginAdmin, loginStaff } from './helpers.js';

let ctx;
let app;
let admin;

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082', 'hex');

before(async () => {
  ctx = await setup();
  app = ctx.app;
  admin = await loginAdmin(app);
});
after(async () => { await ctx.teardown(); });

describe('Public site content', () => {
  test('home payload contains notices, courses, gallery, stats and university info', async () => {
    const res = await request(app).get('/api/public/home');
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.ok(d.university.name.includes('WBBVET'));
    assert.ok(d.notices.length >= 1);
    assert.ok(d.courses.length >= 4);
    assert.ok(d.stats.students >= 8);
    assert.ok(Array.isArray(d.gallery));
    assert.ok(d.about?.title);
  });

  test('site payload bundles pages, people, faqs, gallery, events and links', async () => {
    const res = await request(app).get('/api/public/site');
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.ok(Array.isArray(d.pages) && d.pages.length >= 5);
    assert.ok(Array.isArray(d.people));
    assert.ok(Array.isArray(d.faqs));
    assert.ok(Array.isArray(d.events));
    assert.ok(Array.isArray(d.links));
  });

  test('public pages can be fetched by key and unknown key returns 404', async () => {
    const about = await request(app).get('/api/public/pages/about');
    assert.equal(about.status, 200);
    assert.equal(about.body.data.page.key, 'about');
    const missing = await request(app).get('/api/public/pages/does-not-exist');
    assert.equal(missing.status, 404);
  });
});

describe('Content management', () => {
  test('pages can be listed, fetched and updated', async () => {
    const list = await admin.get('/api/content/pages');
    assert.equal(list.status, 200);
    assert.ok(list.body.data.pages.length >= 5);

    const about = list.body.data.pages.find((p) => p.key === 'about');
    assert.ok(about);
    const body = {
      title: 'About WBBVET University',
      subtitle: 'Updated subtitle for testing',
      body: about.body || '',
      sections: about.sections || [],
    };
    const saved = await admin.put('/api/content/pages/about').send(body);
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.equal(saved.body.data.page.subtitle, 'Updated subtitle for testing');

    const pub = await request(app).get('/api/public/pages/about');
    assert.equal(pub.body.data.page.subtitle, 'Updated subtitle for testing');

    const invalid = await admin.put('/api/content/pages/about').send({ title: '' });
    assert.equal(invalid.status, 422);
  });

  test('people CRUD and public filter by type', async () => {
    const created = await admin.post('/api/content/people').send({
      type: 'academic_council', name: 'Dr. Test Faculty', designation: 'Assistant Professor', qualification: 'Ph.D.',
      bio: 'Test bio', order: 5,
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.person._id;

    const updated = await admin.put(`/api/content/people/${id}`).send({
      type: 'academic_council', name: 'Dr. Test Faculty', designation: 'Associate Professor', qualification: 'Ph.D.', order: 6,
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.person.designation, 'Associate Professor');

    const pub = await request(app).get('/api/public/people').query({ type: 'academic_council' });
    assert.equal(pub.status, 200);
    assert.ok(pub.body.data.people.some((p) => p.name === 'Dr. Test Faculty'));
    assert.ok(pub.body.data.people.every((p) => p.type === 'academic_council'));

    const del = await admin.delete(`/api/content/people/${id}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
  });

  test('FAQs CRUD', async () => {
    const created = await admin.post('/api/content/faqs').send({ question: 'Is this a test FAQ?', answer: 'Yes it is.', category: 'General', order: 99 });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.faq._id;

    const updated = await admin.put(`/api/content/faqs/${id}`).send({ question: 'Is this an updated FAQ?', answer: 'Yes.', category: 'General' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.faq.question, 'Is this an updated FAQ?');

    const pub = await request(app).get('/api/public/faqs');
    assert.ok(pub.body.data.faqs.some((f) => f.question === 'Is this an updated FAQ?'));

    const invalid = await admin.post('/api/content/faqs').send({ question: '', answer: '' });
    assert.equal(invalid.status, 422);

    assert.equal((await admin.delete(`/api/content/faqs/${id}`)).status, 200);
  });

  test('gallery requires an image and supports CRUD', async () => {
    const noImage = await admin.post('/api/content/gallery').field('title', 'No Image');
    assert.equal(noImage.status, 400);

    const badType = await admin.post('/api/content/gallery').attach('image', Buffer.from('hello'), 'note.txt').field('title', 'Bad');
    assert.equal(badType.status, 400);

    const created = await admin.post('/api/content/gallery')
      .attach('image', PNG, 'campus.png')
      .field('title', 'Test Campus Photo')
      .field('category', 'Campus')
      .field('caption', 'A test caption');
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const item = created.body.data.item;
    assert.equal(item.title, 'Test Campus Photo');
    assert.ok(item.imageUrl);
    assert.ok(item.publicId);

    const updated = await admin.put(`/api/content/gallery/${item._id}`).field('title', 'Renamed Photo');
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.item.title, 'Renamed Photo');

    const pub = await request(app).get('/api/public/gallery');
    assert.ok(pub.body.data.items.some((g) => g.title === 'Renamed Photo'));

    assert.equal((await admin.delete(`/api/content/gallery/${item._id}`)).status, 200);
  });

  test('calendar events CRUD', async () => {
    const created = await admin.post('/api/content/calendar').send({
      title: 'Test Event', startDate: '2026-11-01', endDate: '2026-11-03', category: 'Academic', description: 'Test event description',
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.event._id;

    const updated = await admin.put(`/api/content/calendar/${id}`).send({
      title: 'Test Event Updated', startDate: '2026-11-02', endDate: '2026-11-04', category: 'Examination',
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.event.title, 'Test Event Updated');

    const pub = await request(app).get('/api/public/calendar');
    assert.ok(pub.body.data.events.some((e) => e.title === 'Test Event Updated'));

    const invalid = await admin.post('/api/content/calendar').send({ title: 'No Date' });
    assert.equal(invalid.status, 422);

    assert.equal((await admin.delete(`/api/content/calendar/${id}`)).status, 200);
  });

  test('important links CRUD and URL validation', async () => {
    const invalid = await admin.post('/api/content/links').send({ label: 'Bad', url: 'not-a-url' });
    assert.equal(invalid.status, 422);

    const created = await admin.post('/api/content/links').send({ label: 'Test Link', url: 'https://example.com/resource', order: 50 });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.link._id;

    const updated = await admin.put(`/api/content/links/${id}`).send({ label: 'Test Link Updated', url: 'https://example.com/updated', order: 51 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.link.label, 'Test Link Updated');

    const pub = await request(app).get('/api/public/links');
    assert.ok(pub.body.data.links.some((l) => l.label === 'Test Link Updated'));

    assert.equal((await admin.delete(`/api/content/links/${id}`)).status, 200);
  });

  test('content manager can manage content but centre manager cannot', async () => {
    const content = await loginStaff(app, 'content');
    const faq = await content.post('/api/content/faqs').send({ question: 'Content manager FAQ?', answer: 'Yes.' });
    assert.equal(faq.status, 201);
    await content.delete(`/api/content/faqs/${faq.body.data.faq._id}`);

    const centre = await loginStaff(app, 'centre');
    assert.equal((await centre.post('/api/content/faqs').send({ question: 'No?', answer: 'No.' })).status, 403);
    assert.equal((await centre.get('/api/content/pages')).status, 403);

    const results = await loginStaff(app, 'results');
    assert.equal((await results.post('/api/content/faqs').send({ question: 'No?', answer: 'No.' })).status, 403);
    assert.equal((await results.get('/api/content/pages')).status, 403);
  });
});

describe('Notices', () => {
  let draftId;
  let publishedId;

  test('creates draft and published notices, with slug and category', async () => {
    const draft = await admin.post('/api/notices').send({
      title: 'Test Draft Notice', content: 'Draft content that should stay private.', category: 'Examination', isPublished: false,
    });
    assert.equal(draft.status, 201, JSON.stringify(draft.body));
    draftId = draft.body.data.notice._id;
    assert.equal(draft.body.data.notice.slug, 'test-draft-notice');
    assert.equal(draft.body.data.notice.isPublished, false);

    const published = await admin.post('/api/notices').send({
      title: 'Test Published Notice', content: 'Public content.', category: 'Admission', summary: 'Short summary', isPublished: true, isPinned: true,
    });
    assert.equal(published.status, 201, JSON.stringify(published.body));
    publishedId = published.body.data.notice._id;

    const invalid = await admin.post('/api/notices').send({ title: '', content: '' });
    assert.equal(invalid.status, 422);

    const badCategory = await admin.post('/api/notices').send({ title: 'X', content: 'Y', category: 'Unknown' });
    assert.equal(badCategory.status, 422);
  });

  test('public listing shows only published, non-expired notices', async () => {
    const res = await request(app).get('/api/public/notices');
    assert.equal(res.status, 200);
    const titles = res.body.data.notices.map((n) => n.title);
    assert.ok(titles.includes('Test Published Notice'));
    assert.ok(!titles.includes('Test Draft Notice'));
    // content is stripped from the list
    assert.ok(res.body.data.notices.every((n) => n.content === undefined));

    const filtered = await request(app).get('/api/public/notices').query({ category: 'Admission' });
    assert.ok(filtered.body.data.notices.every((n) => n.category === 'Admission'));
  });

  test('public notice detail works by slug and hides drafts', async () => {
    const ok = await request(app).get('/api/public/notices/test-published-notice');
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.notice.title, 'Test Published Notice');
    assert.ok(ok.body.data.notice.content.includes('Public content'));

    const draft = await request(app).get('/api/public/notices/test-draft-notice');
    assert.equal(draft.status, 404);
  });

  test('expired notices are hidden from the public', async () => {
    const created = await admin.post('/api/notices').send({
      title: 'Expired Notice', content: 'Old.', category: 'General', isPublished: true,
      publishDate: '2020-01-01', expiryDate: '2020-02-01',
    });
    assert.equal(created.status, 201);
    const res = await request(app).get('/api/public/notices');
    assert.ok(!res.body.data.notices.some((n) => n.title === 'Expired Notice'));
    await admin.delete(`/api/notices/${created.body.data.notice._id}`);
  });

  test('publishing a draft makes it public and attachment upload/removal works', async () => {
    const withFile = await admin.put(`/api/notices/${draftId}`)
      .field('title', 'Test Draft Notice')
      .field('content', 'Now published content.')
      .field('category', 'Examination')
      .field('isPublished', 'true')
      .attach('file', Buffer.from('%PDF-1.4 test'), 'notice.pdf');
    assert.equal(withFile.status, 200, JSON.stringify(withFile.body));
    assert.equal(withFile.body.data.notice.isPublished, true);
    assert.ok(withFile.body.data.notice.attachment?.url);

    const pub = await request(app).get('/api/public/notices/test-draft-notice');
    assert.equal(pub.status, 200);

    const removed = await admin.put(`/api/notices/${draftId}`).field('title', 'Test Draft Notice').field('content', 'Now published content.').field('removeAttachment', 'true');
    assert.equal(removed.status, 200);
    assert.equal(removed.body.data.notice.attachment.url, '');
  });

  test('content manager can write notices, result manager cannot', async () => {
    const content = await loginStaff(app, 'content');
    const created = await content.post('/api/notices').send({ title: 'Content Manager Notice', content: 'Hello.', isPublished: false });
    assert.equal(created.status, 201);
    assert.equal((await content.delete(`/api/notices/${created.body.data.notice._id}`)).status, 200);

    const results = await loginStaff(app, 'results');
    assert.equal((await results.post('/api/notices').send({ title: 'Nope', content: 'Nope' })).status, 403);
  });

  test('deleting notices removes them', async () => {
    assert.equal((await admin.delete(`/api/notices/${draftId}`)).status, 200);
    assert.equal((await admin.delete(`/api/notices/${publishedId}`)).status, 200);
    assert.equal((await admin.get(`/api/notices/${publishedId}`)).status, 404);
  });
});

describe('Documents', () => {
  let docId;

  test('upload requires a file', async () => {
    const res = await admin.post('/api/documents').field('title', 'No File').field('category', 'Academic Regulations');
    assert.equal(res.status, 400);
  });

  test('uploads, lists, updates and downloads a document', async () => {
    const created = await admin.post('/api/documents')
      .attach('file', Buffer.from('%PDF-1.4 test document'), 'test-doc.pdf')
      .field('title', 'Test Prospectus 2026')
      .field('category', 'Syllabus')
      .field('description', 'Test prospectus');
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const doc = created.body.data.document;
    docId = doc._id;
    assert.equal(doc.file.originalName, 'test-doc.pdf');

    const list = await admin.get('/api/documents').query({ category: 'Syllabus' });
    assert.equal(list.status, 200);
    assert.ok(list.body.data.documents.some((d) => d.title === 'Test Prospectus 2026'));

    const updated = await admin.put(`/api/documents/${docId}`).field('title', 'Test Prospectus 2026 (Revised)').field('category', 'Syllabus');
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.document.title, 'Test Prospectus 2026 (Revised)');

    const pub = await request(app).get('/api/public/documents');
    assert.equal(pub.status, 200);
    assert.ok(pub.body.data.documents.some((d) => d.title === 'Test Prospectus 2026 (Revised)'));

    const download = await request(app).get(`/api/public/documents/${docId}/download`);
    assert.equal(download.status, 302);
    assert.ok(download.headers.location.includes('/uploads/'));
    const filePath = new URL(download.headers.location, 'http://localhost').pathname;
    const file = await request(app).get(filePath);
    assert.equal(file.status, 200);
    assert.ok(file.headers['content-type'].includes('application/pdf'));
  });

  test('rejects unsupported document types', async () => {
    const res = await admin.post('/api/documents').attach('file', Buffer.from('MZ'), 'virus.exe').field('title', 'Bad');
    assert.equal(res.status, 400);
  });

  test('deletes a document', async () => {
    const del = await admin.delete(`/api/documents/${docId}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
    assert.equal((await request(app).get(`/api/public/documents/${docId}/download`)).status, 404);
  });
});
