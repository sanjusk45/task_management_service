const svc = require("../services/projectService");

exports.list = async (req, res) => res.json(await svc.list(req.user, req.validated.query));
exports.create = async (req, res) => res.status(201).json(await svc.create(req.user, req.validated.body));
exports.get = async (req, res) => res.json(await svc.get(req.user, req.validated.params.projectId));
exports.update = async (req, res) =>
  res.json(await svc.update(req.user, req.validated.params.projectId, req.validated.body));
exports.remove = async (req, res) => {
  await svc.remove(req.user, req.validated.params.projectId);
  res.status(204).send();
};