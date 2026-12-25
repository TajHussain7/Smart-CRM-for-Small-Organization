import { calculatePointsEarned, getLoyaltyTier } from '../../src/common/constants/loyaltyConfig';

describe('Barber loyalty calculations', () => {
  test('TC-UT-09: awards points only for complete hundred-rupee amounts', () => {
    expect([0, 99, 100, 199, 250].map(calculatePointsEarned)).toEqual([0, 0, 1, 1, 2]);
  });

  test('TC-UT-10: applies exact SILVER, GOLD and PLATINUM thresholds', () => {
    expect([0, 499, 500, 1499, 1500].map(getLoyaltyTier))
      .toEqual(['SILVER', 'SILVER', 'GOLD', 'GOLD', 'PLATINUM']);
  });
});
