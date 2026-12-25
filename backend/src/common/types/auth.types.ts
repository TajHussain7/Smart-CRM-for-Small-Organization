export interface AuthPayload {
  userId: string;
  workspaceId: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

