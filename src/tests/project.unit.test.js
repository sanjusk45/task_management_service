jest.mock("../repositories/projectRepository");

const projects = require("../repositories/projectRepository");
const projectService = require("../services/projectService");

const member = { id: 1, role: "MEMBER" };
const admin = { id: 99, role: "ADMIN" };

beforeEach(() => jest.resetAllMocks());

describe("projectService.getAccessibleProject", () => {
  test("owner can access their project", async () => {
    projects.findById.mockResolvedValue({ id: 5, owner_id: 1 });
    await expect(projectService.getAccessibleProject(member, 5)).resolves.toMatchObject({ id: 5 });
  });

  test("another member gets 404 (not 403) so ids cannot be probed", async () => {
    projects.findById.mockResolvedValue({ id: 5, owner_id: 2 });
    await expect(projectService.getAccessibleProject(member, 5)).rejects.toMatchObject({ status: 404 });
  });

  test("admin can access any project", async () => {
    projects.findById.mockResolvedValue({ id: 5, owner_id: 2 });
    await expect(projectService.getAccessibleProject(admin, 5)).resolves.toMatchObject({ id: 5 });
  });

  test("missing project gives 404", async () => {
    projects.findById.mockResolvedValue(null);
    await expect(projectService.getAccessibleProject(member, 123)).rejects.toMatchObject({ status: 404 });
  });
});

describe("projectService.list", () => {
  test("member list is scoped to owner and builds pagination meta", async () => {
    projects.list.mockResolvedValue({ items: [{ id: 1 }], total: 25 });
    const res = await projectService.list(member, { page: 2, limit: 10, search: "web" });

    expect(projects.list).toHaveBeenCalledWith(
      { owner_id: 1, name: { contains: "web", mode: "insensitive" } },
      { skip: 10, take: 10 }
    );
    expect(res.meta).toEqual({ page: 2, limit: 10, total: 25, totalPages: 3 });
  });

  test("admin list has no owner filter", async () => {
    projects.list.mockResolvedValue({ items: [], total: 0 });
    await projectService.list(admin, { page: 1, limit: 10 });
    expect(projects.list).toHaveBeenCalledWith({}, { skip: 0, take: 10 });
  });
});

describe("projectService.create / remove", () => {
  test("create sets the owner from the logged-in user", async () => {
    projects.create.mockImplementation(async (d) => ({ id: 1, ...d }));
    const res = await projectService.create(member, { name: "P" });
    expect(res).toMatchObject({ name: "P", owner_id: 1, description: null });
  });

  test("remove does not delete someone else's project", async () => {
    projects.findById.mockResolvedValue({ id: 5, owner_id: 2 });
    await expect(projectService.remove(member, 5)).rejects.toMatchObject({ status: 404 });
    expect(projects.remove).not.toHaveBeenCalled();
  });
});