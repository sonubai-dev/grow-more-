export type CalculatorPlanMix = 'starter' | 'growth' | 'mixed';

export const STARTER_MONTHLY_COMMISSION = 50;
export const GROWTH_MONTHLY_COMMISSION = 249.5; // Exact 50% of ₹499 plan matching backend numeric(12,2)
export const RECURRING_MONTHS_CAP = 5;

export interface CalculatorResult {
  shopsCount: number;
  planMix: CalculatorPlanMix;
  starterShops: number;
  growthShops: number;
  monthlyIncomeInr: number;
  fiveMonthTotalInr: number;
}

export function calculateFiveMonthEarnings(
  rawShopCount: number,
  planMix: CalculatorPlanMix
): CalculatorResult {
  const shopsCount = Math.min(100, Math.max(1, Math.round(Number(rawShopCount) || 1)));

  let starterShops = 0;
  let growthShops = 0;

  if (planMix === 'starter') {
    starterShops = shopsCount;
  } else if (planMix === 'growth') {
    growthShops = shopsCount;
  } else {
    growthShops = Math.floor(shopsCount / 2);
    starterShops = shopsCount - growthShops;
  }

  const monthlyIncomeInr = Number(
    (
      starterShops * STARTER_MONTHLY_COMMISSION +
      growthShops * GROWTH_MONTHLY_COMMISSION
    ).toFixed(2)
  );
  const fiveMonthTotalInr = Number((monthlyIncomeInr * RECURRING_MONTHS_CAP).toFixed(2));

  return {
    shopsCount,
    planMix,
    starterShops,
    growthShops,
    monthlyIncomeInr,
    fiveMonthTotalInr,
  };
}

export function formatCalculatorInr(amount: number): string {
  const val = Number(amount || 0);
  if (Number.isInteger(val)) {
    return `₹${val.toLocaleString('en-IN')}`;
  }
  return `₹${val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
