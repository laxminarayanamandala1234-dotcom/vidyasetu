import type { StudyPlanBlock, TopicNoteContent } from "./types";

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatNoteForWhatsApp(note: TopicNoteContent, shareUrl?: string): string {
  const takeaways = note.concise5Mark.keyPoints.slice(0, 3).map((pt) => `• ${pt}`).join("\n");
  return [
    `*VidyaSetu Study Note* 📚`,
    `*Subject:* ${note.subjectName}`,
    `*Topic:* ${note.topicTitle} (${note.unitLabel})`,
    ``,
    `*Key Takeaways:*`,
    takeaways,
    ``,
    `*Formula / Core Syntax:* ${note.concise5Mark.formulaOrSyntax}`,
    shareUrl ? `\n🔗 View full notes & diagrams: ${shareUrl}` : `\nStudy smarter on VidyaSetu!`,
  ].join("\n");
}

export function formatProgramForWhatsApp(note: TopicNoteContent, shareUrl?: string): string {
  if (!note.program) return formatNoteForWhatsApp(note, shareUrl);
  const p = note.program;
  const snippet = p.code.split("\n").slice(0, 14).join("\n");
  return [
    `*VidyaSetu ${p.language} Program* 💻`,
    `*Topic:* ${p.title} (${note.subjectName})`,
    `\`\`\`\n${snippet}\n\`\`\``,
    `*Sample Output:* ${p.sampleOutput}`,
    `*Complexity:* Time ${p.timeComplexity} | Space ${p.spaceComplexity}`,
    shareUrl ? `🔗 Full step-by-step trace: ${shareUrl}` : `Run & trace on VidyaSetu!`,
  ].join("\n");
}

export function formatStudyPlanForWhatsApp(
  studentName: string,
  blocks: StudyPlanBlock[],
  shareUrl?: string
): string {
  const lines = blocks.slice(0, 6).map(
    (b) => `${b.completed ? "✅" : "🕒"} ${b.dayLabel} ${b.startTime} (${b.durationMins}m) — ${b.subjectName}: ${b.topicTitle}`
  );
  return [
    `*${studentName}'s VidyaSetu Study Plan* 📅`,
    ...lines,
    blocks.length > 6 ? `...and ${blocks.length - 6} more blocks` : "",
    shareUrl ? `\n🔗 Open shared timetable: ${shareUrl}` : `\nPlan & focus with VidyaSetu!`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function formatChallengeForWhatsApp(params: {
  studentName: string;
  subjectName: string;
  topicTitle: string;
  score: number;
  total: number;
  accuracy: number;
  mode: "mcq" | "coding";
  shareUrl?: string;
}): string {
  return [
    `*VidyaSetu ${params.mode === "coding" ? "Coding" : "MCQ"} Challenge!* 🏆`,
    `${params.studentName} scored *${params.score}/${params.total}* (${params.accuracy}% accuracy) on *${params.subjectName} — ${params.topicTitle}*!`,
    ``,
    `Think you can beat this score? Jump into the same topic on VidyaSetu!`,
    params.shareUrl ? `🔗 Challenge details: ${params.shareUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
