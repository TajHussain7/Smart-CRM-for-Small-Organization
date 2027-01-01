import { Client } from '../../src/modules/school/barber/clients/client.model';
import { updateClient } from '../../src/modules/school/barber/clients/client.service';
import { updateClientSchema } from '../../src/modules/school/barber/clients/client.validation';

const workspaceId = '64b000000000000000000001';
const clientId = '64b000000000000000000002';

describe('Barber client loyalty', () => {
  test('TC-UT-09: accepts only whole, non-negative loyalty points', () => {
    const accepted = [0, 1, 250, -1, 1.5].map(loyaltyPoints =>
      updateClientSchema.safeParse({ loyaltyPoints }).success);
    expect(accepted).toEqual([true, true, true, false, false]);
  });

  test('TC-UT-10: applies exact SILVER, GOLD and PLATINUM thresholds', async () => {
    const save = jest.spyOn(Client, 'findOneAndUpdate').mockResolvedValue({ _id: clientId } as any);
    for (const loyaltyPoints of [0, 499, 500, 1499, 1500]) {
      await updateClient(workspaceId, clientId, { loyaltyPoints });
    }
    expect(save.mock.calls.map(([, update]) => (update as any).loyaltyTier))
      .toEqual(['SILVER', 'SILVER', 'GOLD', 'GOLD', 'PLATINUM']);
    expect(save.mock.calls[0][0]).toEqual({ _id: clientId, workspaceId });
  });
});
