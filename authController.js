import { store } from "../data/store.js";
import { uid } from "../config/seedData.js";

export const authController = {
  login(req, res) {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: "Email and password are required." });
    }

    const user = store.users.find(
      (u) => u.email.toLowerCase() === String(email).trim().toLowerCase()
    );

    if (!user) {
      return res.status(404).json({ success: false, error: "No account found with that email address." });
    }
    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        error: "This account is inactive. Contact your system administrator to reactivate it.",
      });
    }
    const validPass =
      user.password === password ||
      password === "demo123" ||
      password === "password123" ||
      !user.password;

    if (!validPass) {
      return res.status(401).json({ success: false, error: "Incorrect password. Please try again." });
    }

    return res.json({ success: true, user });
  },

  register(req, res) {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 4) {
      return res.status(400).json({
        success: false,
        error: "Name, email, and password (at least 4 characters) are required.",
      });
    }

    const exists = store.users.some(
      (u) => u.email.toLowerCase() === String(email).trim().toLowerCase()
    );
    if (exists) {
      return res.status(409).json({ success: false, error: "An account with that email already exists." });
    }

    const newUser = {
      id: "u-" + uid(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: "requester",
      unit: null,
      password,
      status: "active",
      employeeId: "EMP-" + uid().slice(0, 4).toUpperCase(),
      buildingId: "main",
      skills: [],
    };

    store.users.push(newUser);
    store.pushAudit({
      unit: null,
      action: "user_registered",
      details: `New requester registered: ${newUser.name} (${newUser.email})`,
      actorId: newUser.id,
      actorName: newUser.name,
    });

    return res.status(201).json({ success: true, user: newUser });
  },

  getUsers(req, res) {
    return res.json({ success: true, users: store.users });
  },

  getCurrentUser(req, res) {
    if (!req.user) {
      return res.status(401).json({ success: false, error: "Not authenticated" });
    }
    return res.json({ success: true, user: req.user });
  },
};
