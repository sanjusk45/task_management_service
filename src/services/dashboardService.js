const repo = require("../repositories/dashboardRepository");

const LIST_SIZE = 5;
const PROGRESS_SIZE = 6;
const TREND_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

// Tasks created and completed per day (UTC) for the last `days` days, oldest first. Pure.
// "Completed" uses updated_at of DONE tasks: the last change of a done task is when it was finished.
function buildTrend(rows, now, days = TREND_DAYS) {
  const out = [];
  const index = {};
  for (let i = days - 1; i >= 0; i--) {
    const date = dayKey(now.getTime() - i * DAY_MS);
    index[date] = out.length;
    out.push({ date, created: 0, completed: 0 });
  }
  for (const r of rows) {
    const c = index[dayKey(r.created_at)];
    if (c !== undefined) out[c].created += 1;
    if (r.status === "DONE") {
      const d = index[dayKey(r.updated_at)];
      if (d !== undefined) out[d].completed += 1;
    }
  }
  return out;
}

const emptyByStatus = () => ({ TODO: 0, IN_PROGRESS: 0, DONE: 0 });

// Turns groupBy rows into the summary cards. Pure: exported for unit tests.
function buildSummary(statusGroups, overdue) {
  const byStatus = emptyByStatus();
  for (const g of statusGroups) byStatus[g.status] = g._count._all;
  const total = byStatus.TODO + byStatus.IN_PROGRESS + byStatus.DONE;
  return { total, completed: byStatus.DONE, pending: total - byStatus.DONE, overdue, byStatus };
}

// { [project_id]: { total, done } } from groupBy rows of (project_id, status). Pure.
function countsPerProject(groups) {
  const out = {};
  for (const g of groups) {
    const c = (out[g.project_id] ??= { total: 0, done: 0 });
    c.total += g._count._all;
    if (g.status === "DONE") c.done += g._count._all;
  }
  return out;
}

const withProjectName = ({ project, ...task }) => ({ ...task, project_name: project.name });

// Everything both dashboards show, for the tasks in `taskWhere` and projects in `projectWhere`.
async function buildDashboard(taskWhere, projectWhere, now) {
  const since = new Date(now.getTime() - (TREND_DAYS - 1) * DAY_MS);
  since.setUTCHours(0, 0, 0, 0);
  const [statusGroups, overdue, overdueTasks, upcoming, projectsTotal, projects, perProject, activity] = await Promise.all([
    repo.countByStatus(taskWhere),
    repo.countOverdue(taskWhere, now),
    repo.overdueTasks(taskWhere, now, LIST_SIZE),
    repo.upcomingTasks(taskWhere, now, LIST_SIZE),
    repo.countProjects(projectWhere),
    repo.recentProjects(projectWhere, PROGRESS_SIZE),
    repo.countByProjectAndStatus(taskWhere),
    repo.recentActivity(taskWhere, since),
  ]);
  const counts = countsPerProject(perProject);
  return {
    summary: buildSummary(statusGroups, overdue),
    projectsTotal,
    overdueTasks: overdueTasks.map(withProjectName),
    upcoming: upcoming.map(withProjectName),
    progress: projects.map((p) => ({
      project_id: p.id,
      name: p.name,
      total: counts[p.id]?.total ?? 0,
      done: counts[p.id]?.done ?? 0,
    })),
    trend: buildTrend(activity, now),
  };
}

// Member: only the projects they own, and the tasks inside them.
async function member(user, now = new Date()) {
  return buildDashboard({ project: { owner_id: user.id } }, { owner_id: user.id }, now);
}

// Per-user workload for the admin view. Pure: exported for unit tests.
function buildMemberStats(users, projectOwners, perProjectCounts, overdueByProject = {}) {
  const ownerOf = Object.fromEntries(projectOwners.map((p) => [p.id, p.owner_id]));
  const stats = Object.fromEntries(
    users.map((u) => [u.id, { ...u, projects: 0, tasks: 0, completed: 0, overdue: 0 }])
  );
  for (const p of projectOwners) if (stats[p.owner_id]) stats[p.owner_id].projects += 1;
  for (const [projectId, c] of Object.entries(perProjectCounts)) {
    const s = stats[ownerOf[projectId]];
    if (!s) continue;
    s.tasks += c.total;
    s.completed += c.done;
    s.overdue += overdueByProject[projectId] ?? 0;
  }
  return Object.values(stats).sort((a, b) => b.tasks - a.tasks || a.name.localeCompare(b.name));
}

// Admin: every project and task in the organization, plus users and their workload.
async function admin(now = new Date()) {
  const [base, roleGroups, users, owners, perProject, overdueGroups] = await Promise.all([
    buildDashboard({}, {}, now),
    repo.countUsersByRole(),
    repo.allUsers(),
    repo.allProjectOwners(),
    repo.countByProjectAndStatus({}),
    repo.countByProjectAndStatus({ status: { not: "DONE" }, due_date: { lt: now } }),
  ]);

  const usersByRole = { ADMIN: 0, MEMBER: 0 };
  for (const g of roleGroups) usersByRole[g.role] = g._count._all;

  const overdueByProject = {};
  for (const g of overdueGroups) overdueByProject[g.project_id] = (overdueByProject[g.project_id] ?? 0) + g._count._all;

  return {
    ...base,
    users: { total: usersByRole.ADMIN + usersByRole.MEMBER, admins: usersByRole.ADMIN, members: usersByRole.MEMBER },
    members: buildMemberStats(users, owners, countsPerProject(perProject), overdueByProject),
  };
}

module.exports = { buildSummary, buildTrend, countsPerProject, buildMemberStats, member, admin };
