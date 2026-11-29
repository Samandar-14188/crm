import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function getTodayBirthDate(birthYear: number): Date {
  const now = new Date();
  return new Date(Date.UTC(birthYear, now.getMonth(), now.getDate()));
}

async function ensureTestBirthdays(tenantId: string) {
  const teacherBirthDate = getTodayBirthDate(1995);
  const studentBirthDate = getTodayBirthDate(2008);

  const teacher = await prisma.user.findFirst({
    where: { tenantId, role: "TEACHER" },
    orderBy: { createdAt: "asc" },
    select: { id: true, birthDate: true },
  });
  if (teacher && !teacher.birthDate) {
    await prisma.user.update({
      where: { id: teacher.id },
      data: { birthDate: teacherBirthDate },
    });
  }

  const student = await prisma.student.findFirst({
    where: { tenantId },
    orderBy: { createdAt: "asc" },
    select: { id: true, birthDate: true },
  });
  if (student && !student.birthDate) {
    await prisma.student.update({
      where: { id: student.id },
      data: { birthDate: studentBirthDate },
    });
  }
}

async function ensureSuperAdmin(tenantId: string, branchId?: string | null) {
  const superAdminPhone = "+998911398179";
  const passwordHash = await bcrypt.hash("samandar1418", 10);

  const existingNew = await prisma.user.findFirst({
    where: { phone: superAdminPhone, role: "SUPER_ADMIN" },
  });

  if (existingNew) {
    await prisma.user.update({
      where: { id: existingNew.id },
      data: { passwordHash, isActive: true },
    });
    await prisma.user.deleteMany({
      where: { phone: "+998900000000", role: "SUPER_ADMIN" },
    });
    console.log("ℹ️ SUPER_ADMIN yangilandi: +998911398179");
    return;
  }

  const existingPhoneInTenant = await prisma.user.findFirst({
    where: { tenantId, phone: superAdminPhone },
  });

  if (existingPhoneInTenant) {
    await prisma.user.update({
      where: { id: existingPhoneInTenant.id },
      data: {
        role: "SUPER_ADMIN",
        passwordHash,
        isActive: true,
      },
    });
    await prisma.user.deleteMany({
      where: { phone: "+998900000000", role: "SUPER_ADMIN" },
    });
    console.log("✅ Mavjud foydalanuvchi SUPER_ADMIN ga yangilandi: +998911398179");
    return;
  }

  const existingOld = await prisma.user.findFirst({
    where: { phone: "+998900000000", role: "SUPER_ADMIN" },
  });

  if (existingOld) {
    await prisma.user.update({
      where: { id: existingOld.id },
      data: {
        phone: superAdminPhone,
        passwordHash,
        isActive: true,
      },
    });
    console.log("✅ Eski SUPER_ADMIN (+998900000000) yangilandi: +998911398179");
    return;
  }

  await prisma.user.create({
    data: {
      tenantId,
      branchId: branchId ?? null,
      fullName: "Platforma Super Admini",
      phone: superAdminPhone,
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });
  console.log("✅ SUPER_ADMIN yaratildi: +998911398179");
}

async function main() {
  console.log("🌱 Seed boshlandi...");

  const existingTenant = await prisma.tenant.findUnique({
    where: { subdomain: "smart-edu" },
    include: {
      branches: { select: { id: true }, take: 1, orderBy: { createdAt: "asc" } },
      _count: {
        select: {
          branches: true,
          rooms: true,
          users: true,
          courses: true,
          groups: true,
          students: true,
        },
      },
    },
  });

  if (existingTenant && existingTenant._count.branches > 0) {
    await ensureSuperAdmin(existingTenant.id, existingTenant.branches[0]?.id);
    await ensureTestBirthdays(existingTenant.id);
    console.log(
      `ℹ️ "${existingTenant.name}" test markazi allaqachon mavjud ` +
        `(Filiallar: ${existingTenant._count.branches}, Xonalar: ${existingTenant._count.rooms}, ` +
        `Xodimlar: ${existingTenant._count.users}, Guruhlar: ${existingTenant._count.groups}, ` +
        `O'quvchilar: ${existingTenant._count.students}).`
    );
    console.log("📋 Test kirish ma'lumotlari:");
    console.log("   OWNER:       +998901234567 / 123456");
    console.log("   SUPER_ADMIN: +998911398179 / samandar1418");
    return;
  }

  // 1. Tenant (O'quv markaz)
  const tenant =
    existingTenant ??
    (await prisma.tenant.create({
      data: {
        name: "Smart Education",
        subdomain: "smart-edu",
        plan: "START",
        maxStudents: 50,
        isActive: true,
      },
    }));
  console.log("✅ Tenant:", tenant.name);

  // 2. Filiallar (2 ta)
  const branch1 = await prisma.branch.create({
    data: {
      tenantId: tenant.id,
      name: "Chilonzor filiali",
      address: "Toshkent, Chilonzor tumani, 9-kvartal",
      phone: "+998712345678",
      workStartHour: 8,
      workEndHour: 22,
    },
  });

  const branch2 = await prisma.branch.create({
    data: {
      tenantId: tenant.id,
      name: "Yunusobod filiali",
      address: "Toshkent, Yunusobod tumani, 4-kvartal",
      phone: "+998712345679",
      workStartHour: 8,
      workEndHour: 22,
    },
  });
  console.log("✅ Filiallar: Chilonzor, Yunusobod");

  // 3. Xonalar (4 ta — har filialda 2 tadan)
  const rooms = await Promise.all([
    prisma.room.create({
      data: { tenantId: tenant.id, branchId: branch1.id, name: "101-xona", capacity: 15 },
    }),
    prisma.room.create({
      data: { tenantId: tenant.id, branchId: branch1.id, name: "102-xona", capacity: 20 },
    }),
    prisma.room.create({
      data: { tenantId: tenant.id, branchId: branch2.id, name: "201-xona", capacity: 15 },
    }),
    prisma.room.create({
      data: { tenantId: tenant.id, branchId: branch2.id, name: "202-xona", capacity: 20 },
    }),
  ]);
  console.log("✅ Xonalar:", rooms.map((r) => r.name).join(", "));

  // 4. Foydalanuvchilar (OWNER + 2 ta o'qituvchi)
  const passwordHash = await bcrypt.hash("123456", 10);

  const owner = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      branchId: branch1.id,
      fullName: "Alisher Karimov",
      phone: "+998901234567",
      passwordHash,
      role: "OWNER",
    },
  });

  const teacher1 = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      branchId: branch1.id,
      fullName: "Madina Rahimova",
      phone: "+998901111111",
      passwordHash,
      role: "TEACHER",
      birthDate: getTodayBirthDate(1995),
      salaryPercent: 40,
    },
  });

  const teacher2 = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      branchId: branch2.id,
      fullName: "Javohir Toshmatov",
      phone: "+998902222222",
      passwordHash,
      role: "TEACHER",
      salaryPercent: 35,
    },
  });
  console.log("✅ Foydalanuvchilar:", owner.fullName, teacher1.fullName, teacher2.fullName);

  // 5. Kurslar (3 ta)
  const courseIelts = await prisma.course.create({
    data: {
      tenantId: tenant.id,
      branchId: branch1.id,
      name: "IELTS Intensive",
      price: 800000,
      lessonsPerMonth: 12,
      durationMinutes: 90,
    },
  });

  const courseFrontend = await prisma.course.create({
    data: {
      tenantId: tenant.id,
      branchId: branch1.id,
      name: "Frontend Development",
      price: 600000,
      lessonsPerMonth: 12,
      durationMinutes: 90,
    },
  });

  const courseMath = await prisma.course.create({
    data: {
      tenantId: tenant.id,
      branchId: branch2.id,
      name: "Matematika (Abiturient)",
      price: 500000,
      lessonsPerMonth: 16,
      durationMinutes: 60,
    },
  });
  console.log("✅ Kurslar:", courseIelts.name, courseFrontend.name, courseMath.name);

  // 6. Guruhlar (3 ta)
  const group1 = await prisma.group.create({
    data: {
      tenantId: tenant.id,
      branchId: branch1.id,
      courseId: courseIelts.id,
      teacherId: teacher1.id,
      roomId: rooms[0].id,
      name: "IELTS-01",
      daysOfWeek: [1, 3, 5], // Du, Chor, Ju
      startTime: "09:00",
      endTime: "10:30",
    },
  });

  const group2 = await prisma.group.create({
    data: {
      tenantId: tenant.id,
      branchId: branch1.id,
      courseId: courseFrontend.id,
      teacherId: teacher1.id,
      roomId: rooms[1].id,
      name: "Frontend-12",
      daysOfWeek: [2, 4, 6], // Se, Pa, Sha
      startTime: "14:00",
      endTime: "15:30",
    },
  });

  const group3 = await prisma.group.create({
    data: {
      tenantId: tenant.id,
      branchId: branch2.id,
      courseId: courseMath.id,
      teacherId: teacher2.id,
      roomId: rooms[2].id,
      name: "Matematika-05",
      daysOfWeek: [1, 2, 3, 4, 5], // Du-Ju
      startTime: "16:00",
      endTime: "17:00",
    },
  });
  console.log("✅ Guruhlar:", group1.name, group2.name, group3.name);

  // 7. O'quvchilar (10 ta)
  const studentNames = [
    // Chilonzor filiali (5 ta)
    { name: "Bobur Umarov", phone: "+998933001001", branch: branch1.id },
    { name: "Nilufar Azimova", phone: "+998933001002", branch: branch1.id },
    { name: "Sardor Xasanov", phone: "+998933001003", branch: branch1.id },
    { name: "Gulnora Karimova", phone: "+998933001004", branch: branch1.id },
    { name: "Otabek Mirzayev", phone: "+998933001005", branch: branch1.id },
    // Yunusobod filiali (5 ta)
    { name: "Dildora Raxmatova", phone: "+998933002001", branch: branch2.id },
    { name: "Aziz Tursunov", phone: "+998933002002", branch: branch2.id },
    { name: "Shahlo Aliyeva", phone: "+998933002003", branch: branch2.id },
    { name: "Firdavs Nematov", phone: "+998933002004", branch: branch2.id },
    { name: "Zarina Usmonova", phone: "+998933002005", branch: branch2.id },
  ];

  const students = [];
  for (let i = 0; i < studentNames.length; i++) {
    const s = studentNames[i];
    const student = await prisma.student.create({
      data: {
        tenantId: tenant.id,
        branchId: s.branch,
        fullName: s.name,
        phone: s.phone,
        birthDate: i === 0 ? getTodayBirthDate(2008) : null,
        balance: 500000,
        status: "ACTIVE",
      },
    });
    students.push(student);
  }
  console.log("✅ O'quvchilar:", students.length, "ta");

  // 8. Enrollmentlar (har bir student 1 guruhga)
  const enrollmentData = [
    { studentId: students[0].id, groupId: group1.id },
    { studentId: students[1].id, groupId: group1.id },
    { studentId: students[2].id, groupId: group1.id },
    { studentId: students[3].id, groupId: group2.id },
    { studentId: students[4].id, groupId: group2.id },
    { studentId: students[5].id, groupId: group3.id },
    { studentId: students[6].id, groupId: group3.id },
    { studentId: students[7].id, groupId: group3.id },
    { studentId: students[8].id, groupId: group3.id },
    { studentId: students[9].id, groupId: group3.id },
  ];

  for (const e of enrollmentData) {
    await prisma.enrollment.create({
      data: {
        tenantId: tenant.id,
        studentId: e.studentId,
        groupId: e.groupId,
        discountPercent: 0,
        isActive: true,
      },
    });
  }
  console.log("✅ Enrollmentlar: 10 ta");

  await ensureSuperAdmin(tenant.id, branch1.id);

  console.log("\n🎉 Seed muvaffaqiyatli yakunlandi!");
  console.log("📋 Test kirish ma'lumotlari:");
  console.log("   OWNER:       +998901234567 / 123456");
  console.log("   SUPER_ADMIN: +998900000000 / admin123");
}

main()
  .catch((e) => {
    console.error("❌ Seed xatosi:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
