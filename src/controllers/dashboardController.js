const dashboardService = require("../services/dashboardService");

exports.member = async (req, res) => res.json(await dashboardService.member(req.user));
exports.admin = async (req, res) => res.json(await dashboardService.admin());
