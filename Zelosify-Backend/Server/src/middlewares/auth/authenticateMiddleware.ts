import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import prisma from "../../config/prisma/prisma.js";
import axios from "axios";
import { getKeycloakClientSecret } from "../../utils/keycloak/getKeycloakClientSecret.js";

const KEYCLOAK_URL = process.env.KEYCLOAK_URL || "http://localhost:8080/auth";
const REALM_NAME = process.env.KEYCLOAK_REALM || "Zelosify";

const keycloakJwksClient = jwksClient({
  jwksUri: `${KEYCLOAK_URL}/realms/${REALM_NAME}/protocol/openid-connect/certs`,
  cache: true,
  cacheMaxAge: 86400000, // 24 hours
  rateLimit: true,
  jwksRequestsPerMinute: 10,
});

// ✅ Extend Express Request to Include User Property
declare module "express-serve-static-core" {
  interface Request {
    user?: any;
  }
}

// Cache for user data
const userCache = new Map();
const USER_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Helper to retrieve user from DB or cache
const getUserFromSub = async (sub: string) => {
  const cachedUser = userCache.get(sub);
  if (cachedUser && cachedUser.timestamp > Date.now() - USER_CACHE_TTL) {
    return cachedUser.data;
  }

  const user = await prisma.user.findUnique({
    where: { externalId: sub },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      department: true,
      provider: true,
      tenant: {
        select: {
          tenantId: true,
          companyName: true,
        },
      },
    },
  });

  if (user) {
    userCache.set(sub, {
      data: user,
      timestamp: Date.now(),
    });
  }

  return user;
};

// 🔹 Middleware: Authenticate User & Refresh Token If Expired
export const authenticateUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token =
      req.headers.authorization?.split(" ")[1] || req.cookies.access_token;

    if (!token) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || !decoded.payload) {
      res.status(401).json({ message: "Invalid token format" });
      return;
    }

    // Verify token
    try {
      const key = await keycloakJwksClient.getSigningKey(decoded.header.kid);
      const signingKey = key.getPublicKey();

      const verified = jwt.verify(token, signingKey, {
        algorithms: ["RS256"],
        issuer: `${KEYCLOAK_URL}/realms/${REALM_NAME}`,
      }) as jwt.JwtPayload;

      if (!verified || typeof verified !== "object") {
        throw new Error("Token verification failed");
      }

      const user = await getUserFromSub(verified.sub!);
      if (!user) {
        console.log(`❌ User not found: ${verified.sub}`);
        res.status(401).json({ message: "User not found" });
        return;
      }

      console.log("Authenticate Middleware Passed ✅ : ", user);
      req.user = user;
      next();
    } catch (error) {
      console.error("Token verification failed, attempting on-the-fly refresh:", error);

      const refreshToken = req.cookies.refresh_token;
      if (!refreshToken) {
        res.status(401).json({ message: "Invalid or expired token" });
        return;
      }

      try {
        console.log("🔹 Attempting Keycloak token refresh...");
        const clientSecret = await getKeycloakClientSecret();
        const tokenResponse = await axios.post(
          `${KEYCLOAK_URL}/realms/${REALM_NAME}/protocol/openid-connect/token`,
          new URLSearchParams({
            grant_type: "refresh_token",
            client_id: process.env.KEYCLOAK_CLIENT_ID!,
            client_secret: clientSecret,
            refresh_token: refreshToken,
          }),
          { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        );

        const newAccessToken = tokenResponse.data.access_token;
        const newRefreshToken = tokenResponse.data.refresh_token;

        // Set the updated tokens in response cookies
        res.cookie("access_token", newAccessToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "strict",
          maxAge: 4 * 3600 * 1000, // 4 hours
          path: "/",
        });

        res.cookie("refresh_token", newRefreshToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "strict",
          maxAge: 24 * 60 * 60 * 1000, // 24 hours
          path: "/",
        });

        // Update the request object so downstream middleware/handlers use the new token!
        req.cookies.access_token = newAccessToken;
        req.cookies.refresh_token = newRefreshToken;
        if (req.headers.authorization) {
          req.headers.authorization = `Bearer ${newAccessToken}`;
        }

        // Verify the new access token
        const newDecoded = jwt.decode(newAccessToken, { complete: true });
        if (!newDecoded || !newDecoded.payload) {
          res.status(401).json({ message: "Invalid refreshed token format" });
          return;
        }

        const newKey = await keycloakJwksClient.getSigningKey(newDecoded.header.kid);
        const newSigningKey = newKey.getPublicKey();

        const verifiedNew = jwt.verify(newAccessToken, newSigningKey, {
          algorithms: ["RS256"],
          issuer: `${KEYCLOAK_URL}/realms/${REALM_NAME}`,
        }) as jwt.JwtPayload;

        if (!verifiedNew || typeof verifiedNew !== "object") {
          res.status(401).json({ message: "Refreshed token verification failed" });
          return;
        }

        const user = await getUserFromSub(verifiedNew.sub!);
        if (!user) {
          console.log(`❌ User not found after token refresh: ${verifiedNew.sub}`);
          res.status(401).json({ message: "User not found" });
          return;
        }

        // Optionally update the tokens in the database
        await prisma.user.update({
          where: { id: user.id },
          data: {
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
          },
        });

        console.log("Authenticate Middleware (Refreshed) Passed ✅ : ", user);
        req.user = user;
        next();
      } catch (refreshError: any) {
        console.error(
          "❌ Token refresh failed:",
          refreshError.response?.data || refreshError.message
        );
        res.status(401).json({ message: "Session expired, please log in again" });
        return;
      }
    }
  } catch (error) {
    console.error("Authentication error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

