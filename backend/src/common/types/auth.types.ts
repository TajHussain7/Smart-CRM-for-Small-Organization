export interface AuthPayload {
  userId: string;
  workspaceId: string;
  tokenVersion?: number;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

