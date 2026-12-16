export function planFeatures(plan: string): Record<string, boolean> {
  const keys = ["dashboard", "students", "fees", "teachers", "studentPortal", "attendance", "payroll", "library", "timetable", "transport", "reports", "announcements", "settings"];
  const enabled = plan === "Enterprise" ? keys : plan === "Growth"
    ? ["dashboard", "students", "fees", "teachers", "studentPortal", "attendance", "timetable", "reports", "announcements", "settings"]
    : ["dashboard", "students", "fees"];
  return Object.fromEntries(keys.map(key => [key, enabled.includes(key)]));
}
