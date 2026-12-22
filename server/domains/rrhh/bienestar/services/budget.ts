import type { ActivityBudget } from '../types/budget'

export function activityBalance(activity: ActivityBudget) {
  const spent = activity.entries.reduce((total, entry) => total + (entry.amount ?? 0), 0)
  return { spent, balance: activity.budget - spent }
}
