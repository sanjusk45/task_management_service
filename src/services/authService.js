const bcrypt = require("bcryptjs");
const ApiError = require("../utils/ApiError");
const { signToken } = require("../utils/jwt");
const users = require("../repositories/userRepository");

const toSafe = ({ password_hash, ...rest }) => rest;

async function signup({ name, email, password }) {
  if (await users.findByEmail(email)) throw ApiError.conflict("Email already registered");
  const password_hash = await bcrypt.hash(password, 10);
  const user = await users.create({ name, email, password_hash });
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await users.findByEmail(email);
  // Same message for unknown email and wrong password: avoids user enumeration.
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw ApiError.unauthorized("Invalid email or password");
  return { user: toSafe(user), token: signToken(user) };
}

async function me(userId) {
  const user = await users.findById(userId);
  if (!user) throw ApiError.unauthorized("User no longer exists");
  return user;
}

module.exports = { signup, login, me };