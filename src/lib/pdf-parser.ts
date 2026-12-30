import zlib from "node:zlib";
import type { SyllabusSubject, SyllabusTopic } from "./types";

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  usedToUnicodeCMap: boolean;
}

export interface ParsedSyllabusUnit {
  unitNumber: number;
  unitTitle: string;
  title: string;
  subtopics: string[];
}

export interface ParsedSyllabusSubject {
  code: string;
  name: string;
  units: ParsedSyllabusUnit[];
}

function hexToUtf16String(hex: string): string {
  const clean = hex.trim();
  if (!clean) return "";
  let out = "";
  if (clean.length >= 4 && clean.length % 4 === 0) {
    for (let i = 0; i + 4 <= clean.length; i += 4) {
      const cp = parseInt(clean.slice(i, i + 4), 16);
      if (cp > 0 && cp <= 0xffff) out += String.fromCharCode(cp);
    }
    return out;
  }
  const cp = parseInt(clean, 16);
  if (cp > 0 && cp <= 0xffff) return String.fromCharCode(cp);
  return "";
}

function decodePdfLiteral(literal: string): string {
  return literal
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\b/g, "\b")
    .replace(/\\f/g, "\f")
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

/**
 * Pure-Node PDF text extractor supporting:
 * - FlateDecode compressed streams (zlib.inflateSync)
 * - ToUnicode CMap decoding (beginbfchar & beginbfrange) for custom font encodings
 * - Hex strings (<...>) and literal strings ((...)) in Tj / TJ operators
 * - Clear errors for encrypted, malformed, or scanned/image-only PDFs
 */
export function extractTextFromPdfBuffer(buffer: Buffer): PdfExtractionResult {
  if (!buffer || buffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }

  const raw = buffer.toString("latin1");
  if (!raw.startsWith("%PDF-") && !raw.slice(0, 1024).includes("%PDF-")) {
    throw new Error("Invalid file format. Please upload a valid .pdf syllabus document.");
  }

  if (/\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<</.test(raw)) {
    throw new Error("This PDF is password-protected/encrypted. Please upload an unlocked PDF or paste the syllabus text.");
  }

  const cmap = new Map<string, string>();
  const streams: string[] = [];
  let idx = 0;

  while (idx < raw.length) {
    const s = raw.indexOf("stream", idx);
    if (s === -1) break;
    let start = s + 6;
    if (raw[start] === "\r" && raw[start + 1] === "\n") start += 2;
    else if (raw[start] === "\n" || raw[start] === "\r") start += 1;
    else {
      idx = s + 6;
      continue;
    }
    const e = raw.indexOf("endstream", start);
    if (e === -1) break;

    const slice = buffer.subarray(start, e);
    let text = "";
    try {
      text = zlib.inflateSync(slice).toString("latin1");
    } catch {
      try {
        text = zlib.inflateRawSync(slice).toString("latin1");
      } catch {
        text = slice.toString("latin1");
      }
    }

    streams.push(text);

    if (text.includes("beginbfchar")) {
      for (const blk of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
        for (const m of blk[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
          const decoded = hexToUtf16String(m[2]);
          if (decoded) cmap.set(m[1].toUpperCase(), decoded);
        }
      }
    }

    if (text.includes("beginbfrange")) {
      for (const blk of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
        for (const m of blk[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
          const startCode = parseInt(m[1], 16);
          const endCode = parseInt(m[2], 16);
          const targetStart = parseInt(m[3], 16);
          const width = m[1].length;
          if (endCode >= startCode && endCode - startCode < 512) {
            for (let k = startCode; k <= endCode; k++) {
              const cp = targetStart + (k - startCode);
              if (cp > 0 && cp <= 0xffff) {
                cmap.set(
                  k.toString(16).toUpperCase().padStart(width, "0"),
                  String.fromCharCode(cp)
                );
              }
            }
          }
        }
      }
    }

    idx = e + 9;
  }

  const decodeHex = (hex: string): string => {
    let out = "";
    const step = hex.length >= 4 && hex.length % 4 === 0 ? 4 : 2;
    for (let i = 0; i < hex.length; i += step) {
      const k = hex.slice(i, i + step).toUpperCase();
      if (cmap.has(k)) {
        out += cmap.get(k);
      } else if (step === 2) {
        const cp = parseInt(k, 16);
        if (cp >= 32 && cp <= 126) out += String.fromCharCode(cp);
      }
    }
    return out;
  };

  const pages: string[] = [];
  for (const st of streams) {
    if (!st.includes("BT") || (!st.includes("Tj") && !st.includes("TJ"))) continue;
    const parts: string[] = [];
    const tokenRe = /\[(.*?)\]\s*TJ|<([0-9A-Fa-f]+)>\s*Tj|\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|T[dDm\*]/gs;
    for (const m of st.matchAll(tokenRe)) {
      if (m[0] === "Td" || m[0] === "TD" || m[0] === "Tm" || m[0] === "T*") {
        parts.push("\n");
        continue;
      }
      if (m[1]) {
        for (const p of m[1].matchAll(/<([0-9A-Fa-f]+)>|\(([^()\\]*(?:\\.[^()\\]*)*)\)|(-?\d+(?:\.\d+)?)/g)) {
          if (p[1]) parts.push(decodeHex(p[1]));
          else if (p[2]) parts.push(decodePdfLiteral(p[2]));
          else if (p[3] && Number(p[3]) < -180) parts.push(" ");
        }
      } else if (m[2]) {
        parts.push(decodeHex(m[2]));
      } else if (m[3]) {
        parts.push(decodePdfLiteral(m[3]));
      }
    }
    const pageText = parts
      .join("")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (pageText.length > 0) pages.push(pageText);
  }

  const fullText = pages.join("\n\n").trim();
  if (fullText.replace(/\s+/g, "").length < 20) {
    throw new Error(
      "Could not extract readable text from this PDF (it may be scanned/image-only). Please paste the syllabus text manually in the text box."
    );
  }

  return {
    text: fullText,
    pageCount: pages.length,
    usedToUnicodeCMap: cmap.size > 0,
  };
}

function romanToNumber(roman: string): number | null {
  const map: Record<string, number> = { I: 1, V: 5, X: 10 };
  const up = roman.toUpperCase().trim();
  if (!/^[IVX]+$/.test(up)) return null;
  let total = 0;
  for (let i = 0; i < up.length; i++) {
    const cur = map[up[i]] || 0;
    const next = map[up[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  return total > 0 ? total : null;
}

function splitTopics(rawBody: string): string[] {
  const cleaned = rawBody
    .replace(/\b(TEXT\s*BOOKS?|REFERENCE\s*BOOKS?|COURSE\s*OUTCOMES?|COURSE\s*OBJECTIVES?|CO\d+)[\s\S]*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];

  const chunks = cleaned
    .split(/[,;•|]+|\s+-\s+|\n+/)
    .map((s) => s.replace(/^[-*\d.)\s]+/, "").trim())
    .filter((s) => s.length >= 3 && s.length <= 110);

  const unique: string[] = [];
  for (const c of chunks) {
    if (!unique.includes(c)) unique.push(c);
    if (unique.length >= 10) break;
  }
  return unique;
}

/**
 * Parses extracted syllabus text (from PDF or pasted text) into structured Subjects -> Units -> Topics.
 */
export function parseSyllabusText(
  rawText: string,
  options?: { fallbackSubjectCode?: string; fallbackSubjectName?: string }
): ParsedSyllabusSubject[] {
  const text = rawText.replace(/\r/g, "").trim();
  if (!text) return [];

  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const unitHeadingRe = /^(?:UNIT|CHAPTER|MODULE)\s*[-–:]?\s*([IVX]+|\d+)\s*[-–:.)]?\s*(.*)$/i;
  const courseCodeHeadingRe = /^([A-Z]{2,4}\d{3}[A-Z]{1,2})\s*[:\-–]?\s+([A-Za-z][A-Za-z0-9 &/,()\-]{3,90})$/;

  const parsedSubjects: ParsedSyllabusSubject[] = [];
  let currentSubject: ParsedSyllabusSubject = {
    code: (options?.fallbackSubjectCode || "IMP-101").toUpperCase(),
    name: options?.fallbackSubjectName || "Imported Syllabus Course",
    units: [],
  };

  let currentUnitTitle = "";
  let currentUnitNum = 0;
  let currentUnitLines: string[] = [];

  const flushUnit = () => {
    if (currentUnitNum <= 0) return;
    const body = currentUnitLines.join(" ").trim();
    const subtopics = splitTopics(body);
    const titleBase =
      currentUnitTitle ||
      subtopics.slice(0, 2).join(" & ") ||
      `Unit ${currentUnitNum} Core Concepts`;
    currentSubject.units.push({
      unitNumber: currentUnitNum,
      unitTitle: `Unit ${currentUnitNum}`,
      title: titleBase.slice(0, 120),
      subtopics: subtopics.length > 0 ? subtopics : [titleBase],
    });
    currentUnitTitle = "";
    currentUnitNum = 0;
    currentUnitLines = [];
  };

  const flushSubject = () => {
    flushUnit();
    if (currentSubject.units.length > 0) {
      parsedSubjects.push(currentSubject);
    }
  };

  for (const line of lines) {
    const unitMatch = line.match(unitHeadingRe);
    if (unitMatch) {
      flushUnit();
      const rawNum = unitMatch[1];
      const num = /^\d+$/.test(rawNum) ? Number(rawNum) : romanToNumber(rawNum) || currentSubject.units.length + 1;
      currentUnitNum = num;
      const tail = (unitMatch[2] || "").trim();
      if (tail) {
        if (tail.includes(":") || tail.includes(",") || tail.length > 65) {
          const [head, ...rest] = tail.split(/[:–-]/);
          currentUnitTitle = (head || tail).trim().slice(0, 95);
          if (rest.length > 0) currentUnitLines.push(rest.join(": ").trim());
          else if (tail.length > 45) currentUnitLines.push(tail);
        } else {
          currentUnitTitle = tail;
        }
      }
      continue;
    }

    const codeMatch = line.match(courseCodeHeadingRe);
    if (codeMatch && !/credits|total|semester|year/i.test(codeMatch[2])) {
      // Only split into a new subject if we already captured units or haven't named the first one
      if (currentSubject.units.length > 0) {
        flushSubject();
        currentSubject = {
          code: codeMatch[1].toUpperCase(),
          name: codeMatch[2].trim(),
          units: [],
        };
      } else if (!options?.fallbackSubjectName) {
        currentSubject.code = codeMatch[1].toUpperCase();
        currentSubject.name = codeMatch[2].trim();
      }
      continue;
    }

    if (currentUnitNum > 0) {
      currentUnitLines.push(line);
    }
  }

  flushSubject();

  // If no explicit UNIT headers were detected, create logical units from paragraphs/lines
  if (parsedSubjects.length === 0) {
    const topics = splitTopics(text);
    const grouped: ParsedSyllabusUnit[] = [];
    const chunkSize = 4;
    for (let i = 0; i < topics.length && grouped.length < 8; i += chunkSize) {
      const slice = topics.slice(i, i + chunkSize);
      grouped.push({
        unitNumber: grouped.length + 1,
        unitTitle: `Unit ${grouped.length + 1}`,
        title: slice[0] || `Imported Topic ${grouped.length + 1}`,
        subtopics: slice,
      });
    }
    if (grouped.length > 0) {
      parsedSubjects.push({
        code: (options?.fallbackSubjectCode || "IMP-101").toUpperCase(),
        name: options?.fallbackSubjectName || "Imported Syllabus Course",
        units: grouped,
      });
    }
  }

  return parsedSubjects.slice(0, 12);
}

export function buildCustomSyllabusSubject(params: {
  parsed: ParsedSyllabusSubject;
  streamKey: string;
  stream: SyllabusSubject["stream"];
  sourceFilename: string;
  schoolBoard?: SyllabusSubject["schoolBoard"];
  schoolClass?: string;
  interBoard?: SyllabusSubject["interBoard"];
  interYear?: string;
  interGroup?: SyllabusSubject["interGroups"] extends (infer T)[] | undefined ? T : never;
  engRegulation?: string;
  engYear?: string;
  engSemester?: string;
  engBranch?: string;
}): SyllabusSubject {
  const safeCodeSlug = params.parsed.code.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const subjectId = `custom-${params.streamKey}-${safeCodeSlug}`;
  const topics: SyllabusTopic[] = params.parsed.units.map((u) => ({
    id: `${subjectId}-u${u.unitNumber}`,
    unitNumber: u.unitNumber,
    unitTitle: u.unitTitle,
    title: u.title,
    subtopics: u.subtopics.length > 0 ? u.subtopics : [u.title],
    examWeightage: "Imported Syllabus • Auto-Notes Ready",
    tags: ["custom", "imported-pdf", safeCodeSlug],
    hasProgram: /\b(c|c\+\+|java|python|algorithm|data structure|sql|network|operating system|code)\b/i.test(
      `${params.parsed.name} ${u.title} ${u.subtopics.join(" ")}`
    ),
  }));

  return {
    id: subjectId,
    code: params.parsed.code,
    name: params.parsed.name,
    stream: params.stream,
    subjectType: "Theory",
    schoolBoard: params.schoolBoard,
    schoolClass: params.schoolClass,
    interBoard: params.interBoard,
    interYear: params.interYear,
    interGroups: params.interGroup ? [params.interGroup] : undefined,
    engRegulation: params.engRegulation,
    engYear: params.engYear,
    engSemester: params.engSemester,
    engBranch: params.engBranch,
    creditsOrWeightage: `Imported (${topics.length} Units) • ${params.sourceFilename || "Syllabus Import"}`,
    description: `Auto-parsed from ${params.sourceFilename || "uploaded syllabus"} with generated notes, 2/5/10-mark questions, YouTube & PDF links.`,
    topics,
    isCustom: true,
    sourceFilename: params.sourceFilename || "Manual Paste",
  };
}
