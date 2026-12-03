jest.mock("../repositories/taskRepository");
jest.mock("../repositories/projectRepository");
jest.mock("../repositories/userRepository");

const tasks = require("../repositories/taskRepository");
const projects = require("../repositories/projectRepository");
const users = require("../repositories/userRepository");
const taskService = require("../services/taskService");
const taskValidator = require("../validators/task");

const me = { id: 1, role: "MEMBER" };

beforeEach(() => {
  jest.resetAllMocks();
  projects.findById.mockResolvedValue({ id: 5, owner_id: 1 });
});

describe("buildTaskFilter", () => {
  test("combines status, priority, due range and title search", () => {
    const from = new Date("2026-01-01");
    const to = new Date("2026-02-01");
    expect(
      taskService.buildTaskFilter(7, { status: "TODO", priority: "HIGH", due_from: from, due_to: to, search: "bug" })
    ).toEqual({
      project_id: 7,
      status: "TODO",
      priority: "HIGH",
      due_date: { gte: from, lte: to },
      title: { contains: "bug", mode: "insensitive" },
    });
  });

  test("with no filters it only scopes to the project", () => {
    expect(taskService.buildTaskFilter(3, {})).toEqual({ project_id: 3 });
  });
});

describe("buildAllTasksFilter", () => {
  test("a member is scoped to projects they own", () => {
    expect(taskService.buildAllTasksFilter(me, { status: "DONE" })).toEqual({
      project: { owner_id: 1 },
      status: "DONE",
    });
  });

  test("an admin is not scoped, and project_id narrows to one project", () => {
    expect(taskService.buildAllTasksFilter({ id: 9, role: "ADMIN" }, { project_id: 4 })).toEqual({ project_id: 4 });
  });

  test("listAll returns pagination meta and asks for the project name", async () => {
    tasks.list.mockResolvedValue({ items: [{ id: 1 }], total: 11 });
    const res = await taskService.listAll(me, { page: 2, limit: 5 });
    expect(res.meta).toEqual({ page: 2, limit: 5, total: 11, totalPages: 3 });
    expect(tasks.list).toHaveBeenCalledWith(
      { project: { owner_id: 1 } },
      { skip: 5, take: 5, include: { project: { select: { id: true, name: true } } } }
    );
  });
});

describe("taskService access rules", () => {
  test("task of someone else's project is 404 and never queried", async () => {
    projects.findById.mockResolvedValue({ id: 5, owner_id: 99 });
    await expect(taskService.get(me, 5, 10)).rejects.toMatchObject({ status: 404 });
    expect(tasks.findById).not.toHaveBeenCalled();
  });

  test("task that belongs to a different project is 404", async () => {
    tasks.findById.mockResolvedValue({ id: 10, project_id: 6 });
    await expect(taskService.get(me, 5, 10)).rejects.toMatchObject({ status: 404 });
  });

  test("create rejects an assigned_to user that does not exist (400)", async () => {
    users.findById.mockResolvedValue(null);
    await expect(
      taskService.create(me, 5, { title: "T", status: "TODO", priority: "LOW", assigned_to: 42 })
    ).rejects.toMatchObject({ status: 400 });
    expect(tasks.create).not.toHaveBeenCalled();
  });

  test("list returns pagination meta", async () => {
    tasks.list.mockResolvedValue({ items: [{ id: 1 }], total: 11 });
    const res = await taskService.list(me, 5, { page: 2, limit: 5 });
    expect(tasks.list).toHaveBeenCalledWith({ project_id: 5 }, { skip: 5, take: 5 });
    expect(res.meta).toEqual({ page: 2, limit: 5, total: 11, totalPages: 3 });
  });
});

describe("task validators", () => {
  test("create applies defaults for status and priority", () => {
    const out = taskValidator.create.parse({ title: "  Fix bug " });
    expect(out).toMatchObject({ title: "Fix bug", status: "TODO", priority: "MEDIUM" });
  });

  test("create rejects bad enum and bad date", () => {
    const r = taskValidator.create.safeParse({ title: "x", priority: "URGENT", due_date: "not-a-date" });
    expect(r.success).toBe(false);
    expect(r.error.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["priority", "due_date"]));
  });

  test("update needs at least one field and does not apply defaults", () => {
    expect(taskValidator.update.safeParse({}).success).toBe(false);
    expect(taskValidator.update.parse({ status: "DONE" })).toEqual({ status: "DONE" });
  });

  test("list rejects due_from after due_to", () => {
    const r = taskValidator.list.safeParse({ due_from: "2026-05-01", due_to: "2026-01-01" });
    expect(r.success).toBe(false);
  });
});