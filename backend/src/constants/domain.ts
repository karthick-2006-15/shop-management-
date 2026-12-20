export const USER_ROLES = ['owner', 'staff'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const INCOME_PAYMENT_METHODS = ['Cash', 'UPI', 'Credit'] as const;
export type IncomePaymentMethod = (typeof INCOME_PAYMENT_METHODS)[number];

export const CREDIT_REPAYMENT_METHODS = ['Cash', 'UPI'] as const;
export type CreditRepaymentMethod = (typeof CREDIT_REPAYMENT_METHODS)[number];

export const EXPENSE_PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer'] as const;
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

export const EXPENSE_CATEGORIES = [
  'Raw Materials',
  'Bakery Ingredients',
  'Milk and Dairy',
  'Sugar and Flour',
  'Packaging Materials',
  'Transportation',
  'Staff Expenses',
  'Maintenance and Repairs',
  'Electricity',
  'Water',
  'Miscellaneous',
] as const;

export const BILL_CATEGORIES = [
  'Shop Rent',
  'Electricity Bill (EB)',
  'EMI',
  'Internet Bill',
  'Staff Salary',
  'Water Bill',
  'Other Monthly Expenses',
] as const;

export type BillCategory = (typeof BILL_CATEGORIES)[number];

export const ALL_EXPENSE_CATEGORIES = [
  ...EXPENSE_CATEGORIES,
  'Shop Rent',
  'EMI',
  'Internet Bill',
  'Staff Salary',
] as const;

export type ExpenseCategory = (typeof ALL_EXPENSE_CATEGORIES)[number];

export const BILL_TO_EXPENSE_CATEGORY: Record<BillCategory, ExpenseCategory> = {
  'Shop Rent': 'Shop Rent',
  'Electricity Bill (EB)': 'Electricity',
  EMI: 'EMI',
  'Internet Bill': 'Internet Bill',
  'Staff Salary': 'Staff Salary',
  'Water Bill': 'Water',
  'Other Monthly Expenses': 'Miscellaneous',
};
