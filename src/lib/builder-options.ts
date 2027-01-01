export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const QUALIFICATIONS = [
  "SSCE/WAEC/NECO",
  "OND",
  "HND",
  "NCE",
  "BSc",
  "BA",
  "BEng",
  "BTech",
  "LLB",
  "MBBS",
  "BPharm",
  "BEd",
  "Bachelor of Social Sciences (BSSc)",
  "BAgric",
  "BArch",
  "PGD",
  "MSc",
  "MA",
  "MBA",
  "MEng",
  "MPhil",
  "LLM",
  "MPA (Master of Public Administration)",
  "MPH (Master of Public Health)",
  "MEd",
  "MSW (Master of Social Work)",
  "MRes",
  "MFA",
  "MLIS",
  "PGCE",
  "PhD",
  "DBA",
  "MD",
  "A-Levels",
  "GCSE",
  "BTEC",
  "Foundation degree",
  "Diploma",
  "Certificate",
  "Other",
] as const;

export const CUSTOM_SECTION_PICKS = [
  "Volunteering",
  "References",
  "Awards",
  "Languages",
  "Interests",
  "Publications",
] as const;

export const JOB_TITLES = [
  "Accountant",
  "Administrative Officer",
  "Agricultural Officer",
  "Banker",
  "Business Analyst",
  "Business Development Executive",
  "Cashier",
  "Civil Engineer",
  "Community Health Worker",
  "Content Writer",
  "Customer Service Representative",
  "Data Analyst",
  "Data Entry Clerk",
  "Doctor",
  "Driver",
  "Electrical Engineer",
  "Finance Officer",
  "Graduate Analyst",
  "Graphic Designer",
  "Human Resources Officer",
  "ICT Officer",
  "Intern",
  "Journalist",
  "Laboratory Scientist",
  "Lecturer",
  "Legal Officer",
  "Logistics Officer",
  "Marketing Executive",
  "Mechanical Engineer",
  "Medical Laboratory Scientist",
  "Nurse",
  "NYSC Corps Member",
  "Office Assistant",
  "Operations Officer",
  "Pharmacist",
  "Procurement Officer",
  "Product Manager",
  "Project Manager",
  "Public Relations Officer",
  "Quantity Surveyor",
  "Receptionist",
  "Sales Executive",
  "Software Developer",
  "Software Engineer",
  "Storekeeper",
  "Teacher",
  "Teaching Assistant",
  "Teller",
  "UI/UX Designer",
  "Web Developer",
] as const;

export const DEGREE_COURSES = [
  "Accounting",
  "Adult Education",
  "Agricultural Economics",
  "Agriculture",
  "Anatomy",
  "Architecture",
  "Banking and Finance",
  "Biochemistry",
  "Biology",
  "Business Administration",
  "Chemical Engineering",
  "Chemistry",
  "Civil Engineering",
  "Computer Engineering",
  "Computer Science",
  "Criminology",
  "Economics",
  "Education",
  "Electrical Engineering",
  "English Language",
  "Estate Management",
  "Finance",
  "Geography",
  "History",
  "Human Anatomy",
  "Industrial Chemistry",
  "Information Technology",
  "International Relations",
  "Law",
  "Marketing",
  "Mass Communication",
  "Mathematics",
  "Mechanical Engineering",
  "Medicine and Surgery",
  "Microbiology",
  "Nursing",
  "Pharmacy",
  "Physiology",
  "Political Science",
  "Psychology",
  "Public Administration",
  "Public Health",
  "Quantity Surveying",
  "Sociology",
  "Software Engineering",
  "Statistics",
  "Theatre Arts",
  "Urban and Regional Planning",
] as const;

export function yearOptions(span = 60): string[] {
  const current = new Date().getFullYear();
  return Array.from({ length: span + 1 }, (_, index) => String(current - index));
}

export function filterSuggestions(list: readonly string[], query: string, fromFirstLetter = false): string[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return list
    .filter((item) => {
      const value = item.toLowerCase();
      return fromFirstLetter ? value.startsWith(needle) : value.includes(needle);
    })
    .slice(0, 8);
}

export function formatJobPeriod(job: {
  entryMonth: string;
  entryYear: string;
  exitMonth: string;
  exitYear: string;
  current?: boolean;
}): string {
  const start = [job.entryMonth, job.entryYear].filter(Boolean).join(" ");
  const end = job.current ? "Present" : [job.exitMonth, job.exitYear].filter(Boolean).join(" ") || "Present";
  return [start, end].filter(Boolean).join(" — ");
}
