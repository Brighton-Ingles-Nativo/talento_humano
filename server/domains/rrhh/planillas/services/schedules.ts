import { usePrisma } from '../../../../utils/prisma'
import type { Prisma } from '../../../../generated/prisma/client'
import { isoDay, type Planner, type DayOff } from '#shared/utils/schedules'

export async function loadPlanner(db: Prisma.TransactionClient, companyId: string, contractId?: string): Promise<Planner> {
  const [shifts, schedules, defaults, daysOff, contracts, areas] = await Promise.all([
    db.workShift.findMany({ where: { companyId }, orderBy: { name: 'asc' } }),
    db.workSchedule.findMany({ where: { companyId }, orderBy: { name: 'asc' } }),
    db.scheduleDefault.findMany({ where: { branch: { companyId } }, orderBy: { since: 'desc' } }),
    db.companyDayOff.findMany({ where: { companyId }, orderBy: { date: 'asc' } }),
    db.employmentContract.findMany({
      where: { id: contractId, employee: { companyId }, branch: { companyId } },
      select: {
        id: true, area: true, position: true, branchId: true, startDate: true, endDate: true,
        branch: { select: { name: true } }, employee: { select: { fullName: true } },
        assignments: { orderBy: { since: 'desc' } }, exceptions: true,
      },
      orderBy: { employee: { fullName: 'asc' } },
    }),
    db.branchArea.findMany({
      where: { branch: { companyId } }, orderBy: [{ branch: { name: 'asc' } }, { name: 'asc' }],
      select: { id: true, name: true, branchId: true, branch: { select: { name: true } } },
    }),
  ])
  return {
    areas: areas.map(a => ({ id: a.id, area: a.name, branchId: a.branchId, branch: a.branch.name })),
    daysOff: daysOff.map(d => ({ id: d.id, name: d.name, date: isoDay(d.date), kind: d.kind as DayOff['kind'] })),
    shifts, schedules, defaults: defaults.map(r => ({ ...r, since: isoDay(r.since) })),
    workers: contracts.map(c => ({
      id: c.id, name: c.employee.fullName, branchId: c.branchId, branch: c.branch.name, area: c.area, position: c.position,
      start: isoDay(c.startDate), end: c.endDate && isoDay(c.endDate),
      assignments: c.assignments.map(r => ({ since: isoDay(r.since), scheduleId: r.scheduleId })),
      exceptions: c.exceptions.map(r => ({ date: isoDay(r.date), shiftId: r.shiftId })),
    })),
  }
}

export function getPlanner(companyId: string) {
  return loadPlanner(usePrisma(), companyId)
}
