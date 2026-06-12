import prisma from "../config/prisma/prisma.js";

/**
 * Seeds the database with sample job openings for testing purposes.
 */
async function seedOpenings() {
  try {
    console.log("🌱 Seeding openings data...");

    // 1. Create or find tenant "Bruce Wayne Corp"
    const tenantId = "8dc0e05b-2956-4d74-b0e9-5aea5ab3b748";
    const tenant = await prisma.tenants.upsert({
      where: { tenantId },
      update: {},
      create: {
        tenantId,
        companyName: "Bruce Wayne Corp",
      },
    });

    console.log(`🏢 Tenant upserted: ${tenant.companyName} (${tenant.tenantId})`);

    // Find a hiring manager or use a default ID
    let manager = await prisma.user.findFirst({
      where: {
        role: "HIRING_MANAGER",
        tenantId: tenantId,
      },
    });

    const managerId = manager ? manager.id : "default-hiring-manager-id";
    if (!manager) {
      console.log(`⚠️ No hiring manager found for tenant. Using default ID '${managerId}'.`);
    } else {
      console.log(`👤 Linking openings to hiring manager: ${manager.username} (${manager.id})`);
    }

    const openingsData = [
      {
        id: "open-1",
        title: "Senior Java Developer",
        description: "Looking for a Senior Java Developer with experience in Spring Boot and Microservices.",
        location: "Chennai",
        contractType: "Full-Time",
        experienceMin: 3,
        experienceMax: 5,
        requiredSkills: ["Java", "Spring Boot", "SQL", "Microservices"],
      },
      {
        id: "open-2",
        title: "Frontend React Developer",
        description: "Seeking a React developer to build interactive user interfaces with Tailwind CSS and Next.js.",
        location: "Remote",
        contractType: "Contract",
        experienceMin: 3,
        experienceMax: 6,
        requiredSkills: ["React", "JavaScript", "Next.js", "Tailwind CSS"],
      },
      {
        id: "open-3",
        title: "Node.js Backend Engineer",
        description: "Scale our APIs using Node.js, Express, and PostgreSQL.",
        location: "Bengaluru",
        contractType: "Full-Time",
        experienceMin: 4,
        experienceMax: 7,
        requiredSkills: ["Node.js", "Express", "TypeScript", "PostgreSQL", "Prisma"],
      },
      {
        id: "open-4",
        title: "DevOps Architect",
        description: "Manage AWS cloud infrastructure, CI/CD pipelines and Docker/Kubernetes orchestrations.",
        location: "Remote",
        contractType: "Full-Time",
        experienceMin: 6,
        experienceMax: 10,
        requiredSkills: ["AWS", "Docker", "Kubernetes", "CI/CD", "Terraform"],
      },
      {
        id: "open-5",
        title: "Data Scientist",
        description: "Apply machine learning and statistical models to analyze user behavioral data.",
        location: "Mumbai",
        contractType: "Full-Time",
        experienceMin: 3,
        experienceMax: 5,
        requiredSkills: ["Python", "Machine Learning", "Pandas", "SQL"],
      },
      {
        id: "open-6",
        title: "QA Automation Engineer",
        description: "Design automated test cases using Playwright and Cypress for web applications.",
        location: "Chennai",
        contractType: "Contract",
        experienceMin: 2,
        experienceMax: 5,
        requiredSkills: ["Playwright", "Cypress", "JavaScript", "QA Automation"],
      },
      {
        id: "open-7",
        title: "Mobile App Developer (Flutter)",
        description: "Create cross-platform mobile apps for Android and iOS using Flutter/Dart.",
        location: "Remote",
        contractType: "Contract",
        experienceMin: 3,
        experienceMax: 6,
        requiredSkills: ["Flutter", "Dart", "Firebase", "Mobile Development"],
      },
      {
        id: "open-8",
        title: "Cloud Security Specialist",
        description: "Perform vulnerability scans, audits, and secure our cloud networks against attacks.",
        location: "Hyderabad",
        contractType: "Full-Time",
        experienceMin: 5,
        experienceMax: 9,
        requiredSkills: ["Cloud Security", "AWS", "IAM", "Network Security"],
      },
      {
        id: "open-9",
        title: "Python Web Developer",
        description: "Develop server-side applications using Django, FastAPI, and PostgreSQL.",
        location: "Bengaluru",
        contractType: "Full-Time",
        experienceMin: 2,
        experienceMax: 4,
        requiredSkills: ["Python", "Django", "FastAPI", "PostgreSQL"],
      },
      {
        id: "open-10",
        title: "UI/UX Designer",
        description: "Design user journeys, wireframes, and high-fidelity mockups in Figma.",
        location: "Remote",
        contractType: "Full-Time",
        experienceMin: 3,
        experienceMax: 5,
        requiredSkills: ["Figma", "UI Design", "UX Research", "Wireframing"],
      },
      {
        id: "open-11",
        title: "System Administrator",
        description: "Support internal IT systems, network components, and Linux server hosts.",
        location: "Pune",
        contractType: "Full-Time",
        experienceMin: 4,
        experienceMax: 8,
        requiredSkills: ["Linux", "Networking", "Bash", "System Administration"],
      },
      {
        id: "open-12",
        title: "AI Engineer",
        description: "Implement LLM pipelines, prompt engineering, and fine-tuning scripts.",
        location: "Remote",
        contractType: "Full-Time",
        experienceMin: 3,
        experienceMax: 7,
        requiredSkills: ["LLM", "Prompt Engineering", "Python", "PyTorch"],
      },
    ];

    for (const data of openingsData) {
      await prisma.opening.upsert({
        where: { id: data.id },
        update: {
          title: data.title,
          description: data.description,
          location: data.location,
          contractType: data.contractType,
          experienceMin: data.experienceMin,
          experienceMax: data.experienceMax,
          requiredSkills: data.requiredSkills,
        },
        create: {
          id: data.id,
          tenantId,
          title: data.title,
          description: data.description,
          location: data.location,
          contractType: data.contractType,
          hiringManagerId: managerId,
          experienceMin: data.experienceMin,
          experienceMax: data.experienceMax,
          requiredSkills: data.requiredSkills,
        },
      });
    }

    console.log("✅ Successfully seeded 12 openings.");
  } catch (error) {
    console.error("❌ Error seeding openings:", error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seed function
seedOpenings();
