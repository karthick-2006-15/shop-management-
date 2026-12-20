import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AuditLog } from '../src/models/AuditLog';
import { CreditPayment } from '../src/models/CreditPayment';
import { Expense } from '../src/models/Expense';
import { IncomeTransaction } from '../src/models/IncomeTransaction';
import { MonthlyBill } from '../src/models/MonthlyBill';
import { User } from '../src/models/User';
import {
  getCurrentISTDateString,
  getISTWeekRange,
  istDateTimeToUtcDate,
} from '../src/utils/timezone';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-for-vitest-thangadurai-bakery-32chars';

const app = createApp();
let mongoServer: MongoMemoryServer;
let ownerToken = '';
let staffToken = '';
let staffUserId = '';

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

  const staff = await User.create({
    name: 'Kumar',
    username: 'staff1',
    passwordHash: staffHash,
    role: 'staff',
    isActive: true,
  });
  staffUserId = String(staff._id);

  const ownerLogin = await request(app)
    .post('/api/auth/login')
    .send({ username: 'owner', password: 'Owner@123' });
  ownerToken = ownerLogin.body.data.token;

  const staffLogin = await request(app)
    .post('/api/auth/login')
    .send({ username: 'staff1', password: 'Staff@123' });
  staffToken = staffLogin.body.data.token;
});

describe('Thangadurai Bakery – Shop Manager API & Financial Rules', () => {
  it('0. Health endpoint reports connected database without exposing secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.timezone).toBe('Asia/Kolkata');
    expect(JSON.stringify(res.body)).not.toContain('mongodb');
    expect(JSON.stringify(res.body)).not.toContain('JWT');
  });

  it('15. Rejects unauthorized API access, invalid passwords, supports logout, and never leaks password hashes', async () => {
    const res = await request(app).get('/api/dashboard/daily');
    expect(res.status).toBe(401);

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'owner', password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    const malformedJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad-json');
    expect(malformedJson.status).toBe(400);
    expect(malformedJson.body.error.code).toBe('INVALID_JSON');

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.passwordHash).toBeUndefined();

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });

  it('1, 2, 3, 12. Records Cash, UPI, and Credit income and counts individual purchases (including repeat & walk-in customers)', async () => {
    const date = '2026-12-20';

    // 1. Cash income
    const cashRes = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Ravi',
        amount: 250,
        paymentMethod: 'Cash',
        description: 'Bakery products',
        transactionDate: date,
        transactionTime: '09:15',
      });
    expect(cashRes.status).toBe(201);
    expect(cashRes.body.data.income.paidAmount).toBe(250);
    expect(cashRes.body.data.income.outstanding).toBe(0);
    expect(cashRes.body.data.income.paymentStatus).toBe('Paid');

    // Same customer purchases twice -> must create 2 entries and count as 2 customers
    const secondRaviRes = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Ravi',
        amount: 150,
        paymentMethod: 'UPI',
        description: 'Evening tea & puffs',
        transactionDate: date,
        transactionTime: '17:00',
      });
    expect(secondRaviRes.status).toBe(201);

    // Anonymous walk-in customer (no name) via UPI
    const walkInRes = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        amount: 100.5,
        paymentMethod: 'UPI',
        transactionDate: date,
        transactionTime: '18:00',
      });
    expect(walkInRes.status).toBe(201);
    expect(walkInRes.body.data.income.amountPaise).toBe(10050);

    // 3. Credit sale (₹500 -> ₹0 received now, ₹500 outstanding)
    const creditRes = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Suresh',
        amount: 500,
        paymentMethod: 'Credit',
        description: 'Party cake order',
        transactionDate: date,
        transactionTime: '19:00',
      });
    expect(creditRes.status).toBe(201);
    expect(creditRes.body.data.income.paidAmount).toBe(0);
    expect(creditRes.body.data.income.outstanding).toBe(500);
    expect(creditRes.body.data.income.paymentStatus).toBe('Pending');

    const dash = await request(app)
      .get(`/api/dashboard/daily?date=${date}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dash.status).toBe(200);
    const s = dash.body.data.summary;
    expect(s.totalSales).toBe(1000.5);
    expect(s.moneyReceived).toBe(500.5); // Credit sale NOT counted as money received
    expect(s.creditSales).toBe(500);
    expect(s.outstandingCredit).toBe(500);
    expect(s.customerCount).toBe(4);
  });

  it('4 & 5. Handles partial and full credit payments without creating new sales or double-counting', async () => {
    const saleDate = '2026-12-18';
    const payDate1 = '2026-12-19';
    const payDate2 = '2026-12-20';

    const creditSale = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        customerName: 'Mani',
        amount: 500,
        paymentMethod: 'Credit',
        transactionDate: saleDate,
        transactionTime: '10:00',
      });
    const incomeId = creditSale.body.data.income.id;

    // Partial payment ₹300 on Dec 19
    const partialRes = await request(app)
      .post(`/api/credit/${incomeId}/payment`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        amount: 300,
        paymentMethod: 'Cash',
        paymentDate: payDate1,
        paymentTime: '11:00',
        idempotencyKey: 'key-partial-1',
      });
    expect(partialRes.status).toBe(201);
    expect(partialRes.body.data.income.outstanding).toBe(200);
    expect(partialRes.body.data.income.paymentStatus).toBe('Partial');

    // Duplicate idempotencyKey should not double-apply
    const dupRes = await request(app)
      .post(`/api/credit/${incomeId}/payment`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        amount: 300,
        paymentMethod: 'Cash',
        paymentDate: payDate1,
        paymentTime: '11:00',
        idempotencyKey: 'key-partial-1',
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.income.outstanding).toBe(200);

    // Overpayment rejection
    const overRes = await request(app)
      .post(`/api/credit/${incomeId}/payment`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        amount: 250,
        paymentMethod: 'UPI',
        paymentDate: payDate2,
      });
    expect(overRes.status).toBe(400);

    // Full remaining payment ₹200 on Dec 20
    const fullRes = await request(app)
      .post(`/api/credit/${incomeId}/payment`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        amount: 200,
        paymentMethod: 'UPI',
        paymentDate: payDate2,
        paymentTime: '14:00',
      });
    expect(fullRes.status).toBe(201);
    expect(fullRes.body.data.income.outstanding).toBe(0);
    expect(fullRes.body.data.income.paymentStatus).toBe('Paid');

    // Verify Dec 19 money received is ₹300 while total sales is ₹0 and customer count is 0
    const dec19Dash = await request(app)
      .get(`/api/dashboard/daily?date=${payDate1}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dec19Dash.body.data.summary.totalSales).toBe(0);
    expect(dec19Dash.body.data.summary.moneyReceived).toBe(300);
    expect(dec19Dash.body.data.summary.cashCollection).toBe(300);
    expect(dec19Dash.body.data.summary.customerCount).toBe(0);

    // Verify Dec 20 money received is ₹200 UPI and outstanding credit is ₹0
    const dec20Dash = await request(app)
      .get(`/api/dashboard/daily?date=${payDate2}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dec20Dash.body.data.summary.moneyReceived).toBe(200);
    expect(dec20Dash.body.data.summary.upiCollection).toBe(200);
    expect(dec20Dash.body.data.summary.outstandingCredit).toBe(0);
  });

  it('6, 10, 11. Records daily expenses, computes Net Cash Movement, and calculates daily & monthly totals', async () => {
    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        amount: 4000,
        paymentMethod: 'Cash',
        transactionDate: '2026-12-20',
      });

    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        amount: 2500,
        paymentMethod: 'UPI',
        transactionDate: '2026-12-10',
      });

    const expRes = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        category: 'Raw Materials',
        amount: 1500,
        paymentMethod: 'Cash',
        description: 'Sugar and flour purchase',
        expenseDate: '2026-12-20',
        expenseTime: '10:30',
      });
    expect(expRes.status).toBe(201);

    const dailyReport = await request(app)
      .get('/api/reports/daily?date=2026-12-20')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dailyReport.status).toBe(200);
    expect(dailyReport.body.data.summary.totalSales).toBe(4000);
    expect(dailyReport.body.data.summary.moneyReceived).toBe(4000);
    expect(dailyReport.body.data.summary.totalExpenses).toBe(1500);
    expect(dailyReport.body.data.summary.netCashMovement).toBe(2500);

    const monthlyReport = await request(app)
      .get('/api/reports/monthly?month=2026-12')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(monthlyReport.status).toBe(200);
    expect(monthlyReport.body.data.summary.totalSales).toBe(6500);
    expect(monthlyReport.body.data.summary.moneyReceived).toBe(6500);
    expect(monthlyReport.body.data.summary.totalExpenses).toBe(1500);
    expect(monthlyReport.body.data.summary.netCashMovement).toBe(5000);
    expect(monthlyReport.body.data.summary.customerCount).toBe(2);
    expect(monthlyReport.body.data.summary.averageSale).toBe(3250);
  });

  it('7, 8, 9. Creates monthly bills, excludes pending bills from expenses, records expense on pay, and prevents duplicate bill expenses', async () => {
    const billRes = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        billName: 'Shop Rent',
        category: 'Shop Rent',
        amount: 12000,
        billingMonth: '2026-12',
        dueDate: '2026-12-05',
        paymentStatus: 'Pending',
      });
    expect(billRes.status).toBe(201);
    const billId = billRes.body.data.bill.id;

    // Pending bill must NOT be counted as an expense
    const beforePayMonthly = await request(app)
      .get('/api/reports/monthly?month=2026-12')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(beforePayMonthly.body.data.summary.totalExpenses).toBe(0);
    expect(beforePayMonthly.body.data.billsSummary.pendingBills).toBe(12000);
    expect(beforePayMonthly.body.data.billsSummary.paidBills).toBe(0);

    // Mark bill as paid on 2026-12-20
    const payRes = await request(app)
      .post(`/api/bills/${billId}/pay`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        paymentDate: '2026-12-20',
        paymentMethod: 'Bank Transfer',
      });
    expect(payRes.status).toBe(200);
    expect(payRes.body.data.bill.paymentStatus).toBe('Paid');
    expect(payRes.body.data.expenseId).toBeTruthy();

    // Attempting to pay again must fail with 409 and NOT duplicate expense
    const dupPayRes = await request(app)
      .post(`/api/bills/${billId}/pay`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        paymentDate: '2026-12-20',
        paymentMethod: 'Cash',
      });
    expect(dupPayRes.status).toBe(409);

    const expenseCount = await Expense.countDocuments({
      sourceBillId: billId,
      isDeleted: false,
    });
    expect(expenseCount).toBe(1);

    const afterPayMonthly = await request(app)
      .get('/api/reports/monthly?month=2026-12')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(afterPayMonthly.body.data.summary.totalExpenses).toBe(12000);
    expect(afterPayMonthly.body.data.billsSummary.paidBills).toBe(12000);
    expect(afterPayMonthly.body.data.billsSummary.pendingBills).toBe(0);

    // Daily cash flow on payment date reflects the paid bill
    const dailyOnPayDate = await request(app)
      .get('/api/dashboard/daily?date=2026-12-20')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dailyOnPayDate.body.data.summary.totalExpenses).toBe(12000);
  });

  it('13 & 14. Enforces Staff vs Owner RBAC permissions on the backend', async () => {
    const inc = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ amount: 200, paymentMethod: 'Cash', transactionDate: '2026-12-20' });
    const incomeId = inc.body.data.income.id;

    const exp = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        category: 'Milk and Dairy',
        amount: 300,
        paymentMethod: 'Cash',
        expenseDate: '2026-12-20',
      });
    const expenseId = exp.body.data.expense.id;

    // Staff CANNOT edit or delete transactions, manage bills, view owner reports, manage users, or view audit logs
    expect(
      (
        await request(app)
          .put(`/api/income/${incomeId}`)
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ amount: 250 })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .delete(`/api/income/${incomeId}`)
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .put(`/api/expenses/${expenseId}`)
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ amount: 350 })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .delete(`/api/expenses/${expenseId}`)
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/bills')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/reports/monthly')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/users')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .get('/api/audit')
          .set('Authorization', `Bearer ${staffToken}`)
      ).status
    ).toBe(403);

    // Owner CAN create staff account and disable it
    const createStaff = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'New Staff',
        username: 'staff2',
        password: 'Password123',
        role: 'staff',
      });
    expect(createStaff.status).toBe(201);

    const disableRes = await request(app)
      .delete(`/api/users/${staffUserId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.user.isActive).toBe(false);

    // Disabled staff token is immediately rejected
    const blockedRes = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ amount: 100, paymentMethod: 'Cash' });
    expect(blockedRes.status).toBe(403);
  });

  it('16. Allows Owner to edit & delete transactions and records every action in AuditLogs', async () => {
    const inc = await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        customerName: 'Arun',
        amount: 500,
        paymentMethod: 'Cash',
        transactionDate: '2026-12-20',
      });
    const incomeId = inc.body.data.income.id;

    const editRes = await request(app)
      .put(`/api/income/${incomeId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 650, description: 'Corrected amount' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.income.amount).toBe(650);

    const delRes = await request(app)
      .delete(`/api/income/${incomeId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(delRes.status).toBe(200);

    const logs = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(logs.status).toBe(200);
    const actions = logs.body.data.items.map((l: { action: string }) => l.action);
    expect(actions).toContain('UPDATE');
    expect(actions).toContain('DELETE');

    // Deleted transaction is excluded from totals
    const dash = await request(app)
      .get('/api/dashboard/daily?date=2026-12-20')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dash.body.data.summary.totalSales).toBe(0);
    expect(dash.body.data.summary.customerCount).toBe(0);
  });

  it('17. Handles Asia/Kolkata timezone dates accurately across UTC midnight boundaries', () => {
    // 2026-12-20T19:00:00Z is 2026-12-21T00:30:00+05:30 (next day in IST!)
    const utcLateNight = new Date('2026-12-20T19:00:00.000Z');
    expect(getCurrentISTDateString(utcLateNight)).toBe('2026-12-21');

    const istMidnight = istDateTimeToUtcDate('2026-12-21', '00:30');
    expect(istMidnight.toISOString()).toBe('2026-12-20T19:00:00.000Z');

    const week = getISTWeekRange('2026-12-20'); // Sunday -> week Mon Dec 14 .. Sun Dec 20
    expect(week).toEqual({ startDate: '2026-12-14', endDate: '2026-12-20' });
  });

  it('18. Computes weekly and custom reports, edits/deletes expenses with audit logs, and blocks bill-linked expense tampering', async () => {
    // Add sales across two days in the same week (Mon Dec 14 .. Sun Dec 20)
    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 1400, paymentMethod: 'Cash', transactionDate: '2026-12-15' });

    await request(app)
      .post('/api/income')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 3500, paymentMethod: 'UPI', transactionDate: '2026-12-18' });

    const exp = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        category: 'Packaging Materials',
        amount: 700,
        paymentMethod: 'UPI',
        expenseDate: '2026-12-18',
      });
    const expId = exp.body.data.expense.id;

    // Owner edits expense -> audit log recorded
    const expEdit = await request(app)
      .put(`/api/expenses/${expId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 800, description: 'Box & covers' });
    expect(expEdit.status).toBe(200);
    expect(expEdit.body.data.expense.amount).toBe(800);

    // Weekly report checks
    const weekly = await request(app)
      .get('/api/reports/weekly?date=2026-12-20')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(weekly.status).toBe(200);
    expect(weekly.body.data.summary.totalSales).toBe(4900);
    expect(weekly.body.data.summary.totalExpenses).toBe(800);
    expect(weekly.body.data.averageDailySales).toBe(700); // 4900 / 7 days
    expect(weekly.body.data.bestSalesDay.date).toBe('2026-12-18');
    expect(weekly.body.data.bestSalesDay.totalSales).toBe(3500);

    // Custom range report checks
    const custom = await request(app)
      .get('/api/reports/custom?startDate=2026-12-15&endDate=2026-12-18')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(custom.status).toBe(200);
    expect(custom.body.data.summary.totalSales).toBe(4900);
    expect(custom.body.data.dailySeries.length).toBe(4);

    // Paid bill creates linked expense that cannot be deleted directly
    const bill = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        billName: 'EB Bill',
        category: 'Electricity Bill (EB)',
        amount: 2200,
        billingMonth: '2026-12',
        dueDate: '2026-12-15',
        paymentStatus: 'Paid',
        paymentDate: '2026-12-18',
        paymentMethod: 'UPI',
      });
    expect(bill.status).toBe(201);
    const linkedExpenseId = bill.body.data.bill.expenseId;

    const directDel = await request(app)
      .delete(`/api/expenses/${linkedExpenseId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(directDel.status).toBe(400);

    // Regex-special search string doesn't crash or inject
    const searchRes = await request(app)
      .get('/api/income?search=.*[')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(searchRes.status).toBe(200);
  });
});
