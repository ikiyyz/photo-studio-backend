import prisma from "../lib/db";

export async function getAllSchedules() {
  try {
    const schedules = await prisma.schedule.findMany();
    return schedules;
  } catch (error) {
    console.error("Error fetching schedules:", error);

    throw new Error("Error fetching schedules");
  }
}

export async function getScheduleById(id: string) {
  try {
    const schedule = await prisma.schedule.findUnique({
      where: { id },
    });

    if (!schedule) {
      throw new Error("Schedule not found");
    }

    return schedule;
  } catch (error) {
    console.error("Error fetching schedule:", error);

    throw new Error("Error fetching schedule");
  }
}

export async function createSchedule(data: {
  studioId: string;
  available: boolean;
}) {
  try {
    const { studioId, available } = data;

    const schedule = await prisma.schedule.create({
      data: {
        studioId,
        available,
      },
    });

    return schedule;
  } catch (error) {
    console.error("Error creating schedule:", error);

    throw new Error("Error creating schedule");
  }
}

export async function updateSchedule(
  id: string,
  data: {
    studioId: string;
    available: boolean;
  }
) {
  try {
    const { studioId, available } = data;
    const schedule = await prisma.schedule.update({
      where: { id },
      data: {
        studioId,
        available,
      },
    });
    return schedule;
  } catch (error) {
    console.error("Error updating schedule:", error);

    throw new Error("Error updating schedule");
  }
}

export async function deleteSchedule(id: string) {
  try {
    await prisma.schedule.delete({
      where: { id },
    });
  } catch (error) {
    console.error("Error deleting schedule:", error);

    throw new Error("Error deleting schedule");
  }
}
