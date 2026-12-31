export class StructuredOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StructuredOutputError";
  }
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = (raw || "").trim();
  if (!trimmed) throw new StructuredOutputError("The model returned an empty response.");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        throw new StructuredOutputError("The model did not return valid JSON.");
      }
    }
    throw new StructuredOutputError("The model did not return valid JSON.");
  }
}

function asString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new StructuredOutputError(`Missing or invalid field: ${field}`);
  }
  return value.trim();
}

function asStringArray(value: unknown, field: string, min = 1): string[] {
  if (!Array.isArray(value) || value.length < min || value.some((item) => typeof item !== "string" || !item.trim())) {
    throw new StructuredOutputError(`Missing or invalid list: ${field}`);
  }
  return value.map((item) => String(item).trim());
}

export type InterviewQuestion = {
  question: string;
  suggestedAnswer: string;
};

export type StarExample = {
  situation: string;
  task: string;
  action: string;
  result: string;
};

export type BehaviouralQuestion = InterviewQuestion & {
  starExample: StarExample;
};

export type InterviewPack = {
  jobTitle: string;
  commonQuestions: InterviewQuestion[];
  technicalQuestions: InterviewQuestion[];
  behaviouralQuestions: BehaviouralQuestion[];
  interviewTips: string[];
  questionsToAsk: string[];
};

function asQuestionList(value: unknown, field: string, min: number): InterviewQuestion[] {
  if (!Array.isArray(value) || value.length < min) {
    throw new StructuredOutputError(`Missing or invalid list: ${field}`);
  }
  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new StructuredOutputError(`Invalid ${field}[${index}]`);
    }
    const row = item as Record<string, unknown>;
    return {
      question: asString(row.question, `${field}[${index}].question`),
      suggestedAnswer: asString(row.suggestedAnswer, `${field}[${index}].suggestedAnswer`),
    };
  });
}

export function validateInterviewPack(value: unknown, fallbackTitle: string): InterviewPack {
  if (!value || typeof value !== "object") {
    throw new StructuredOutputError("Interview pack must be a JSON object.");
  }
  const row = value as Record<string, unknown>;
  const behaviouralRaw = row.behaviouralQuestions;
  if (!Array.isArray(behaviouralRaw) || behaviouralRaw.length < 3) {
    throw new StructuredOutputError("Need at least three behavioural questions.");
  }
  const behaviouralQuestions = behaviouralRaw.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new StructuredOutputError(`Invalid behaviouralQuestions[${index}]`);
    }
    const q = item as Record<string, unknown>;
    const star = q.starExample;
    if (!star || typeof star !== "object") {
      throw new StructuredOutputError(`Missing STAR example for behaviouralQuestions[${index}]`);
    }
    const starRow = star as Record<string, unknown>;
    return {
      question: asString(q.question, `behaviouralQuestions[${index}].question`),
      suggestedAnswer: asString(q.suggestedAnswer, `behaviouralQuestions[${index}].suggestedAnswer`),
      starExample: {
        situation: asString(starRow.situation, `behaviouralQuestions[${index}].starExample.situation`),
        task: asString(starRow.task, `behaviouralQuestions[${index}].starExample.task`),
        action: asString(starRow.action, `behaviouralQuestions[${index}].starExample.action`),
        result: asString(starRow.result, `behaviouralQuestions[${index}].starExample.result`),
      },
    };
  });

  return {
    jobTitle: typeof row.jobTitle === "string" && row.jobTitle.trim() ? row.jobTitle.trim() : fallbackTitle,
    commonQuestions: asQuestionList(row.commonQuestions, "commonQuestions", 4),
    technicalQuestions: asQuestionList(row.technicalQuestions ?? [], "technicalQuestions", 0),
    behaviouralQuestions,
    interviewTips: asStringArray(row.interviewTips, "interviewTips", 3),
    questionsToAsk: asStringArray(row.questionsToAsk, "questionsToAsk", 3),
  };
}

export type AtsAiNotes = {
  recommendations: string[];
  keywordNotes: string[];
};

export type JdMatchAiNotes = {
  recommendations: string[];
  missingExperience: string[];
  improvementNotes: string[];
};

export function validateJdMatchAiNotes(value: unknown): JdMatchAiNotes {
  if (!value || typeof value !== "object") {
    throw new StructuredOutputError("Matcher notes must be a JSON object.");
  }
  const row = value as Record<string, unknown>;
  return {
    recommendations: asStringArray(row.recommendations, "recommendations", 1),
    missingExperience: Array.isArray(row.missingExperience)
      ? row.missingExperience.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map((item) => item.trim())
      : [],
    improvementNotes: Array.isArray(row.improvementNotes)
      ? row.improvementNotes.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map((item) => item.trim())
      : [],
  };
}

export type LinkedInOptimisation = {
  headline: string;
  about: string;
  experience: Array<{ role: string; description: string }>;
  skills: string[];
  keywords: string[];
  achievements: string[];
  recommendations: string[];
};

export function validateLinkedInOptimisation(value: unknown): LinkedInOptimisation {
  if (!value || typeof value !== "object") {
    throw new StructuredOutputError("LinkedIn optimisation must be a JSON object.");
  }
  const row = value as Record<string, unknown>;
  const experienceRaw = Array.isArray(row.experience) ? row.experience : [];
  if (experienceRaw.length < 1) {
    throw new StructuredOutputError("Need at least one experience description.");
  }
  return {
    headline: asString(row.headline, "headline"),
    about: asString(row.about, "about"),
    experience: experienceRaw.map((item, index) => {
      if (!item || typeof item !== "object") {
        throw new StructuredOutputError(`Invalid experience[${index}]`);
      }
      const exp = item as Record<string, unknown>;
      return {
        role: asString(exp.role, `experience[${index}].role`),
        description: asString(exp.description, `experience[${index}].description`),
      };
    }),
    skills: asStringArray(row.skills, "skills", 1),
    keywords: asStringArray(row.keywords, "keywords", 1),
    achievements: asStringArray(row.achievements, "achievements", 1),
    recommendations: asStringArray(row.recommendations, "recommendations", 1),
  };
}

export function validateAtsAiNotes(value: unknown): AtsAiNotes {
  if (!value || typeof value !== "object") {
    throw new StructuredOutputError("ATS notes must be a JSON object.");
  }
  const row = value as Record<string, unknown>;
  return {
    recommendations: asStringArray(row.recommendations, "recommendations", 1),
    keywordNotes: Array.isArray(row.keywordNotes)
      ? row.keywordNotes.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map((item) => item.trim())
      : [],
  };
}
