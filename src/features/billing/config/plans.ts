/**
 * What is sold: a monthly allowance of 3D tours on the free plan, a larger
 * one with Plus, and one-off packs of extra tours.
 *
 * PLACEHOLDER VALUES. Allowances and prices here are stand-ins so the screens
 * can be designed; none has been decided. When billing exists these come from
 * the backend, which is also the only place an entitlement is ever checked
 * (docs/DECISIONS.md, ADR-009). Nothing in the client grants access.
 */
export const billingPlans = {
  free: {
    toursPerMonth: 3,
  },
  plus: {
    toursPerMonth: 30,
    /** AED. */
    monthlyPrice: 49,
    /** AED. */
    yearlyPrice: 399,
  },
  tourPack: {
    tours: 10,
    /** AED. */
    price: 29,
  },
} as const;
