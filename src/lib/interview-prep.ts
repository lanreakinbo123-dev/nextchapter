import { completeAiJson } from "@/lib/ai/service";
import { delimitUntrusted } from "@/lib/ai/prompt-guard";
import { validateInterviewPack, type InterviewPack } from "@/lib/ai/validate";
import { SERVICE_CODES } from "@/lib/config";

export type InterviewPrepInput = {
  jobTitle: string;
  company?: string;
  jobDescription?: string;
  experienceLevel?: string;
};

export function interviewPackToText(pack: InterviewPack): string {
  const lines = [
    `INTERVIEW PREPARATION PACK`,
    `Role: ${pack.jobTitle}`,
    "",
    "COMMON QUESTIONS",
    ...pack.commonQuestions.flatMap((item, index) => [`${index + 1}. ${item.question}`, `Suggested answer: ${item.suggestedAnswer}`, ""]),
    "TECHNICAL QUESTIONS",
    ...(pack.technicalQuestions.length
      ? pack.technicalQuestions.flatMap((item, index) => [`${index + 1}. ${item.question}`, `Suggested answer: ${item.suggestedAnswer}`, ""])
      : ["No separate technical questions were needed for this role.", ""]),
    "BEHAVIOURAL QUESTIONS",
    ...pack.behaviouralQuestions.flatMap((item, index) => [
      `${index + 1}. ${item.question}`,
      `Suggested answer: ${item.suggestedAnswer}`,
      `STAR example — Situation: ${item.starExample.situation}`,
      `Task: ${item.starExample.task}`,
      `Action: ${item.starExample.action}`,
      `Result: ${item.starExample.result}`,
      "",
    ]),
    "INTERVIEW TIPS",
    ...pack.interviewTips.map((tip) => `• ${tip}`),
    "",
    "QUESTIONS TO ASK THE INTERVIEWER",
    ...pack.questionsToAsk.map((question) => `• ${question}`),
    "",
    "These suggested answers are preparation aids. Use only your real experience. Next Chapter does not guarantee an interview or job offer.",
  ];
  return lines.join("\n");
}

export async function generateInterviewPack(input: InterviewPrepInput): Promise<InterviewPack> {
  const jobTitle = input.jobTitle.trim();
  const { data } = await completeAiJson(
    {
      serviceCode: SERVICE_CODES.interviewPrep,
      containsRealUserData: true,
      testDoubleKind: "interview",
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "You prepare interview packs for job seekers in Nigeria and abroad. Return JSON with keys: jobTitle, commonQuestions[{question,suggestedAnswer}], technicalQuestions[{question,suggestedAnswer}], behaviouralQuestions[{question,suggestedAnswer,starExample:{situation,task,action,result}}], interviewTips[], questionsToAsk[]. Generate a useful pack from the job title alone. Optional company, job description, and experience level should improve relevance. Suggested answers must not invent a candidate's employers, degrees, or achievements. Use placeholders such as [Add your real example] where personal evidence is needed. Include technical questions only where they are relevant to the role.",
        },
        {
          role: "user",
          content: [
            `Job title: ${jobTitle}`,
            `Company: ${input.company?.trim() || "not supplied"}`,
            `Experience level: ${input.experienceLevel?.trim() || "not supplied"}`,
            delimitUntrusted("JOB_DESCRIPTION", input.jobDescription || "not supplied", 6000),
          ].join("\n"),
        },
      ],
    },
    (value) => validateInterviewPack(value, jobTitle)
  );
  return data;
}
