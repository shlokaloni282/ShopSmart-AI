const express = require("express");

const {
  getProducts,
  getProductById,
  createProduct,
} = require("../controllers/productController");
const authMiddleware = require("../middleware/auth");
const requireAdmin = require("../middleware/admin");

const router = express.Router();

router.get("/", getProducts);
router.get("/:id", getProductById);
router.post("/", authMiddleware, requireAdmin, createProduct);

module.exports = router;
