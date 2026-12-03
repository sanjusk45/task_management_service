jest.mock("../repositories/dashboardRepository");

const repo = require("../repositories/dashboardRepository");
const svc = require("../services/dashboardService");

const g = (status, n, project_id) => ({ status, project_id, _count: { _all: n } });

describe("buildSummary", () => {
  test("fills missing statuses with 0 and derives completed / pending", () => {
    expect(svc.buildSummary([g("TODO", 3), g("DONE", 2)], 1)).toEqual({
      total: 5,
      completed: 2,
      pending: 3,
      overdue: 1,
      byStatus: { TODO: 3, IN_PROGRESS: 0, DONE: 2 },
    });
  });

  test("empty input gives zeros", () => {
    expect(svc.buildSummary([], 0)).toMatchObject({ total: 0, completed: 0, pending: 0 });
  });
});

describe("buildMemberStats", () => {
  test("adds up projects, tasks, completed and overdue per owner", () => {
    const users = [
      { id: 1, name: "Alice" },
      { id: 2, name: "Bob" },
    ];
    const owners = [
      { id: 10, owner_id: 1 },
      { id: 11, owner_id: 1 },
      { id: 12, owner_id: 2 },
    ];
    const counts = svc.countsPerProject([g("DONE", 2, 10), g("TODO", 1, 10), g("TODO", 4, 11), g("DONE", 1, 12)]);
    const stats = svc.buildMemberStats(users, owners, counts, { 11: 2 });
    expect(stats).toEqual([
      { id: 1, name: "Alice", projects: 2, tasks: 7, completed: 2, overdue: 2 },
      { id: 2, name: "Bob", projects: 1, tasks: 1, completed: 1, overdue: 0 },
    ]);
  });
});

describe("buildTrend", () => {
  test("counts created and completed per day, oldest first, ignoring older rows", () => {
    const now = new Date("2026-03-10T12:00:00Z");
    const trend = svc.buildTrend(
      [
        { created_at: "2026-03-10T08:00:00Z", updated_at: "2026-03-10T09:00:00Z", status: "DONE" },
        { created_at: "2026-03-08T08:00:00Z", updated_at: "2026-03-10T10:00:00Z", status: "DONE" },
        { created_at: "2026-03-09T08:00:00Z", updated_at: "2026-03-09T08:00:00Z", status: "TODO" },
        { created_at: "2026-01-01T08:00:00Z", updated_at: "2026-01-01T08:00:00Z", status: "DONE" },
      ],
      now,
      3
    );
    expect(trend).toEqual([
      { date: "2026-03-08", created: 1, completed: 0 },
      { date: "2026-03-09", created: 1, completed: 0 },
      { date: "2026-03-10", created: 1, completed: 2 },
    ]);
  });
});

describe("member dashboard scope", () => {
  test("only queries the user's own projects", async () => {
    repo.countByStatus.mockResolvedValue([]);
    repo.countOverdue.mockResolvedValue(0);
    repo.overdueTasks.mockResolvedValue([]);
    repo.upcomingTasks.mockResolvedValue([{ id: 1, title: "t", project: { id: 3, name: "P" } }]);
    repo.countProjects.mockResolvedValue(1);
    repo.recentProjects.mockResolvedValue([{ id: 3, name: "P", owner_id: 7 }]);
    repo.countByProjectAndStatus.mockResolvedValue([]);
    repo.recentActivity.mockResolvedValue([]);

    const res = await svc.member({ id: 7, role: "MEMBER" });

    expect(repo.countByStatus).toHaveBeenCalledWith({ project: { owner_id: 7 } });
    expect(repo.countProjects).toHaveBeenCalledWith({ owner_id: 7 });
    expect(res.upcoming[0]).toEqual({ id: 1, title: "t", project_name: "P" });
    expect(res.progress).toEqual([{ project_id: 3, name: "P", total: 0, done: 0 }]);
    expect(res.trend).toHaveLength(14);
  });
});
