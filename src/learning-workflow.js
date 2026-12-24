/**
 * Read-only join layer for the local-first coaching workflow.
 * It never mutates or silently repairs a source store. Missing references are
 * surfaced so the UI can distinguish an unavailable source from no evidence.
 */

function list(value) { return Array.isArray(value) ? value : []; }
function unique(values) { return [...new Set(values.filter((value) => typeof value === "string" && value.trim()))]; }
function byNewest(left, right) { return Date.parse(right.createdAt ?? 0) - Date.parse(left.createdAt ?? 0); }

export const ACADEMY_TRACK_TO_DEVELOPMENT_FOCUS = Object.freeze({
  fundamentals: "review-habits",
  "game-sense": "attention",
  "spacing-positioning": "attention",
  "movement-recovery": "preparation",
  "tournament-iq": "preparation",
  "mental-performance": "rest-reset"
});

export function buildLearningWorkflowSnapshot({
  academyStore = {}, playerDevelopmentStore = {}, practiceCycleStore = {}, matchReports = []
} = {}) {
  const assignments = list(academyStore.assignments);
  const goals = list(playerDevelopmentStore.goals);
  const entries = list(playerDevelopmentStore.entries);
  const cycles = list(practiceCycleStore.cycles);
  const reports = list(matchReports);
  const reportIds = new Set(reports.map((item) => item.id).filter(Boolean));
  const assignmentIds = new Set(assignments.map((item) => item.id).filter(Boolean));
  const goalIds = new Set(goals.map((item) => item.id).filter(Boolean));
  const cycleIds = new Set(cycles.map((item) => item.id).filter(Boolean));

  const workflows = assignments.map((assignment) => {
    const linkedGoal = goals.find((goal) => goal.id === assignment.developmentGoalId)
      ?? goals.find((goal) => goal.academyAssignmentId === assignment.id)
      ?? null;
    const linkedCycles = cycles.filter((cycle) => cycle.academyAssignmentId === assignment.id
      || list(assignment.practiceCycleIds).includes(cycle.id));
    const linkedCycleIds = new Set(linkedCycles.map((cycle) => cycle.id));
    const linkedEntries = entries.filter((entry) => entry.academyAssignmentId === assignment.id
      || linkedCycleIds.has(entry.practiceCycleId)
      || list(assignment.sourceEntryIds).includes(entry.id));
    const linkedReportIds = unique(assignment.sourceReportIds);
    const missingReportIds = linkedReportIds.filter((id) => !reportIds.has(id));
    const resolvedEntryIds = unique(assignment.sourceEntryIds).filter((id) => entries.some((entry) => entry.id === id));
    const missingEntryIds = unique(assignment.sourceEntryIds).filter((id) => !resolvedEntryIds.includes(id));
    return {
      assignment,
      developmentGoal: linkedGoal,
      practiceCycles: [...linkedCycles].sort(byNewest),
      journalEntries: [...linkedEntries].sort(byNewest),
      linkedReportIds,
      resolvedReportCount: linkedReportIds.length - missingReportIds.length,
      missingReportIds,
      resolvedEntryIds,
      missingEntryIds,
      activeCycleCount: linkedCycles.filter((cycle) => cycle.status === "active").length,
      completedCycleCount: linkedCycles.filter((cycle) => cycle.status === "completed").length
    };
  }).sort((left, right) => byNewest(left.assignment, right.assignment));

  const orphanedGoalLinks = goals.filter((goal) => goal.academyAssignmentId && !assignmentIds.has(goal.academyAssignmentId));
  const orphanedEntryLinks = entries.filter((entry) => (
    (entry.academyAssignmentId && !assignmentIds.has(entry.academyAssignmentId))
    || (entry.practiceCycleId && !cycleIds.has(entry.practiceCycleId))
    || (entry.goalId && !goalIds.has(entry.goalId))
  ));
  const orphanedCycleLinks = cycles.filter((cycle) => (
    (cycle.academyAssignmentId && !assignmentIds.has(cycle.academyAssignmentId))
    || (cycle.developmentGoalId && !goalIds.has(cycle.developmentGoalId))
  ));

  const linkedEntries = entries.filter((entry) => entry.academyAssignmentId || entry.practiceCycleId || entry.sourceReportIds?.length);
  const linkedCycles = cycles.filter((cycle) => cycle.academyAssignmentId || cycle.developmentGoalId || cycle.sourceReportIds?.length);
  const linkedGoals = goals.filter((goal) => goal.academyAssignmentId || goal.practiceCycleIds?.length || goal.sourceReportIds?.length);
  const allLinkedReportIds = unique([
    ...assignments.flatMap((item) => item.sourceReportIds ?? []),
    ...entries.flatMap((item) => item.sourceReportIds ?? []),
    ...cycles.flatMap((item) => item.sourceReportIds ?? [])
  ]);
  const missingLinkedReportIds = allLinkedReportIds.filter((id) => !reportIds.has(id));
  const recentActivity = [
    ...assignments.map((item) => ({ id: `assignment:${item.id}`, kind: "ASSIGNMENT", title: item.title, createdAt: item.createdAt, detail: item.status === "completed" ? "Assignment completed" : "Assignment active" })),
    ...linkedCycles.map((item) => ({ id: `cycle:${item.id}`, kind: "PRACTICE CYCLE", title: item.title, createdAt: item.completedAt || item.createdAt, detail: `${item.sessions?.length ?? 0} session(s) · ${item.status}` })),
    ...linkedEntries.map((item) => ({ id: `entry:${item.id}`, kind: "REFLECTION", title: item.intention || "Linked session reflection", createdAt: item.createdAt, detail: `${item.actualMinutes} min · ${item.sourceReportIds?.length ?? 0} source report(s)` }))
  ].sort(byNewest).slice(0, 8);

  const summary = {
    assignments: assignments.length,
    activeAssignments: assignments.filter((item) => item.status === "active").length,
    linkedGoals: linkedGoals.length,
    linkedCycles: linkedCycles.length,
    activeCycles: linkedCycles.filter((item) => item.status === "active").length,
    linkedReflections: linkedEntries.length,
    linkedSourceReports: allLinkedReportIds.length,
    unresolvedReportReferences: missingLinkedReportIds.length,
    orphanedReferences: orphanedGoalLinks.length + orphanedEntryLinks.length + orphanedCycleLinks.length
  };

  return {
    summary,
    workflows,
    recentActivity,
    integrity: {
      orphanedGoalLinks: orphanedGoalLinks.map((item) => item.id),
      orphanedEntryLinks: orphanedEntryLinks.map((item) => item.id),
      orphanedCycleLinks: orphanedCycleLinks.map((item) => item.id),
      missingReportIds: missingLinkedReportIds
    }
  };
}
