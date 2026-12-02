const authService = require("../services/authService");

exports.signup = async (req, res) => res.status(201).json(await authService.signup(req.validated.body));
exports.login = async (req, res) => res.json(await authService.login(req.validated.body));
exports.me = async (req, res) => res.json({ user: await authService.me(req.user.id) });