import type { ExamQuestionItem, TopicNoteContent, TopicPdfResource, TopicYouTubeResource } from "./types";

export function buildExamQuestionsForNote(note: Pick<
  TopicNoteContent,
  "subjectName" | "topicTitle" | "unitLabel" | "concise5Mark" | "detailed10Mark"
>): {
  twoMark: ExamQuestionItem[];
  fiveMark: ExamQuestionItem[];
  tenMark: ExamQuestionItem[];
} {
  const { subjectName, topicTitle, unitLabel, concise5Mark, detailed10Mark } = note;
  const firstPoint = concise5Mark.keyPoints[0] || concise5Mark.definition;
  const secondPoint = concise5Mark.keyPoints[1] || concise5Mark.examTip;

  const twoMark: ExamQuestionItem[] = [
    {
      question: `Define ${topicTitle}.`,
      answer: concise5Mark.definition,
    },
    {
      question: `State the key formula, rule, or syntax used in ${topicTitle}.`,
      answer: concise5Mark.formulaOrSyntax,
    },
    {
      question: `Mention two important points or properties of ${topicTitle} (${unitLabel}).`,
      answer: `${firstPoint} ${secondPoint}`.trim(),
    },
  ];

  const fiveMark: ExamQuestionItem[] = [
    {
      question: `Explain ${topicTitle} with its key points and exam formula/syntax.`,
      answer: [
        `Definition: ${concise5Mark.definition}`,
        ...concise5Mark.keyPoints.map((p, i) => `${i + 1}. ${p}`),
        `Key Formula / Syntax: ${concise5Mark.formulaOrSyntax}`,
      ].join("\n"),
    },
    {
      question: `Give a worked example illustrating ${topicTitle} and mention common mistakes to avoid.`,
      answer: `Worked Example: ${detailed10Mark.workedExample}\nCommon Mistakes: ${detailed10Mark.commonMistakes.join(" | ")}`,
    },
  ];

  const tenMark: ExamQuestionItem[] = [
    {
      question: `Discuss ${topicTitle} in detail (${subjectName}) with principles, structured explanation, worked example, and applications.`,
      answer: [
        detailed10Mark.introduction,
        ...detailed10Mark.sections.map(
          (sec) => `${sec.heading}:\n${sec.points.map((pt) => `• ${pt}`).join("\n")}`
        ),
        `Worked Example: ${detailed10Mark.workedExample}`,
        `Common Mistakes to Avoid: ${detailed10Mark.commonMistakes.join(" | ")}`,
        `Examiner Tip: ${concise5Mark.examTip}`,
      ].join("\n\n"),
    },
  ];

  return { twoMark, fiveMark, tenMark };
}

export function buildTopicResources(params: {
  subjectName: string;
  topicTitle: string;
  unitLabel: string;
}): {
  youtubeLinks: TopicYouTubeResource[];
  pdfLinks: TopicPdfResource[];
} {
  const { subjectName, topicTitle, unitLabel } = params;
  const cleanSub = subjectName.replace(/\(.*?\)/g, "").trim();
  const baseQuery = `${topicTitle} ${cleanSub}`.trim();

  const youtubeLinks: TopicYouTubeResource[] = [
    {
      title: `${topicTitle} — Complete Lecture (${cleanSub})`,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${baseQuery} full lecture explanation`)}`,
      channel: "YouTube Lectures",
      kind: "search",
    },
    {
      title: `${topicTitle} — One-Shot Revision & Exam Problems`,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${baseQuery} one shot important questions`)}`,
      channel: "Exam Revision",
      kind: "search",
    },
    {
      title: `${topicTitle} — Telugu / Hindi Explanation`,
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${baseQuery} telugu hindi explanation`)}`,
      channel: "Multilingual",
      kind: "search",
    },
  ];

  const pdfLinks: TopicPdfResource[] = [
    {
      title: `Save / Print "${topicTitle}" Notes as PDF`,
      description: `Opens print-ready PDF view with definition, key points, diagram, code trace, and 2/5/10-mark Q&A for ${unitLabel}.`,
      kind: "print",
    },
    {
      title: `Search "${cleanSub} — ${topicTitle}" PDF Notes Online`,
      url: `https://www.google.com/search?q=${encodeURIComponent(`${baseQuery} notes filetype:pdf`)}`,
      description: `Find downloadable textbook chapters, lecture slides, and university PDF notes strictly for ${topicTitle}.`,
      kind: "reference",
    },
    {
      title: `Official Syllabus & Model Papers PDF Search`,
      url: `https://www.google.com/search?q=${encodeURIComponent(`${subjectName} syllabus model paper filetype:pdf`)}`,
      description: `Search official syllabus documents and previous year question papers for ${subjectName}.`,
      kind: "syllabus",
    },
  ];

  return { youtubeLinks, pdfLinks };
}
