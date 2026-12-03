const taskService = require("../services/taskService");

exports.list = async (req, res) =>
  res.json(await taskService.list(req.user, req.validated.params.projectId, req.validated.query));

exports.listAll = async (req, res) => res.json(await taskService.listAll(req.user, req.validated.query));

exports.create = async (req, res) =>
  res.status(201).json(await taskService.create(req.user, req.validated.params.projectId, req.validated.body));

exports.get = async (req, res) => {
  const { projectId, taskId } = req.validated.params;
  res.json(await taskService.get(req.user, projectId, taskId));
};

exports.update = async (req, res) => {
  const { projectId, taskId } = req.validated.params;
  res.json(await taskService.update(req.user, projectId, taskId, req.validated.body));
};

exports.remove = async (req, res) => {
  const { projectId, taskId } = req.validated.params;
  await taskService.remove(req.user, projectId, taskId);
  res.status(204).send();
};