import type { CvData } from "@/lib/cv-templates";
import type { LetterData } from "@/lib/letter-templates";

/** Clearly fictitious sample content for public template previews. */
export const SAMPLE_CV: CvData = {
  fullName: "Amaka Okonkwo",
  title: "Graduate Analyst (Sample)",
  phone: "+234 800 000 0001",
  email: "oluwaseun.adebayo-williams@examplemail.com",
  location: "Abuja, Nigeria",
  website: "linkedin.com/in/oluwaseun-adebayo-williams-graduate-analyst",
  profile:
    "Sample profile for preview only. Amaka is a fictional graduate analyst used to show how a Next Chapter CV template looks when filled.",
  skills: ["Data Analysis", "SQL", "Stakeholder Updates", "Microsoft Excel", "Report Writing"],
  experience: [
    {
      title: "NYSC Programme Assistant",
      company: "Sample Civic Hub",
      period: "Aug 2023 — Jul 2024",
      bullets: [
        "Prepared weekly activity reports for a fictional community programme.",
        "Coordinated attendance records for 40 sample workshop participants.",
      ],
    },
  ],
  education: [
    {
      institution: "Sample State University",
      course: "B.Sc. Economics",
      qualification: "Second Class Upper",
      period: "June 2023",
    },
  ],
  certifications: [
    {
      org: "Sample Learning Centre",
      name: "Foundations of Data Analysis",
      period: "March 2024",
    },
  ],
};

/** Richer fictitious sample used only by the five new CV templates. */
export const SAMPLE_CV_NEW: CvData = {
  ...SAMPLE_CV,
  email: "oluwaseun.adebayo-williams@examplemail.com",
  website: "linkedin.com/in/oluwaseun-adebayo-williams-graduate-analyst",
  title: "Graduate Analyst",
  profile:
    "Sample profile for preview only. Amaka is a fictional graduate analyst used to show how a Next Chapter CV template looks when filled. She prepares clear reports and explains figures in plain language.",
  experience: [
    {
      title: "NYSC Programme Assistant",
      company: "Sample Civic Hub",
      period: "Aug 2023 — Jul 2024",
      bullets: [
        "Prepared weekly activity reports for a fictional community programme.",
        "Coordinated attendance records for 40 sample workshop participants.",
      ],
    },
    {
      title: "Research Intern",
      company: "Sample Policy Desk",
      period: "Jun 2022 — Sep 2022",
      bullets: ["Checked survey exports and drafted short briefing notes for a sample research team."],
    },
  ],
  education: [
    {
      institution: "Sample State University",
      course: "B.Sc. Economics",
      qualification: "Second Class Upper",
      period: "June 2023",
    },
    {
      institution: "Sample College, Abuja",
      course: "SSCE",
      qualification: "WAEC",
      period: "June 2019",
    },
  ],
  customSections: [
    { heading: "Languages", content: "English — Fluent. Igbo — Native. French — Intermediate." },
    { heading: "Awards", content: "Sample Faculty Prize for a fictional economics project, 2023." },
    {
      heading: "References",
      content:
        "Adaeze Sample, Programme Lead, Sample Civic Hub, oluwaseun.adebayo-williams@examplemail.com | Chinedu Example, Lecturer, Sample State University, chinedu.example-okonkwo@examplemail.com",
    },
    { heading: "Volunteering", content: "Supported a community reading club in Abuja during NYSC." },
  ],
};

export const SAMPLE_SHORT_CV: CvData = {
  fullName: "Tunde Sample",
  title: "Entry-level Applicant",
  phone: "+234 800 000 0002",
  email: "tunde.sample@example.com",
  location: "Lagos, Nigeria",
  website: "",
  profile: "Fictional entry-level applicant with education and NYSC details only.",
  skills: ["Communication", "Microsoft Word"],
  experience: [],
  education: [
    {
      institution: "Sample Polytechnic",
      course: "HND Business Administration",
      qualification: "Upper Credit",
      period: "2024",
    },
  ],
  certifications: [],
};

export const SAMPLE_COVER_LETTER: LetterData = {
  fullName: "Amaka Okonkwo",
  address: "Abuja, Nigeria",
  phone: "+234 800 000 0001",
  email: "oluwaseun.adebayo-williams@examplemail.com",
  title: "Graduate Analyst",
  website: "linkedin.com/in/oluwaseun-adebayo-williams-graduate-analyst",
  documentType: "cover_letter",
  content: `Dear Hiring Team,

This is a fictitious sample cover letter used only to preview Next Chapter templates. Amaka Okonkwo is not a real customer.

I am applying for the Graduate Analyst role. During a sample NYSC placement I prepared weekly reports and supported workshop coordination. I would welcome the chance to bring careful documentation and clear communication to your team.

Thank you for considering this sample application.

Yours sincerely,
Amaka Okonkwo`,
};

export const SAMPLE_STATEMENT_OF_PURPOSE: LetterData = {
  fullName: "Amaka Okonkwo",
  address: "Abuja, Nigeria",
  phone: "+234 800 000 0001",
  email: "oluwaseun.adebayo-williams@examplemail.com",
  title: "MSc Data Science, University of Leeds",
  headline: "Statement of Purpose — MSc Data Science, University of Leeds",
  website: "linkedin.com/in/oluwaseun-adebayo-williams-graduate-analyst",
  documentType: "statement_of_purpose",
  content: `This is a fictitious sample Statement of Purpose for template preview only.

I studied economics at Sample State University and completed a fictional NYSC placement supporting community workshops. I want to build stronger analytical skills for public-service work. This sample text is anonymised and does not describe a real applicant.`,
};

export const SAMPLE_PERSONAL_STATEMENT: LetterData = {
  fullName: "Amaka Okonkwo",
  address: "Abuja, Nigeria",
  phone: "+234 800 000 0001",
  email: "oluwaseun.adebayo-williams@examplemail.com",
  title: "MSc Data Science, University of Leeds",
  headline: "Personal Statement — MSc Data Science, University of Leeds",
  website: "linkedin.com/in/oluwaseun-adebayo-williams-graduate-analyst",
  documentType: "personal_statement",
  content: `This is a fictitious sample personal statement for template preview only.

I studied economics at Sample State University and completed a fictional NYSC placement supporting community workshops. I want to build a career in analysis and public service. This sample text is anonymised and does not describe a real applicant.`,
};

export const GUEST_DRAFT_KEY = "nextchapter_guest_draft";
