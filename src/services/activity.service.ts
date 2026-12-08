import { and, count, desc, eq, gte, lt, type SQL } from "drizzle-orm"
import { db, type Db } from "@/db"
import { activity, attendance, childrenCentre, enrollment, staff } from "@/db/schema"
import { member, user } from "@/db/schema/auth.schema"
import { BadRequestError, ForbiddenError, NotFoundError } from "@/common/errors"
import type { Activity, ChildActivity, PaginationServiceResponse } from "@/common/types"
import type { CreateActivitySchema, FindActivitiesSchema, FindChildActivitiesSchema, UpdateActivitySchema } from "@/api/routes/activity"
import { activitySelect, childrenCentreSelect } from "./columns"
import { updateActivityDetailsSchemas, updateNapDetailsSchema } from "@/api/routes/activity/activity.request"

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

export type CreateActivity = DistributiveOmit<CreateActivitySchema, "childId"> & {
  attendanceId: string
  attendanceDate: Date
  staffId: string
}

export type UpdateActivity = UpdateActivitySchema & {
  attendanceDate: Date
}

export type FindActivities = FindActivitiesSchema & {
  childrenCentreId: string
}


export type FindChildActivities = FindChildActivitiesSchema & {
  childId: string
}

export class ActivityService {
  constructor(private db: Db) {
  }

  private select() {
    return this.db.select(activitySelect)
      .from(activity)
      .innerJoin(attendance, eq(attendance.id, activity.attendanceId))
      .innerJoin(enrollment, eq(enrollment.id, attendance.enrollmentId))
      .innerJoin(staff, eq(staff.id, activity.staffId))
      .innerJoin(member, eq(member.id, staff.memberId))
      .innerJoin(user, eq(user.id, member.userId))
  }

  private childSelect() {
    return this.db.select({ ...activitySelect, childrenCentre: childrenCentreSelect })
      .from(activity)
      .innerJoin(attendance, eq(attendance.id, activity.attendanceId))
      .innerJoin(enrollment, eq(enrollment.id, attendance.enrollmentId))
      .innerJoin(childrenCentre, eq(childrenCentre.id, enrollment.childrenCentreId))
      .innerJoin(staff, eq(staff.id, activity.staffId))
      .innerJoin(member, eq(member.id, staff.memberId))
      .innerJoin(user, eq(user.id, member.userId))
  }

  private filters({ childrenCentreId, attendanceId, childId, type, date }: Pick<FindActivities, "attendanceId" | "childId" | "type" | "date"> & { childrenCentreId?: string | undefined }) {
    const filters: SQL[] = []
    if (childrenCentreId) filters.push(eq(enrollment.childrenCentreId, childrenCentreId))
    if (attendanceId) filters.push(eq(activity.attendanceId, attendanceId))
    if (childId) filters.push(eq(enrollment.childId, childId))
    if (type) filters.push(eq(activity.type, type))
    if (date) {
      const start = new Date(`${date}T00:00:00`)
      const end = new Date(start)
      end.setDate(end.getDate() + 1)
      filters.push(gte(activity.createdAt, start), lt(activity.createdAt, end))
    }

    return and(...filters)
  }

  private napStartTime(attendanceDate: Date, time: string | undefined): string {
    if (!time) return new Date().toISOString()

    const [hours = 0, minutes = 0, seconds = 0] = time.split(":").map(Number)
    const startTime = new Date(attendanceDate)
    startTime.setHours(hours, minutes, seconds, 0)

    return startTime.toISOString()
  }

  private mergeDetails(current: Activity, details: NonNullable<UpdateActivity["details"]>, attendanceDate: Date): Record<string, unknown> {
    if (current.type === "nap") {
      const parsed = updateNapDetailsSchema.safeParse(details)

      if (!parsed.success) throw new BadRequestError(`Details are not valid for a nap activity`)

      const { hasEnded, startTime } = parsed.data
      const merged: Record<string, unknown> = { ...current.details }
      if (startTime) merged.startTime = this.napStartTime(attendanceDate, startTime)
      if (hasEnded === true) merged.endTime = current.details.endTime ?? new Date().toISOString()
      if (hasEnded === false) merged.endTime = null

      return merged
    }

    const parsed = updateActivityDetailsSchemas[current.type].safeParse(details)

    if (!parsed.success) throw new BadRequestError(`Details are not valid for a ${current.type} activity`)

    return { ...current.details, ...parsed.data }
  }

  async create({ attendanceId, attendanceDate, staffId, description, ...input }: CreateActivity, childrenCentreId: string): Promise<Activity> {
    const details = input.type === "nap"
      ? { startTime: this.napStartTime(attendanceDate, input.details.startTime), endTime: null }
      : input.details

    const [res] = await this.db.insert(activity).values({
      attendanceId,
      staffId,
      type: input.type,
      description,
      details,
    }).returning({ id: activity.id })

    return this.findOne(res!.id, childrenCentreId)
  }

  async find({ page, perPage, paginate, ...filterValues }: FindActivities): Promise<PaginationServiceResponse<Activity>> {
    const where = this.filters(filterValues)

    const query = this.select()
      .where(where)
      .orderBy(desc(activity.createdAt), desc(activity.id))

    if (!paginate) {
      const data = await query

      return {
        data,
        meta: { page: 1, perPage: data.length, totalPages: 1, totalCount: data.length },
      }
    }

    const [data, [total]] = await Promise.all([
      query.limit(perPage).offset(perPage * (page - 1)),
      this.db.select({ totalCount: count() })
        .from(activity)
        .innerJoin(attendance, eq(attendance.id, activity.attendanceId))
        .innerJoin(enrollment, eq(enrollment.id, attendance.enrollmentId))
        .where(where),
    ])

    const totalCount = total?.totalCount ?? 0

    return {
      data,
      meta: { page, perPage, totalPages: Math.ceil(totalCount / perPage), totalCount },
    }
  }

  async findByChildId({ page, perPage, paginate, ...filterValues }: FindChildActivities): Promise<PaginationServiceResponse<ChildActivity>> {
    const where = this.filters(filterValues)

    const query = this.childSelect()
      .where(where)
      .orderBy(desc(activity.createdAt), desc(activity.id))

    if (!paginate) {
      const data = await query

      return {
        data,
        meta: { page: 1, perPage: data.length, totalPages: 1, totalCount: data.length },
      }
    }

    const [data, [total]] = await Promise.all([
      query.limit(perPage).offset(perPage * (page - 1)),
      this.db.select({ totalCount: count() })
        .from(activity)
        .innerJoin(attendance, eq(attendance.id, activity.attendanceId))
        .innerJoin(enrollment, eq(enrollment.id, attendance.enrollmentId))
        .where(where),
    ])

    const totalCount = total?.totalCount ?? 0

    return {
      data,
      meta: { page, perPage, totalPages: Math.ceil(totalCount / perPage), totalCount },
    }
  }

  async findOne(id: string, childrenCentreId: string): Promise<Activity> {
    const [res] = await this.select()
      .where(and(eq(activity.id, id), eq(enrollment.childrenCentreId, childrenCentreId)))
      .limit(1)

    if (!res) throw new NotFoundError(`Activity ${id} not found`)

    return res
  }

  async update(id: string, childrenCentreId: string, { description, details, attendanceDate }: UpdateActivity): Promise<Activity> {
    const current = await this.findOne(id, childrenCentreId)

    if (current.type === "incident")
      throw new ForbiddenError("Incident activities cannot be edited")

    await this.db.update(activity)
      .set({
        description,
        isEdited: true,
        details: details === undefined ? undefined : this.mergeDetails(current, details, attendanceDate),
      })
      .where(eq(activity.id, id))

    return this.findOne(id, childrenCentreId)
  }

  async existsByStaffId(staffId: string): Promise<boolean> {
    const [res] = await this.db.select({ id: activity.id })
      .from(activity)
      .where(eq(activity.staffId, staffId))
      .limit(1)

    return !!res
  }
}


export const activityService = new ActivityService(db);
