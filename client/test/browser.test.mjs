import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, expect } from '@playwright/test';
const clientDir = fileURLToPath(new URL('../', import.meta.url)), serverDir = path.join(clientDir, '../server');
const requireServer = createRequire(path.join(serverDir, 'package.json'));
async function port() { const server = createServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening'); const value = server.address().port; await new Promise(resolve => server.close(resolve)); return value; }
async function stop(child) { if (!child || child.exitCode !== null) return; const exited = once(child, 'exit'); child.kill('SIGTERM'); const timer = setTimeout(() => child.kill('SIGKILL'), 5000); await exited; clearTimeout(timer); }
test('Chromium role rehearsal, mobile/sidebar/theme, dialogs, tags, error recovery and reduced portal navigation', { timeout: 180000 }, async () => {
  const env = requireServer('dotenv').parse(await fs.readFile(path.join(serverDir, '.env')));
  const mongoose = requireServer('mongoose'), dbName = `synoria_browser_${randomBytes(6).toString('hex')}_demo`, uri = new URL(env.MONGODB_URI); uri.pathname = `/${dbName}`;
  const apiPort = await port(), clientPort = await port(), base = `http://localhost:${clientPort}`, password = 'BrowserDemoPassword!2026';
  const evidence = path.join(clientDir, 'test-results/browser'); await fs.mkdir(evidence, { recursive: true });
  let backend, frontend, browser, logs = ''; const errors = [];
  function launch(args, cwd, extra) { const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...extra }, stdio: ['ignore', 'pipe', 'pipe'] }); child.stdout.on('data', data => { logs += data; }); child.stderr.on('data', data => { logs += data; }); return child; }
  async function ready(url) { for (let count = 0; count < 100; count++) { try { if ((await fetch(url)).ok) return; } catch {} await new Promise(resolve => setTimeout(resolve, 200)); } throw new Error(`Test server readiness failed.\n${logs.slice(-2000)}`); }
  async function login(role, email, mobile = false) {
    const context = await browser.newContext({ baseURL: base, viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 } });
    const csrf = await (await context.request.get('/api/auth/csrf')).json();
    const response = await context.request.post('/api/auth/callback/credentials', { form: { csrfToken: csrf.csrfToken, email, password, role, intent: 'login', callbackUrl: `${base}/${role}/dashboard`, json: 'true' } });
    assert.equal((await response.json()).url, `${base}/${role}/dashboard`);
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message)); return { context, page };
  }
  async function noOverflow(page) { await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true); }
  try {
    await mongoose.connect(uri.toString()); const manifest = await requireServer('./app/services/demoSeedService').seedDemo({ password });
    backend = launch(['index.js'], serverDir, { ...env, NODE_ENV: 'production', SESSION_COOKIE_SECURE: 'false', MONGODB_URI: uri.toString(), PORT: String(apiPort), HOST: '127.0.0.1', SESSION_SECRET: randomBytes(48).toString('hex') });
    await ready(`http://127.0.0.1:${apiPort}`);
    frontend = launch(['node_modules/next/dist/bin/next', 'start', '--port', String(clientPort)], clientDir, { NODE_ENV: 'production', API_URL: `http://127.0.0.1:${apiPort}`, NEXTAUTH_URL: base, NEXTAUTH_SECRET: randomBytes(48).toString('hex') });
    await ready(`${base}/api/auth/providers`);
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    const departmentContext = await browser.newContext({ baseURL: base, viewport: { width: 1366, height: 900 } });
    const page = await departmentContext.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto('/'); await expect(page.getByRole('link', { name: /Department/ }).first()).toBeVisible();
    await page.goto('/login/department'); await page.locator('#email').fill(manifest.accounts.coordinator); await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Sign In To Workspace', exact: true }).click(); await page.waitForURL('**/department/dashboard');
    await expect(page.getByRole('heading', { name: 'Coordinator Dashboard', exact: true })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Needs Attention', exact: true })).toBeVisible();
    await noOverflow(page); assert.match(await page.locator('body').evaluate(element => getComputedStyle(element).fontFamily), /poppins/i);
    assert.equal((await departmentContext.cookies()).some(cookie => cookie.name === 'department.sid'), false);
    let navigations = 0; page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; }); const before = navigations; await page.waitForTimeout(3500); assert.equal(navigations, before, 'Dashboard must not enter a reload loop.');
    await page.getByRole('button', { name: 'Switch To Dark Theme', exact: true }).click(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.screenshot({ path: path.join(evidence, 'coordinator-dark.png'), fullPage: true });
    await page.goto('/department/defences');
    await expect(page.getByRole('heading', { name: 'Defence Notice Board', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Publish Notice', exact: true }).click();
    const noticeDialog = page.getByRole('dialog', { name: 'Publish Defence Notice', exact: true });
    await noticeDialog.getByLabel('Batch *', { exact: true }).fill('55');
    await noticeDialog.getByLabel('Stream *', { exact: true }).fill('Project');
    const noticeDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    await noticeDialog.getByLabel('Date *', { exact: true }).fill(noticeDate);
    await noticeDialog.getByLabel('Time *', { exact: true }).fill('10:30');
    await noticeDialog.getByLabel('Venue *', { exact: true }).fill('Main Auditorium');
    await noticeDialog.getByRole('button', { name: 'Publish Notice', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Got It', exact: true }).click();
    const noticeList = await (await departmentContext.request.get('/api/defenceNotices')).json();
    const publishedNotice = noticeList.notices.find(item => item.batch === '55');
    assert.equal(publishedNotice.startsAt, `${noticeDate}T04:30:00.000Z`);
    const noticeCard = page.locator(`#notice-${publishedNotice.id}`);
    await expect(noticeCard.getByText('Main Auditorium', { exact: true })).toBeVisible();
    await noticeCard.getByRole('button', { name: 'Edit Notice', exact: true }).click();
    const editNotice = page.getByRole('dialog', { name: 'Edit Defence Notice', exact: true });
    await editNotice.getByLabel('Venue *', { exact: true }).fill('CSE Seminar Hall');
    await editNotice.getByRole('button', { name: 'Save Changes', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Got It', exact: true }).click();
    await expect(noticeCard.getByText('CSE Seminar Hall', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeHidden();
    await noOverflow(page); await page.screenshot({ path: path.join(evidence, 'defence-notice-desktop.png'), fullPage: true });
    const assignmentProject = manifest.projects.find(item => item.stage === 'ready');
    await page.goto(`/department/projects/${assignmentProject.id}`);
    await expect(page.getByRole('button', { name: 'Assign Examiners', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Assign Examiners', exact: true }).click();
    const assignmentDialog = page.getByRole('dialog', { name: 'Assign Examiners', exact: true });
    await expect(assignmentDialog).toBeVisible();
    await assignmentDialog.getByLabel('Defence Schedule *', { exact: true }).selectOption(publishedNotice.id);
    await assignmentDialog.getByRole('checkbox', { name: /Dr Nusrat Islam/ }).check();
    await expect(assignmentDialog.locator('input[type="date"], input[type="time"], input[type="datetime-local"]')).toHaveCount(0);
    await assignmentDialog.getByRole('button', { name: 'Assign Examiners', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Got It', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeHidden();
    await expect(page.locator('#evaluationAssignment').getByText('Dr Nusrat Islam', { exact: true })).toBeVisible();
    await expect(page.locator('#evaluationAssignment').getByText(/CSE Seminar Hall/)).toBeVisible();
    await page.screenshot({ path: path.join(evidence, 'examiner-assignment-desktop.png'), fullPage: true });
    await page.goto('/department/dashboard');
    await page.getByRole('button', { name: 'Collapse Sidebar', exact: true }).click(); await expect(page.locator('#workspace-sidebar')).toBeHidden();
    await page.reload(); await expect(page.getByRole('button', { name: 'Open Sidebar', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Open Sidebar', exact: true }).click(); await expect(page.locator('#workspace-sidebar')).toBeVisible();
    await page.getByRole('button', { name: 'Notifications', exact: true }).click();
    const popover = page.getByRole('dialog', { name: 'Notifications', exact: true });
    await expect(popover).toBeVisible(); await expect(popover.getByRole('button', { name: 'Mark All Read', exact: true })).toBeEnabled();
    await popover.getByRole('button', { name: 'Mark All Read', exact: true }).click(); await expect(popover.getByRole('button', { name: 'Mark All Read', exact: true })).toBeDisabled();
    await popover.getByRole('link', { name: 'View All Notifications', exact: true }).click(); await page.waitForURL('**/department/notifications');
    await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
    await page.getByLabel('Unread Only', { exact: true }).check(); await expect(page.getByText('No Unread Notifications', { exact: true })).toBeVisible();
    await page.goto('/department/supervisors'); await page.getByRole('button', { name: '+ Add Supervisor', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add Supervisor', exact: true }); await expect(dialog).toBeVisible();
    await dialog.locator('#supervisor-name').fill('Dr Browser Supervisor'); await dialog.locator('#supervisor-email').fill('browser.supervisor@demo.synoria.test'); await dialog.locator('#supervisor-phone').fill('+8801712345678'); await dialog.locator('#supervisor-designation').fill('Lecturer');
    await dialog.locator('#supervisor-interests').fill('Human Computer Interaction'); await dialog.locator('#supervisor-interests').press('Enter');
    await dialog.locator('#supervisor-password').fill(password); await dialog.locator('#supervisor-confirm').fill(password);
    await dialog.getByRole('button', { name: 'Create Supervisor Account', exact: true }).click(); await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Got It', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Dr Browser Supervisor', exact: true })).toBeVisible(); await expect(page.getByText('Human Computer Interaction', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: '+ Add Supervisor', exact: true }).click(); await expect(dialog).toBeVisible(); await page.keyboard.press('Escape'); await expect(dialog).toBeHidden();
    await page.goto('/department/supervisorLoads');
    const capacityRow = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Dr Browser Supervisor', exact: true }) });
    await capacityRow.getByRole('button', { name: 'Edit Capacity', exact: true }).click();
    const capacityDialog = page.getByRole('dialog', { name: 'Edit Capacity', exact: true });
    await capacityDialog.getByLabel('Total Capacity', { exact: true }).fill('3');
    await capacityDialog.getByRole('button', { name: 'Save Capacity', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Got It', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Got It', exact: true })).toBeHidden();
    await expect(capacityRow.locator('dd').nth(1)).toHaveText('3');
    await expect(capacityRow.locator('dd').nth(2)).toHaveText('3');
    await page.reload();
    await expect(capacityRow.locator('dd').nth(1)).toHaveText('3');
    await noOverflow(page); await page.screenshot({ path: path.join(evidence, 'supervisor-loads-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 }); await noOverflow(page);
    await page.screenshot({ path: path.join(evidence, 'supervisor-loads-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 }); await page.getByRole('button', { name: 'Open Menu', exact: true }).click(); await expect(page.locator('#workspace-sidebar')).toBeVisible();
    await page.locator('#workspace-navigation').getByRole('link', { name: 'Projects', exact: true }).click(); await page.waitForURL('**/department/projects'); await expect(page.locator('#workspace-sidebar')).toBeHidden(); await noOverflow(page);
    await page.getByRole('button', { name: 'Notifications', exact: true }).click(); await expect(popover).toBeVisible();
    const popupBox = await popover.boundingBox(); assert.ok(popupBox.x >= 0 && popupBox.x + popupBox.width <= 391);
    await page.screenshot({ path: path.join(evidence, 'notifications-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 844, height: 390 }); const landscapePopup = await popover.boundingBox(); assert.ok(landscapePopup.y + landscapePopup.height <= 391); await page.setViewportSize({ width: 390, height: 844 });
    await page.keyboard.press('Escape'); await expect(popover).toBeHidden();
    await page.goto('/department/notifications'); await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible(); await noOverflow(page);
    await page.goto('/department/dashboard'); await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled();
    await page.route('**/api/monitoring/overview', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Temporary service interruption.' }) }));
    await page.getByRole('button', { name: 'Refresh', exact: true }).click(); await expect(page.locator('p[role=alert]')).toContainText('Temporary service interruption.'); await page.unroute('**/api/monitoring/overview');
    await page.getByRole('button', { name: 'Refresh', exact: true }).click(); await expect(page.locator('p[role=alert]')).toHaveCount(0); await noOverflow(page);
    await page.screenshot({ path: path.join(evidence, 'coordinator-mobile.png'), fullPage: true });
    const student = await login('student', manifest.accounts.students[2], true);
    await Promise.all([
      student.page.waitForResponse(response => response.url().includes('/api/defences?status=published&sort=latestPublished')),
      student.page.goto('/student/results'),
    ]);
    await expect(student.page.getByRole('heading', { name: 'Result Not Available Yet', exact: true })).toBeVisible();
    await student.page.goto('/student/notifications'); await expect(student.page.getByText('New Project Message', { exact: true })).toBeVisible();
    await student.page.getByRole('link', { name: /New Project Message/ }).click(); await student.page.waitForURL('**/student/chat/*');
    const chatHistory = student.page.locator('[aria-label="Project message history"]');
    const composer = student.page.getByRole('textbox', { name: 'Message', exact: true });
    await expect(composer).toBeVisible();
    await composer.fill(Array.from({ length: 35 }, (_, index) => `Viewport scroll check line ${index + 1}`).join('\n'));
    await student.page.getByRole('button', { name: 'Send Message', exact: true }).click();
    await expect(composer).toHaveValue('');
    for (const viewport of [{ width: 390, height: 844 }, { width: 1366, height: 900 }]) {
      await student.page.setViewportSize(viewport);
      await expect.poll(() => student.page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
      await expect.poll(() => chatHistory.evaluate(node => node.scrollHeight > node.clientHeight)).toBe(true);
      const composerBox = await composer.boundingBox(); assert.ok(composerBox.y + composerBox.height <= viewport.height);
      await noOverflow(student.page);
      await student.page.screenshot({ path: path.join(evidence, `chat-${viewport.width}.png`), fullPage: true });
    }
    await student.page.setViewportSize({ width: 390, height: 844 });
    await student.page.goto('/student/chat'); await student.page.waitForURL('**/student/chat/*'); await expect(composer).toBeVisible(); await expect(student.page.getByRole('link', { name: 'All Project Chats', exact: true })).toHaveCount(0); await noOverflow(student.page);
    await student.page.screenshot({ path: path.join(evidence, 'student-mobile.png'), fullPage: true });
    const supervisor = await login('supervisor', manifest.accounts.supervisors[1]); await supervisor.page.goto('/supervisor/projects'); await expect(supervisor.page.getByRole('heading', { name: 'Assigned Projects', exact: true })).toBeVisible(); await noOverflow(supervisor.page);
    await supervisor.page.goto('/supervisor/chat');
    const conversations = supervisor.page.locator('a[href^="/supervisor/chat/"]');
    await expect.poll(() => conversations.count()).toBeGreaterThan(1);
    assert.equal(new URL(supervisor.page.url()).pathname, '/supervisor/chat');
    await conversations.first().click(); await supervisor.page.waitForURL('**/supervisor/chat/*');
    await expect(supervisor.page.getByRole('textbox', { name: 'Message', exact: true })).toBeVisible();
    await supervisor.page.getByRole('link', { name: 'All Project Chats', exact: true }).click();
    await supervisor.page.waitForURL('**/supervisor/chat');
    const examiner = await login('examiner', manifest.accounts.examiners[0], true); await examiner.page.goto('/examiner/results'); await expect(examiner.page.getByRole('heading', { name: 'Evaluation', exact: true })).toBeVisible(); await expect(examiner.page.getByRole('heading', { name: 'Department Projects', exact: true })).toBeVisible(); await expect(examiner.page.getByRole('heading', { name: 'Bangla Sign Language Recognition', exact: true })).toBeVisible(); await noOverflow(examiner.page);
    const assignedProjectRow = examiner.page.getByRole('listitem').filter({ has: examiner.page.getByRole('heading', { name: 'Accessible Learning Platform', exact: true }) });
    await assignedProjectRow.getByRole('link', { name: 'Open Evaluation', exact: true }).click();
    await expect(examiner.page.getByRole('heading', { name: 'Rubric Evaluation', exact: true })).toBeVisible();
    await expect(examiner.page.getByRole('button', { name: 'Save Draft', exact: true })).toBeEnabled();
    await noOverflow(examiner.page);
    await examiner.page.goto('/examiner/results');
    const publishedLink = examiner.page.getByRole('link', { name: 'View Evaluation', exact: true }).first(); await publishedLink.click(); await expect(examiner.page.getByRole('heading', { name: 'Published Result', exact: true })).toBeVisible(); await noOverflow(examiner.page);
    await examiner.page.screenshot({ path: path.join(evidence, 'examiner-result-mobile.png'), fullPage: true });
    assert.equal((await examiner.context.request.get('/api/archives')).status(), 404);
    const archivedStudent = await login('student', manifest.accounts.students[6]); await archivedStudent.page.goto('/student/results'); await expect(archivedStudent.page.getByText('82.00 / 100', { exact: true })).toBeVisible();
    for (const [role, view] of [['student',student.page],['supervisor',supervisor.page],['examiner',examiner.page]]) {
      await view.goto(`/${role}/defences`);
      await expect(view.getByRole('heading', { name: 'Defence Notice Board', exact: true })).toBeVisible();
      await expect(view.getByText('CSE Seminar Hall', { exact: true })).toBeVisible();
      await expect(view.getByRole('button', { name: 'Publish Notice', exact: true })).toHaveCount(0);
      await expect(view.getByRole('button', { name: 'Edit Notice', exact: true })).toHaveCount(0);
      await noOverflow(view);
    }
    await student.page.screenshot({ path: path.join(evidence, 'defence-notice-mobile.png'), fullPage: true });
    await archivedStudent.page.goto('/student/chat');
    await expect(archivedStudent.page.getByRole('heading', { name: 'No Active Project Yet', exact: true })).toBeVisible();
    await expect(archivedStudent.page.getByRole('link', { name: 'Go To My Project', exact: true })).toBeVisible();
    for (const [role, view] of [['department',page],['student',student.page],['supervisor',supervisor.page]]) {
      for (const name of ['Evaluation Rubrics','Project Archive','Final Submission','Meeting Logs','Reports & Deliverables','Milestones']) await expect(view.locator('#workspace-navigation').getByRole('link',{name,exact:true})).toHaveCount(0);
      for (const feature of ['rubrics','archives','finalSubmission','meetings','submissions','milestones']) assert.equal((await view.request.get(`/${role}/${feature}`)).status(),404);
    }
    assert.deepEqual(errors, [], `Unexpected browser exceptions: ${errors.join('; ')}`);
  } finally {
    await browser?.close(); await stop(frontend); await stop(backend);
    if (mongoose.connection.readyState !== 1) await mongoose.connect(uri.toString()); await mongoose.connection.dropDatabase(); await mongoose.disconnect();
  }
});
