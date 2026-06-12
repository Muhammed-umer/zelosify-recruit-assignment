import { Response } from "express";
import { AuthenticatedRequest } from "../../../types/common.js";
import asyncHandler from "../../../utils/handler/asyncHandler.js";
import { getAdminToken } from "../../../utils/keycloak/getAdminToken.js";
import { getClientSecret } from "../../../config/keycloak/keycloak.js";
import axios from "axios";
import jwt from "jsonwebtoken";

export const logout = asyncHandler(
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const accessToken =
        req.cookies.access_token || req.headers.authorization?.split(" ")[1];
      const refreshToken = req.cookies.refresh_token;

      console.log("[Logout] Initiating logout flow...");

      let isKeycloak = false;
      if (accessToken) {
        try {
          const decoded = jwt.decode(accessToken) as jwt.JwtPayload;
          if (decoded && decoded.iss && decoded.iss.includes("/realms/")) {
            isKeycloak = true;
          }
        } catch (err) {
          console.warn("[Logout] Failed to decode access token:", err);
        }
      }

      // If we have a refresh token and it's Keycloak, attempt session invalidation
      if (isKeycloak && refreshToken) {
        try {
          const adminToken = await getAdminToken();
          const clientSecret = await getClientSecret(adminToken);
          if (clientSecret) {
            await axios.post(
              `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/logout`,
              new URLSearchParams({
                client_id: process.env.KEYCLOAK_CLIENT_ID!,
                client_secret: clientSecret,
                refresh_token: refreshToken,
              }),
              { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
            );
            console.log("[Logout] Keycloak session invalidated successfully.");
          }
        } catch (error: any) {
          // Log keycloak failure but do NOT block local cookie clearing
          console.warn(
            "[Logout] Keycloak session invalidation failed (likely already expired):",
            error.response?.data || error.message
          );
        }
      }

      // Always clear cookies securely
      res.clearCookie("access_token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
      });
      res.clearCookie("refresh_token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
      });

      console.log("[Logout] Cookies cleared successfully.");
      res.status(200).json({ message: "Logged out successfully" });
      return;
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ message: "Error logging out" });
      return;
    }
  }
);
