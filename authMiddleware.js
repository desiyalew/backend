import { store } from "../data/store.js";

export function authMiddleware(req, res, next) {
  const userId = req.headers["x-user-id"];
  if (userId) {
    const user = store.users.find((u) => u.id === userId);
    if (user && user.status === "active") {
      req.user = user;
    }
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: "Authentication required or account is inactive.",
    });
  }
  next();
}
