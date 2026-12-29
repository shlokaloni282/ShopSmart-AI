const User = require("../models/User");

const requireAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    if (user.role !== "admin") {
      return res.status(403).json({
        message: "Admin access required.",
      });
    }

    req.user.role = "admin";
    return next();
  } catch (error) {
    console.error("Authorization error:", error.message);
    return res.status(500).json({
      message: "Authorization failed.",
    });
  }
};

module.exports = requireAdmin;
