import type { CvData } from "@/lib/cv-templates";
import type { LetterData } from "@/lib/letter-templates";

/** Clearly fictitious sample content for public template previews. */
export const SAMPLE_CV: CvData = {
  fullName: "Amaka Okonkwo",
  title: "Graduate Analyst (Sample)",
  phone: "+234 800 000 0001",
  email: "amaka.sample@example.com",
  location: "Abuja, Nigeria",
  website: "linkedin.com/in/amaka-sample",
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
  email: "amaka.sample@example.com",
  documentType: "cover_letter",
  content: `Dear Hiring Team,

This is a fictitious sample cover letter used only to preview Next Chapter templates. Amaka Okonkwo is not a real customer.

I am applying for the Graduate Analyst role. During a sample NYSC placement I prepared weekly reports and supported workshop coordination. I would welcome the chance to bring careful documentation and clear communication to your team.

Thank you for considering this sample application.

Yours sincerely,
Amaka Okonkwo`,
};

export const SAMPLE_PERSONAL_STATEMENT: LetterData = {
  fullName: "Amaka Okonkwo",
  address: "Abuja, Nigeria",
  phone: "+234 800 000 0001",
  email: "amaka.sample@example.com",
  documentType: "personal_statement",
  content: `This is a fictitious sample personal statement for template preview only.

I studied economics at Sample State University and completed a fictional NYSC placement supporting community workshops. I want to build a career in analysis and public service. This sample text is anonymised and does not describe a real applicant.`,
};

export const GUEST_DRAFT_KEY = "nextchapter_guest_draft";
