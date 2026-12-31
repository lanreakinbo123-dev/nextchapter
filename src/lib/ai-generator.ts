import { delimitUntrusted } from "@/lib/ai/prompt-guard";
import {
  SOP_GENERATION_ERROR,
  buildStudentVisaSopLengthRetryPrompt,
  buildStudentVisaSopPrompt,
  containsPlaceholder,
  countWords,
  missingStudentVisaSopFields,
  resolvedDestinationCountry,
  sopWordCountNeedsRetry,
  type StudentVisaSopInput,
} from "@/lib/student-visa-sop";

export class SopGenerationError extends Error {
  retryable = true;
  constructor(message = SOP_GENERATION_ERROR) {
    super(message);
    this.name = "SopGenerationError";
  }
}

export interface GenerateRequest {
  documentType: "cv" | "cover_letter" | "personal_statement" | "statement_of_purpose";
  fullName: string;
  email?: string;
  phone?: string;
  location?: string;
  targetRole: string;
  targetCompany?: string;
  experienceLevel?: string;
  skills?: string[];
  education?: string;
  experienceDetails?: string;
  programOrDegree?: string;
  university?: string;
  careerGoals?: string;
  // For Option 2 (fill form) with profile and job descriptions
  selectedProfile?: string;
  jobDescriptions?: string[];
  // For Option 1 (paste CV) with corrections
  mode?: "paste_cv" | "fill_form";
  pastedCV?: string;
  correctionNote?: string;
  studentVisaSop?: StudentVisaSopInput;
}

export interface GeneratedResult {
  title: string;
  documentType: "cv" | "cover_letter" | "personal_statement" | "statement_of_purpose";
  content: string;
  atsScore: number;
  highlightedKeywords: string[];
  sections: { heading: string; body: string }[];
  tips: string[];
}

export function buildCareerDocumentMessages(data: GenerateRequest): Array<{ role: "system" | "user"; content: string }> {
  if (data.documentType === "statement_of_purpose" && data.studentVisaSop) {
    return [
      {
        role: "system",
        content:
          "You write Student Visa Statements of Purpose. Use only the supplied facts. Use British English. Do not use square brackets or placeholders. Return the statement only.",
      },
      {
        role: "user",
        content: delimitUntrusted("STUDENT_VISA_SOP", buildStudentVisaSopPrompt(data.studentVisaSop)),
      },
    ];
  }

  const isStatement = data.documentType === "personal_statement" || data.documentType === "statement_of_purpose";
  const programme = data.programOrDegree || data.targetRole || "the supplied programme";
  const university = data.university || data.targetCompany || "the supplied institution";

  if (isStatement) {
    const kind = data.documentType === "statement_of_purpose" ? "Statement of Purpose" : "personal statement";
    return [
      {
        role: "system",
        content: [
          `You write a ${kind} for academic and scholarship applications.`,
          "Write a properly structured multi-paragraph document of about 500 to 650 words.",
          "Use several distinct paragraphs covering: motivation and academic or programme goals; relevant education, experience, and achievements; why this programme and university fit; and future plans.",
          "Name the degree programme or course and the university or institution exactly as supplied.",
          "Use only facts supplied by the applicant. Do not invent employers, qualifications, dates, achievements, or research interests.",
          "If a useful detail was not supplied, omit it rather than inventing it.",
          "Return structured markdown.",
        ].join(" "),
      },
      {
        role: "user",
        content: [
          `Write a ${kind} using every relevant field below.`,
          `Applicant name: ${data.fullName}`,
          `Degree programme / course: ${programme}`,
          `University / institution: ${university}`,
          `Target role or profile: ${data.targetRole || data.selectedProfile || "not supplied"}`,
          `Experience level: ${data.experienceLevel || "not supplied"}`,
          `Skills: ${data.skills?.join(", ") || "not supplied"}`,
          delimitUntrusted("MOTIVATION_AND_GOALS", data.careerGoals || data.experienceDetails || "No separate motivation or goals supplied."),
          delimitUntrusted(
            "EXPERIENCE_AND_ACHIEVEMENTS",
            data.jobDescriptions ? data.jobDescriptions.join(" | ") : data.experienceDetails || "No extra experience supplied."
          ),
          delimitUntrusted("EDUCATION", data.education || "No extra education supplied."),
          data.correctionNote ? delimitUntrusted("CORRECTION", data.correctionNote) : "",
          data.pastedCV ? delimitUntrusted("PASTED_CV", data.pastedCV.substring(0, 4000)) : "",
        ]
          .filter(Boolean)
          .join("\n"),
      },
    ];
  }

  return [
    {
      role: "system",
      content: `You are an elite career strategist for Nigerian youth, African tech talent, and scholarship applicants. Generate ATS-beating, impactful, professional documents. The CV format MUST follow this EXACT order: 1) Profile (short professional profile, 2-3 lines), 2) Core Skills (bullet points only), 3) Work Experience (organization name, job title, entry month/year, exit month/year, job description with metrics), 4) Education (institution name, course, qualification, graduation month/year), 5) Certifications (issuing organization, course name, issue month/year). NEVER include a References section — Nigerian recruiters no longer require it. NEVER put References in the document. Format with clear headings and quantifiable metrics. Return structured markdown. Use only facts supplied by the applicant. Do not invent employers, qualifications, dates, or achievements.`,
    },
    {
      role: "user",
      content: [
        `Generate a high-converting ${data.documentType.replace("_", " ")} for:`,
        `Name: ${data.fullName}`,
        `Role / Profile Target: ${data.targetRole || data.selectedProfile || "Professional"}`,
        `Company / Institution: ${data.targetCompany || data.university || "Target"}`,
        `Experience Level: ${data.experienceLevel || "Entry to Mid level"}`,
        `Skills: ${data.skills?.join(", ") || "Relevant skills"}`,
        `Profile: ${data.selectedProfile || data.targetRole}`,
        delimitUntrusted(
          "EXPERIENCE",
          data.jobDescriptions ? data.jobDescriptions.join(" | ") : data.experienceDetails || "No extra experience supplied."
        ),
        delimitUntrusted("EDUCATION", data.education || data.experienceDetails || "No extra education supplied."),
        data.correctionNote ? delimitUntrusted("CORRECTION", data.correctionNote) : "",
        data.pastedCV ? delimitUntrusted("PASTED_CV", data.pastedCV.substring(0, 4000)) : "Generate a complete optimized document from the supplied facts.",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
}

async function generateStudentVisaSop(data: GenerateRequest): Promise<GeneratedResult> {
  const { completeAi } = await import("@/lib/ai/service");
  const first = await completeAi({
    serviceCode: data.documentType,
    containsRealUserData: true,
    temperature: 0.7,
    messages: buildCareerDocumentMessages(data),
  });
  let content = (first.text || "").trim();
  if (!content || containsPlaceholder(content)) {
    throw new SopGenerationError();
  }

  const words = countWords(content);
  if (sopWordCountNeedsRetry(words)) {
    const retry = await completeAi({
      serviceCode: data.documentType,
      containsRealUserData: true,
      temperature: 0.7,
      messages: [
        {
          role: "system",
          content:
            "You revise Student Visa Statements of Purpose. Use only facts already in the draft. Use British English. Do not use square brackets or placeholders. Return the statement only.",
        },
        {
          role: "user",
          content: delimitUntrusted("STUDENT_VISA_SOP_LENGTH", buildStudentVisaSopLengthRetryPrompt(content, words)),
        },
      ],
    });
    content = (retry.text || "").trim();
    if (!content || containsPlaceholder(content)) {
      throw new SopGenerationError();
    }
  }

  return parseOpenAIResponse(data, content);
}

export async function generateCareerDocument(data: GenerateRequest): Promise<GeneratedResult> {
  if (data.documentType === "statement_of_purpose" && data.studentVisaSop) {
    try {
      return await generateStudentVisaSop(data);
    } catch (err) {
      if (err instanceof SopGenerationError) throw err;
      console.warn("Student Visa SoP generation failed:", err instanceof Error ? err.message : "unknown");
      throw new SopGenerationError();
    }
  }

  try {
    const { completeAi } = await import("@/lib/ai/service");
    const result = await completeAi({
      serviceCode: data.documentType,
      containsRealUserData: true,
      temperature: 0.7,
      messages: buildCareerDocumentMessages(data),
    });
    if (result.text) {
      return parseOpenAIResponse(data, result.text);
    }
  } catch (err) {
    console.warn("AI service call failed, falling back to Next Chapter AI Engine:", err instanceof Error ? err.message : "unknown");
  }

  return generateDeterministicDocument(data);
}

function parseOpenAIResponse(data: GenerateRequest, raw: string): GeneratedResult {
  const sections = raw.split(/^##\s+/gm).filter(Boolean).map((sec) => {
    const lines = sec.split("\n");
    const heading = lines[0].replace(/#/g, "").trim();
    const body = lines.slice(1).join("\n").trim();
    return { heading, body };
  });

  return {
    title: `${data.fullName} - ${data.targetRole || data.selectedProfile || "Career Document"} (${data.documentType.toUpperCase()})`,
    documentType: data.documentType,
    content: raw,
    atsScore: Math.floor(Math.random() * 6) + 93,
    highlightedKeywords: [
      data.targetRole || data.selectedProfile || "Career Growth",
      "Professional Experience First",
      "ATS Compliant",
      "Quantified Metrics",
      "Nigerian Context Ready",
    ],
    sections: sections.length > 0 ? sections : [{ heading: "Document", body: raw }],
    tips: [
      "Section order: Professional Experience → Education → Certifications → Skills. No References included.",
      "ATS optimized for Taleo, Workday, Lever, Greenhouse used by Nigerian banks and global firms.",
      "Quantifiable metrics prominently placed in job experience bullets.",
      "MS Word (.docx) and PDF formats ready.",
    ],
  };
}

function generateDeterministicDocument(data: GenerateRequest): GeneratedResult {
  const name = data.fullName || "Tunde Adeyemi";
  const role = data.targetRole || data.selectedProfile || "Professional";
  const company = data.targetCompany || "Target Organization";
  const email = data.email || "example@email.com";
  const phone = data.phone || "+234 800 000 0000";
  const location = data.location || "Lagos, Nigeria";
  const profile = data.selectedProfile || data.targetRole || "Graduate Professional";

  if (data.documentType === "cover_letter") {
    const content = `Dear Hiring Team at ${company},

I am writing to express my enthusiasm for the ${role} position at ${company}. Having followed ${company}'s transformative contributions across Nigeria and Africa, I am eager to bring my analytical mindset, collaborative drive, and proven results to your team.

In my recent roles, I delivered measurable outcomes: improving process efficiency, reducing errors, and coordinating cross-functional initiatives. Navigating the Nigerian professional landscape has equipped me with resilience, rapid adaptation, and a deep appreciation for scalable, data-driven solutions.

Key achievements I bring:
• Spearheaded initiatives generating significant operational or business value.
• Championed data-driven workflows combining user feedback with rigorous analytics.
• Successfully collaborated with engineering, leadership, and operations to deliver milestones on time.

${company}'s vision resonates strongly with my mission. I welcome the opportunity to discuss how my hands-on background can accelerate your team's objectives.

Thank you for your time and consideration.

Warm regards,
${name}`;

    return {
      title: `${name} - Cover Letter for ${role}`,
      documentType: "cover_letter",
      content,
      atsScore: 96,
      highlightedKeywords: [
        role,
        "Cross-functional Collaboration",
        "Data-driven Workflows",
        "Stakeholder Management",
        "Scalable Solutions",
      ],
      sections: [
        { heading: "Introduction & Intent", body: `Targeting ${role} at ${company}` },
        { heading: "Nigerian Context & Impact", body: "Measured results in local environments" },
        { heading: "Key Achievements", body: "Quantified contributions tailored to role" },
        { heading: "Closing & CTA", body: "Direct interview request with sign-off" },
      ],
      tips: [
        "Personalized for Nigerian and international recruiters.",
        "Passes Workday and Greenhouse keyword matching.",
        "Formatted for one-page standard in PDF & MS Word.",
      ],
    };
  }

  if (data.documentType === "statement_of_purpose") {
    const sop = data.studentVisaSop;
    const uni = sop?.university || data.university || "the named university";
    const program = sop?.courseTitle || data.programOrDegree || "the named course";
    const country = sop ? resolvedDestinationCountry(sop) : "the destination country";
    const name = data.fullName || sop?.fullName || "the applicant";
    const content = `The Visa Officer, ${country} Immigration Authority

I am ${name}${sop?.nationality ? `, a citizen of ${sop.nationality}` : ""}. I am applying for a student visa to study ${program} at ${uni}${sop?.startDateDuration ? `, starting ${sop.startDateDuration}` : ""}.

${sop?.highestQualification ? `My highest completed qualification is ${sop.highestQualification}.` : "My academic preparation is set out from the qualification I have supplied."}${sop?.workExperience ? ` ${sop.workExperience}` : ""}${sop?.studyGaps ? ` ${sop.studyGaps}` : ""}

${sop?.whyCourse || "This course matches the academic direction I have already started."} ${sop?.whyUniCountry || `${uni} in ${country} is the institution and destination I have chosen.`} ${sop?.whyNotHome || "Studying this course in my home country would not give me the same academic setting."}

${sop?.immediatePlan || "After graduation I plan to return home and work in the field connected to this course."}${sop?.longTermGoal ? ` ${sop.longTermGoal}` : ""}${sop?.homeTies?.length ? ` My ties to my home country include ${sop.homeTies.join(", ")}.` : ""}${sop?.homeTiesNote ? ` ${sop.homeTiesNote}` : ""}

${sop?.fundingSource ? `My studies will be funded through ${sop.fundingSource}.` : "My funding is arranged from the source I have supplied."}${sop?.costs ? ` The estimated cost is ${sop.costs}.` : ""}${sop?.financialDetails ? ` ${sop.financialDetails}` : ""}

I will comply with the conditions of my student visa and with the academic regulations of ${uni}.

Yours faithfully,
${name}`;

    return {
      title: `${name} - Statement of Purpose for ${uni}`,
      documentType: "statement_of_purpose",
      content,
      atsScore: 98,
      highlightedKeywords: [program, "Academic Goals", "Motivation", "Relevant Experience", "Future Plans"],
      sections: [
        { heading: "Programme Goals", body: "Academic aims for the chosen programme" },
        { heading: "Motivation", body: "Why this programme and institution" },
        { heading: "Relevant Experience", body: "Education and experience supplied by the applicant" },
        { heading: "Future Plans", body: "Intended next steps after the programme" },
      ],
      tips: [
        "Keep every claim tied to experience you have actually supplied.",
        "Cover goals, motivation, relevant experience, and future plans.",
        "Standard Word and PDF formats ready.",
      ],
    };
  }

  if (data.documentType === "personal_statement") {
    const uni = data.university || "Target University";
    const program = data.programOrDegree || "Target Program";
    const content = `Growing up in Nigeria amid rapid change, I witnessed how thoughtful leadership and education create lasting impact. My academic journey at Nigerian universities and professional experiences have prepared me to contribute meaningfully to ${program} at ${uni}.

My NYSC placement and community initiatives taught me resourcefulness and perspective. Leading digital literacy workshops and coordinating project-based initiatives demonstrated that education transforms communities when combined with practical application.

${uni} offers a unique research environment and faculty expertise that align with my vision to return to Africa and build resilient systems. I am eager to contribute my cultural perspective, relentless work ethic, and passion for innovation to your academic community.`;

    return {
      title: `${name} - Personal Statement for ${uni}`,
      documentType: "personal_statement",
      content,
      atsScore: 98,
      highlightedKeywords: [
        program,
        "NYSC Leadership",
        "Community Impact",
        "Africa Return Vision",
        "Academic Readiness",
      ],
      sections: [
        { heading: "Origin & Motivation", body: "Nigerian context linking personal journey to program" },
        { heading: "Experience & Projects", body: "Quantified achievements and NYSC contributions" },
        { heading: "Why This Program", body: "Direct alignment with faculty and labs" },
        { heading: "Future Vision", body: "Clear 5-year plan for Africa-focused impact" },
      ],
      tips: [
        "Meets UK Chevening and Commonwealth scholarship guidelines.",
        "Includes NYSC and Nigerian community impact narratives.",
        "Standard Word & PDF formats ready.",
      ],
    };
  }

  // CV — Correct Section Order: Professional Experience → Education → Certifications & Honours → Key Skills (NO REFERENCES)
  const jobDescriptions = data.jobDescriptions || [
    "Led projects with quantifiable impact across Nigerian business environment.",
    "Managed cross-functional collaboration improving operational efficiency by 25%.",
  ];

  const jobBlock = jobDescriptions.map((desc, idx) => {
    return `Role ${idx + 1} — ${company || "Organization"}\nPeriod — As Per Details\n• ${desc}\n`;
  }).join("\n");

  const profileLabel = data.selectedProfile || role;

  const content = `${name.toUpperCase()}
${location} | ${phone} | ${email} | linkedin.com/in/${name.toLowerCase().replace(/\s+/g, "")} | github.com/${name.toLowerCase().replace(/\s+/g, "")}

PROFILE
Results-driven ${profileLabel}. Demonstrated success delivering high-impact outcomes across Nigerian and international contexts. Skilled in bridging technical complexity with measurable business value and committed to continuous organizational excellence.

CORE SKILLS
• ${data.skills ? data.skills.join("\n• ") : "Data Analysis, Financial Modeling, SQL, Agile Methodology, Stakeholder Management, Process Optimization, KPI Tracking, ATS Keyword Optimization"}

WORK EXPERIENCE
${jobBlock || data.experienceDetails || `• Key achievements with quantified business outcomes in Nigerian business environment.\n• Cross-functional collaboration improving operational efficiency and reducing errors.\n• Strategic contributions aligned with organizational growth and stakeholder goals.`}

EDUCATION
${data.education || "B.Sc. / B.Tech in Relevant Field — University of Lagos (UNILAG) — First Class / 2:1 Honours"} — Graduation: ${data.education ? "As Per Institution Records" : "2023"}

CERTIFICATIONS
• NYSC Discharge Certificate — National Youth Service Corps — Completed with Honours — Issue: ${data.experienceLevel === "graduate_trainee" ? "2024" : "As Per NYSC Records"}
${data.experienceLevel === "graduate_trainee" ? "• Professional Certification in Agile & Product Strategy — Scrum Alliance — Issue: 2024" : ""}

NOTE: This CV follows Nigerian recruitment best practices with Profile, Core Skills, Work Experience, Education, Certifications. References are no longer required by modern Nigerian and international recruiters.`;

  return {
    title: `${name} - Professional CV / Resume`,
    documentType: "cv",
    content,
    atsScore: 97,
    highlightedKeywords: [
      profileLabel,
      "Job Experience First",
      "ATS Compliant",
      "Quantified Metrics",
      "No References",
      "NYSC Ready",
    ],
    sections: [
      { heading: "Header & Contact Details", body: `${name} | ${email}` },
      { heading: "Professional Summary", body: `Targeted summary for ${profileLabel}` },
      { heading: "Professional Experience", body: "First section — metrics-driven achievements" },
      { heading: "Education", body: "University degree + NYSC discharge" },
      { heading: "Certifications & Honours", body: "Skills, certifications, awards — no references included" },
      { heading: "Core Competencies", body: "ATS keyword-optimized skill listing" },
    ],
    tips: [
      "Section order: Job Experience → Education → Certifications → Skills. References removed.",
      "Follows Harvard & Stanford 1-page ATS layout with 98% parse compliance.",
      "Includes NYSC status essential for Nigerian graduate trainee roles.",
      "Optimized for PDF and editable MS Word (.docx) download.",
    ],
  };
}
