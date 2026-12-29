process.env.JWT_SECRET = "test-jwt-secret-for-authorization-tests";

const { test, before, after, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const app = require("../server");
const User = require("../models/User");
const Product = require("../models/Product");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

afterEach(() => {
  mock.restoreAll();
});

const tokenFor = (role, id = new mongoose.Types.ObjectId().toString()) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "1h" });

test("public product listing remains accessible", async () => {
  mock.method(Product, "find", () => ({
    sort() {
      return this;
    },
    limit() {
      return Promise.resolve([]);
    },
  }));

  const response = await fetch(`${baseUrl}/api/products`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.count, 0);
  assert.deepEqual(body.products, []);
});

test("unauthenticated product creation receives 401", async () => {
  const response = await fetch(`${baseUrl}/api/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Unauthorized Product",
      price: 100,
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.message, "Authentication required.");
});

test("ordinary user product creation receives 403", async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  mock.method(User, "findById", async () => ({
    _id: userId,
    role: "user",
  }));

  const response = await fetch(`${baseUrl}/api/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("user", userId)}`,
    },
    body: JSON.stringify({
      name: "User Product",
      price: 100,
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.message, "Admin access required.");
});

test("authenticated admin can create a product", async () => {
  const adminId = new mongoose.Types.ObjectId().toString();
  mock.method(User, "findById", async () => ({
    _id: adminId,
    role: "admin",
  }));
  mock.method(Product, "create", async (product) => ({
    _id: new mongoose.Types.ObjectId().toString(),
    ...product,
  }));

  const response = await fetch(`${baseUrl}/api/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("admin", adminId)}`,
    },
    body: JSON.stringify({
      name: "Admin Product",
      brand: "ShopSmart",
      category: "Electronics",
      price: 799,
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.message, "Product added successfully");
  assert.equal(body.product.name, "Admin Product");
});

test("malformed JSON receives a consistent JSON 400 response", async () => {
  const response = await fetch(`${baseUrl}/api/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("admin")}`,
    },
    body: "{invalid",
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.message, "Malformed JSON request body.");
});
