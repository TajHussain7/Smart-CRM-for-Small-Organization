import mongoose from "mongoose";
import { Client } from "./client.model";
import { ConflictError, NotFoundError } from "../../../../common/errors";

const getLoyaltyTier = (points: number): string => {
  if (points >= 1500) return "PLATINUM";
  if (points >= 500) return "GOLD";
  return "SILVER";
};

interface CreateClientInput {
  workspaceId: string;
  name: string;
  phone: string;
  email?: string;
  loyaltyMember?: boolean;
  style?: string;
  preferences?: string[];
  notes?: string;
}

interface UpdateClientInput {
  name?: string;
  phone?: string;
  email?: string;
  loyaltyMember?: boolean;
  loyaltyPoints?: number;
  style?: string;
  preferences?: string[];
  notes?: string;
}

interface GetClientsFilter {
  loyaltyMember?: boolean;
  search?: string;
}

export const createClient = async (input: CreateClientInput) => {
  const existingPhone = await Client.findOne({
    workspaceId: input.workspaceId,
    phone: input.phone,
  });
  if (existingPhone) {
    throw new ConflictError("A client with this phone number already exists.");
  }

  const normalizedEmail = input.email?.trim().toLowerCase() || undefined;
  if (normalizedEmail) {
    const existingEmail = await Client.findOne({
      workspaceId: input.workspaceId,
      email: normalizedEmail,
    });
    if (existingEmail) {
      throw new ConflictError("A client with this email address already exists.");
    }
  }

  return Client.create({
    workspaceId: input.workspaceId,
    name: input.name,
    phone: input.phone,
    ...(normalizedEmail ? { email: normalizedEmail } : {}),
    loyaltyMember: input.loyaltyMember ?? true,
    loyaltyPoints: 0,
    loyaltyTier: "SILVER",
    style: input.style,
    preferences: input.preferences ?? [],
    notes: input.notes,
  });
};

export const getClients = async (
  workspaceId: string,
  filters: GetClientsFilter = {}
) => {
  const filter: Record<string, unknown> = { workspaceId };

  if (filters.loyaltyMember !== undefined) {
    filter.loyaltyMember = filters.loyaltyMember;
  }
  if (filters.search) {
    filter.$or = [
      { name: { $regex: filters.search, $options: "i" } },
      { phone: { $regex: filters.search, $options: "i" } },
      { email: { $regex: filters.search, $options: "i" } },
    ];
  }

  return Client.find(filter).sort({ createdAt: -1 });
};

export const getClientById = async (workspaceId: string, clientId: string) => {
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    throw new NotFoundError("Client not found.");
  }
  const client = await Client.findOne({ _id: clientId, workspaceId });
  if (!client) throw new NotFoundError("Client not found.");
  return client;
};

export const updateClient = async (
  workspaceId: string,
  clientId: string,
  updates: UpdateClientInput
) => {
  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    throw new NotFoundError("Client not found.");
  }

  if (updates.phone) {
    const conflict = await Client.findOne({
      workspaceId,
      phone: updates.phone,
      _id: { $ne: clientId },
    });
    if (conflict) {
      throw new ConflictError("A client with this phone number already exists.");
    }
  }

  const updatePayload: Record<string, unknown> = { ...updates };
  if (updates.email !== undefined) {
    const normalizedEmail = updates.email.trim().toLowerCase();
    if (normalizedEmail) {
      const conflict = await Client.findOne({
        workspaceId,
        email: normalizedEmail,
        _id: { $ne: clientId },
      });
      if (conflict) {
        throw new ConflictError("A client with this email address already exists.");
      }
      updatePayload.email = normalizedEmail;
    } else {
      delete updatePayload.email;
    }
  }

  if (updates.loyaltyPoints !== undefined) {
    updatePayload.loyaltyTier = getLoyaltyTier(updates.loyaltyPoints);
  }

  const client = await Client.findOneAndUpdate(
    { _id: clientId, workspaceId },
    updatePayload,
    { new: true, runValidators: true }
  );

  if (!client) throw new NotFoundError("Client not found.");
  return client;
};
