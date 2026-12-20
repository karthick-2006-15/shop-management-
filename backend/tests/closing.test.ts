import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AuditLog } from '../src/models/AuditLog';
import { CreditPayment } from '../src/models/CreditPayment';
import { DailyClosing } from '../src/models/DailyClosing';
import { Expense } from '../src/models/Expense';
import { IncomeTransaction } from '../src/models/IncomeTransaction';
import { MonthlyBill } from '../src/models/MonthlyBill';
import { User } from '../src/models/User';
import {
  getCurrentISTDateString,
  istDateTimeToUtcDate,
} from '../src/utils/timezone';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-vitest-thangadurai-bakery-32chars';

const app = createApp();
let mongoServer: MongoMemoryServer;
let ownerToken = '';
let staffToken = '';

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    IncomeTransaction.deleteMany({}),
    Expense.deleteMany({}),
    CreditPayment.deleteMany({}),
    MonthlyBill.deleteMany({}),
    DailyClosing.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const ownerHash = await bcrypt.hash('Owner@123', 10);
  const staffHash = await bcrypt.hash('Staff@123', 10);

  await User.create({
    name: 'Thangadurai',
    username: 'owner',
    passwordHash: ownerHash,
    role: 'owner',
    isActive: true,
  });

  await User.create({
    name: 'Kumar',
    username: 'staff1',
    passwordHash: staffHash,
    role: 'staff',
    isActive: true,
  });

  const ownerLogin = await request(app)
    .post('/api/auth/login')
    .send({ username: 'owner', password: 'Owner@123' });
  ownerToken = ownerLogin.body.data.token;

  const staffLogin = await request(app)
    .post('/api/auth/login')
    .send({ username: 'staff1', password: 'Staff@123' });
  staffToken = staffLogin.body.data.token;
});

describe('Daily Closing Report & Cash Reconciliation', () => {
  it('1-10. Calculates expected closing cash accurately separating Cash, UPI, Credit, Expenses, and Bill Payments', async () => {
    const prevDate = '2026-12-19';
    const targetDate = '2026-12-20';

    // Prior credit sale on Dec 19 (₹1,000)
    const oldCredit = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Karthik',
        amount: 1000,
        paymentMethod: 'Credit',
        transactionDate: prevDate,
        transactionTime: '11:00',
      });
    const oldCreditId = oldCredit.body.data.income.id;

    // On Dec 20:
    // Cash sales: ₹2,000
    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Walk-in 1',
        amount: 2000,
        paymentMethod: 'Cash',
        transactionDate: targetDate,
        transactionTime: '09:00',
      });

    // UPI sales: ₹1,500
    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Walk-in 2',
        amount: 1500,
        paymentMethod: 'UPI',
        transactionDate: targetDate,
        transactionTime: '10:30',
      });

    // Credit sale today: ₹500 (must NOT be in cash or UPI collections)
    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Siva',
        amount: 500,
        paymentMethod: 'Credit',
        transactionDate: targetDate,
        transactionTime: '12:00',
      });

    // Credit repayments on Dec 20: ₹400 via Cash, ₹300 via UPI
    await request(app)
      .post(`/api/credit/${oldCreditId}/payment`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        amount: 400,
        paymentMethod: 'Cash',
        paymentDate: targetDate,
        paymentTime: '13:00',
      });

    await request(app)
      .post(`/api/credit/${oldCreditId}/payment`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        amount: 300,
        paymentMethod: 'UPI',
        paymentDate: targetDate,
        paymentTime: '14:00',
      });

    // Direct expenses on Dec 20: ₹600 Cash, ₹250 UPI
    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        category: 'Milk and Dairy',
        amount: 600,
        paymentMethod: 'Cash',
        expenseDate: targetDate,
        expenseTime: '08:00',
      });

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        category: 'Packaging Materials',
        amount: 250,
        paymentMethod: 'UPI',
        expenseDate: targetDate,
        expenseTime: '15:00',
      });

    // Monthly bill paid on Dec 20: ₹300 Cash bill, ₹1,200 Bank Transfer bill
    const cashBill = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        billName: 'Water Bill',
        category: 'Water Bill',
        amount: 300,
        billingMonth: '2026-12',
        dueDate: targetDate,
        paymentStatus: 'Pending',
      });
    await request(app)
      .post(`/api/bills/${cashBill.body.data.bill.id}/pay`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ paymentDate: targetDate, paymentMethod: 'Cash' });

    const bankBill = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        billName: 'Internet Bill',
        category: 'Internet Bill',
        amount: 1200,
        billingMonth: '2026-12',
        dueDate: targetDate,
        paymentStatus: 'Paid',
        paymentDate: targetDate,
        paymentMethod: 'Bank Transfer',
      });
    expect(bankBill.status).toBe(201);

    // Opening cash = ₹1,000
    // Expected Closing Cash = 1000 + 2000 (cash sales) + 400 (cash credit) - 600 (cash exp) - 300 (cash bill) = ₹2,500
    const previewRes = await request(app)
      .get(`/api/closing/preview?date=${targetDate}&openingCash=1000&actualClosingCash=2500`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(previewRes.status).toBe(200);
    const p = previewRes.body.data.preview;
    expect(p.customerCount).toBe(3);
    expect(p.totalSales).toBe(4000);
    expect(p.cashSales).toBe(2000);
    expect(p.upiSales).toBe(1500);
    expect(p.creditSales).toBe(500);
    expect(p.previousCreditCollected).toBe(700);
    expect(p.creditCollectedCash).toBe(400);
    expect(p.creditCollectedUpi).toBe(300);
    expect(p.totalCashReceived).toBe(2400);
    expect(p.totalUpiReceived).toBe(1800);
    expect(p.totalExpenses).toBe(2350); // 600 + 250 + 300 + 1200
    expect(p.directCashExpenses).toBe(600);
    expect(p.cashBillPayments).toBe(300);
    expect(p.upiExpenses).toBe(250);
    expect(p.bankTransferExpenses).toBe(1200);
    expect(p.expectedClosingCash).toBe(2500);
    expect(p.actualClosingCash).toBe(2500);
    expect(p.cashDifference).toBe(0);
    expect(p.reconciliationStatus).toBe('Balanced');

    // Finalize closing report
    const closeRes = await request(app)
      .post('/api/closing')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        closingDate: targetDate,
        openingCash: 1000,
        actualClosingCash: 2500,
        notes: 'Balanced drawer',
      });
    expect(closeRes.status).toBe(201);
    expect(closeRes.body.data.closing.reconciliationStatus).toBe('Balanced');
    expect(closeRes.body.data.closing.expectedClosingCash).toBe(2500);
  });

  it('11 & 12. Detects Cash Shortage and Cash Excess accurately', async () => {
    // Day 1: Opening 500 + Cash sale 1000 = Expected 1500; Actual 1350 -> Shortage -150
    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 1000, paymentMethod: 'Cash', transactionDate: '2026-12-18' });

    const shortageRes = await request(app)
      .post('/api/closing')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        closingDate: '2026-12-18',
        openingCash: 500,
        actualClosingCash: 1350,
        notes: 'Shortage ₹150',
      });
    expect(shortageRes.status).toBe(201);
    expect(shortageRes.body.data.closing.expectedClosingCash).toBe(1500);
    expect(shortageRes.body.data.closing.cashDifference).toBe(-150);
    expect(shortageRes.body.data.closing.reconciliationStatus).toBe('Shortage');

    // Day 2: Suggested opening cash carries forward from Day 1 actual (1350)
    // Cash sale 500 -> Expected 1850; Actual 1920 -> Excess +70
    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 500, paymentMethod: 'Cash', transactionDate: '2026-12-19' });

    const previewDay2 = await request(app)
      .get('/api/closing/preview?date=2026-12-19')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(previewDay2.body.data.suggestedOpeningCash).toBe(1350);

    const excessRes = await request(app)
      .post('/api/closing')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        closingDate: '2026-12-19',
        openingCash: 1350,
        actualClosingCash: 1920,
        notes: 'Excess ₹70',
      });
    expect(excessRes.status).toBe(201);
    expect(excessRes.body.data.closing.expectedClosingCash).toBe(1850);
    expect(excessRes.body.data.closing.cashDifference).toBe(70);
    expect(excessRes.body.data.closing.reconciliationStatus).toBe('Excess');
  });

  it('13, 14, 15, 16. Prevents duplicate closing, enforces Staff vs Owner permissions, and lists historical closings', async () => {
    const date = '2026-12-20';

    // Staff cannot preview, finalize, or view closing reports
    expect(
      (
        await request(app)
          .get(`/api/closing/preview?date=${date}`)
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post('/api/closing')
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ closingDate: date, openingCash: 0, actualClosingCash: 0 })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/closing')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    // Owner finalizes closing
    const first = await request(app)
      .post('/api/closing')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ closingDate: date, openingCash: 500, actualClosingCash: 500 });
    expect(first.status).toBe(201);

    // Duplicate closing for same date rejected with 409
    const dup = await request(app)
      .post('/api/closing')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ closingDate: date, openingCash: 500, actualClosingCash: 500 });
    expect(dup.status).toBe(409);

    // Owner views historical list and single date closing
    const listRes = await request(app)
      .get('/api/closing')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.length).toBe(1);
    expect(listRes.body.data.items[0].closingDate).toBe(date);

    const singleRes = await request(app)
      .get(`/api/closing/${date}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(singleRes.status).toBe(200);
    expect(singleRes.body.data.closing.openingCash).toBe(500);
    expect(singleRes.body.data.liveComparison).toBeTruthy();

    // Dashboard daily status reflects closed state for owner only
    const ownerDash = await request(app)
      .get(`/api/dashboard/daily?date=${date}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerDash.body.data.dailyClosingStatus.isClosed).toBe(true);

    const staffDash = await request(app)
      .get(`/api/dashboard/daily?date=${date}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffDash.body.data.dailyClosingStatus).toBeNull();
  });

  it('17. Enforces Asia/Kolkata date boundaries across UTC midnight', () => {
    // 2026-12-20 18:29:59 UTC -> 2026-12-20 23:59:59 IST
    expect(getCurrentISTDateString(new Date('2026-12-20T18:29:59.000Z'))).toBe(
      '2026-12-20'
    );
    // 2026-12-20 18:30:00 UTC -> 2026-12-21 00:00:00 IST
    expect(getCurrentISTDateString(new Date('2026-12-20T18:30:00.000Z'))).toBe(
      '2026-12-21'
    );
    expect(istDateTimeToUtcDate('2026-12-21', '00:00').toISOString()).toBe(
      '2026-12-20T18:30:00.000Z'
    );
  });
});
