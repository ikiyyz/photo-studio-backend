import prisma from "../lib/db";

export async function getUsers() {
  try {
    const users = await prisma.user.findMany();
    return users;
  } catch (error) {
    console.error("Error fetching users:", error);

    throw new Error("Error fetching users");
  }
}

export async function getUserById(id: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: String(id) },
    });
    return user;
  } catch (error) {
    console.error("Error fetching user:", error);

    throw new Error("Error fetching user");
  }
}
