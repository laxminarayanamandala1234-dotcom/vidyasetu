import { getTopicNoteContent } from "@/data/notes-content";
import { getScopedSubjects, SYLLABUS_CATALOG } from "@/data/syllabus-catalog";
import type { LanguageCode, StudentProfile, SyllabusSubject, SyllabusTopic } from "./types";
import { performLiveWebSearch, truncateAtSentenceBoundary, type WebSearchResult } from "./web-search";
import { getGeminiClient } from "./vision";

interface TutorReply {
  content: string;
  detectedDomain: string;
  suggestedTopicId: string | null;
  suggestedSubjectId: string | null;
  suggestedTopicTitle: string | null;
  webSources: WebSearchResult[];
}

const DOMAIN_RULES: { domain: string; keywords: RegExp }[] = [
  {
    domain: "Computer Science — DBMS & SQL",
    keywords: /\b(dbms|rdbms|sql|normali[sz]ation|bcnf|3nf|2nf|acid|serializab|er diagram|b\+ tree|trigger|cursor|join)\b/i,
  },
  {
    domain: "Computer Science — Operating Systems",
    keywords: /\b(os|operating systems?|deadlock|banker|paging|tlb|semaphore|cpu scheduling|round robin|virtual memory|thrashing|context switch)\b/i,
  },
  {
    domain: "Computer Science — Computer Networks",
    keywords: /\b(cn|computer networks?|osi model|tcp\/ip|tcp|udp|ipv4|ipv6|cidr|subnet|routing|ospf|bgp|csma|crc|http|dns|socket)\b/i,
  },
  {
    domain: "Computer Science — Programming, DSA & Algorithms",
    keywords: /\b(dsa|daa|pps|pointer|malloc|calloc|bst|binary search tree|avl|linked list|stack|queue|dijkstra|dynamic programming|knapsack|recursion|java|python|c\+\+|oop|oops|thread|compiler|automata|atcd|dfa|nfa|merge sort|quick sort)\b/i,
  },
  {
    domain: "Computer Science — AI, ML & Cyber Security",
    keywords: /\b(ai|ml|dl|nlp|machine learning|artificial intelligence|deep learning|gradient descent|cnn|lstm|transformer|bert|cryptography|rsa|aes|devops|docker|kubernetes|cyber security|owasp)\b/i,
  },
  {
    domain: "Physics — Mechanics, Optics, Electricity & Quantum",
    keywords: /\b(projectile|newton|momentum|gravitation|thermodynamic|carnot|ohm|kirchhoff|wheatstone|refraction|reflection|optics|magnet|schr[oö]dinger|laser|semiconductor|diode|transistor)\b/i,
  },
  {
    domain: "Mathematics — Algebra, Calculus, Trigonometry & Geometry",
    keywords: /\b(matrix|matrices|eigenvalue|cayley|calculus|limit|derivative|integral|differential equation|trigonometr|quadratic|polynomial|probability|vector|conic|parabola|circle|laplace|pythagoras)\b/i,
  },
  {
    domain: "Chemistry — Atomic Structure, Bonding & Organic",
    keywords: /\b(atom|periodic|bonding|vsepr|mole|stoichiometry|acid|base|ph|electrochemistry|nernst|kinetics|organic|hydrocarbon|alkane|polymer|metallurgy|coordination|solution)\b/i,
  },
  {
    domain: "Biology — Botany, Zoology, Genetics & Physiology",
    keywords: /\b(cell|mitosis|meiosis|dna|rna|lac operon|photosynthesis|respiration|plant|animal|tissue|heart|nephron|biotech|pcr|ecosystem|heredity|evolution)\b/i,
  },
  {
    domain: "Commerce, Accountancy & Economics",
    keywords: /\b(commerce|account|journal|ledger|brs|trial balance|balance sheet|partnership|demand|supply|elasticity|national income|inflation|gdp|banking|entrepreneur)\b/i,
  },
  {
    domain: "Social Studies, History, Civics & Geography",
    keywords: /\b(constitution|fundamental rights|parliament|democracy|monsoon|latitude|longitude|freedom movement|telangana|andhra|maurya|gupta|mughal|vijayanagara|kakatiya|world war)\b/i,
  },
  {
    domain: "Languages & Literature (Telugu / Hindi / English)",
    keywords: /\b(telugu|hindi|english|poem|prose|grammar|tenses|sandhi|samasa|alankara|తెలుగు|हिन्दी|పద్యం|व्याकरण)\b/i,
  },
];

const QUERY_STOPWORDS = new Set([
  "what", "is", "are", "was", "were", "the", "a", "an", "in", "of", "for", "to", "and",
  "or", "on", "with", "by", "about", "explain", "define", "notes", "give", "me", "tell",
  "how", "why", "when", "where", "which", "can", "you", "please", "write", "short", "long",
  "mark", "marks", "question", "questions", "topic", "unit", "chapter", "meaning", "definition",
]);

const SUBJECT_ALIAS_MAP: Record<string, string[]> = {
  os: ["operating systems", "cs402pc"],
  dbms: ["database management systems", "cs305pc"],
  rdbms: ["database management systems", "cs305pc"],
  cn: ["computer networks", "cs404pc"],
  daa: ["algorithm design and analysis", "cs403pc"],
  atcd: ["automata theory and compiler design", "cs501pc"],
  toc: ["automata theory and compiler design", "cs501pc"],
  coa: ["computer organization and architecture", "cs401pc"],
  ds: ["data structures", "cs205es"],
  dsa: ["data structures", "algorithm design and analysis"],
  pps: ["programming for problem solving", "cs105es"],
  oop: ["object oriented programming", "cs303pc"],
  oops: ["object oriented programming", "cs303pc"],
  ml: ["machine learning", "cs405pc"],
  ai: ["artificial intelligence", "cs502pc"],
  dl: ["deep learning", "cs602pc"],
  nlp: ["natural language processing", "cs701pc"],
  se: ["software engineering", "cs304pc"],
  dm: ["discrete mathematics", "cs302pc"],
  edc: ["electronic devices and circuits", "ec104es"],
  cosm: ["computer oriented statistical methods", "ma401pc"],
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasWholeWord(text: string, token: string): boolean {
  const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(token)}(?:$|[^\\p{L}\\p{N}])`, "iu");
  return re.test(text);
}

export function detectDomain(query: string, matchedSubject?: SyllabusSubject): string {
  for (const rule of DOMAIN_RULES) {
    if (rule.keywords.test(query)) {
      return rule.domain;
    }
  }
  if (matchedSubject) {
    return `${matchedSubject.name} (${matchedSubject.code})`;
  }
  return "General Academic & Entrance Studies";
}

function findBestTopicMatch(
  query: string,
  profile: StudentProfile
): { subject: SyllabusSubject; topic: SyllabusTopic; score: number } | null {
  const q = query.trim().toLowerCase();
  const academic = getScopedSubjects(profile, "academic");
  const comp = profile.competitiveTrack !== "none" ? getScopedSubjects(profile, "competitive") : [];
  const scoped = [...academic, ...comp];
  const candidates = scoped.length > 0 ? scoped : SYLLABUS_CATALOG;

  const rawWords = q
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}_-]+/gu, ""))
    .filter((w) => w.length >= 2 && !QUERY_STOPWORDS.has(w));

  const expandedTargets: string[] = [];
  for (const w of rawWords) {
    const aliases = SUBJECT_ALIAS_MAP[w];
    if (aliases) expandedTargets.push(...aliases);
  }
  const cleanPhrase = rawWords.join(" ").trim();

  let bestScore = 0;
  let bestPair: { subject: SyllabusSubject; topic: SyllabusTopic; score: number } | null = null;

  for (const pool of [candidates, SYLLABUS_CATALOG]) {
    const isScopedPool = pool === candidates;
    for (const subject of pool) {
      const subjNameLower = subject.name.toLowerCase();
      const subjCodeLower = subject.code.toLowerCase();

      for (const topic of subject.topics) {
        let score = 0;
        const titleLower = topic.title.toLowerCase();
        const unitLower = topic.unitTitle.toLowerCase();
        const subsLower = topic.subtopics.join(" ").toLowerCase();
        const tagsLower = topic.tags.join(" ").toLowerCase();

        // Exact course code or subject name / alias match
        for (const w of rawWords) {
          if (w === subjCodeLower) score += 32;
          if (hasWholeWord(subjNameLower, w)) score += 16;
        }
        for (const aliasTarget of expandedTargets) {
          if (subjNameLower.includes(aliasTarget) || subjCodeLower === aliasTarget) {
            score += 28;
          }
          if (titleLower.includes(aliasTarget) || subsLower.includes(aliasTarget)) {
            score += 18;
          }
        }

        // Exact phrase match in topic title or subtopics
        if (cleanPhrase.length >= 3) {
          if (titleLower.includes(cleanPhrase)) score += 20;
          if (subsLower.includes(cleanPhrase)) score += 16;
          if (unitLower.includes(cleanPhrase)) score += 12;
          if (subjNameLower.includes(cleanPhrase)) score += 18;
        }

        // Whole-word token matching (prevents "os" matching "analysis" or "cost")
        for (const word of rawWords) {
          if (hasWholeWord(titleLower, word)) score += 8;
          if (hasWholeWord(subsLower, word)) score += 7;
          if (hasWholeWord(unitLower, word)) score += 5;
          if (hasWholeWord(tagsLower, word)) score += 3;
        }

        if (score > 0 && isScopedPool) {
          score += 4;
        }

        if (score > bestScore) {
          bestScore = score;
          bestPair = { subject, topic, score };
        }
      }
    }
    if (bestPair && bestScore >= 16) break;
  }

  return bestPair;
}

export async function generateTutorReply(params: {
  query: string;
  language: LanguageCode;
  profile: StudentProfile;
  activeTopicId?: string;
}): Promise<TutorReply> {
  const { query, language, profile } = params;
  const match = findBestTopicMatch(query, profile);
  const detectedDomain = detectDomain(query, match?.subject);

  // Build disambiguated search query when short acronyms or raw notes are given
  let disambiguatedSearch = query;
  if (/\bwhat\s+is\s+os\b|\bos\b/i.test(query) && detectedDomain.includes("Operating Systems")) {
    disambiguatedSearch = "Operating system computing process scheduling memory management";
  } else if (/\bwhat\s+is\s+dbms\b|\bdbms\b/i.test(query)) {
    disambiguatedSearch = "Database management system relational SQL normalization";
  } else if (/\bwhat\s+is\s+cn\b|\bcomputer networks\b/i.test(query)) {
    disambiguatedSearch = "Computer network OSI model TCP/IP packet switching";
  } else if (query.length > 140 && match) {
    disambiguatedSearch = `${match.subject.name} ${match.topic.title}`;
  } else if (match && match.score >= 16 && query.split(/\s+/).length <= 5) {
    disambiguatedSearch = `${match.subject.name} ${match.topic.title}`;
  }

  const webPromise = performLiveWebSearch(query, {
    disambiguatedQuery: disambiguatedSearch,
    originalQuery: query,
  });

  const note = match && match.score >= 8 ? getTopicNoteContent(match.topic.id) : null;
  const webData = await webPromise;

  // Optional Gemini API synthesis via @google/genai when key is available
  const geminiClient = getGeminiClient();
  if (geminiClient) {
    try {
      const langName = language === "te" ? "Telugu" : language === "hi" ? "Hindi" : "English";
      const modelName =
        process.env.GEMINI_MODEL?.trim() ||
        process.env.VISION_MODEL?.trim() ||
        "gemini-3.5-flash-lite";
      const prompt = `You are VidyaSetu Study Tutor.
Detected Domain: ${detectedDomain}
Active Student Stream: ${profile.stream}
Web Context: ${webData.webAnswer.slice(0, 700)}
Matched Syllabus Note: ${note ? `${note.topicTitle} — ${note.concise5Mark.definition}` : "General query"}

User input (topic, question, or raw notes):
${query}

Respond strictly in ${langName} with well-structured study notes using these headings:
1. Domain & Topic
2. Key Definitions & Core Concepts
3. Step-by-Step Explanation / Formulas / Code Summary
4. Exam Key Points (5-Mark / 10-Mark Ready)`;

      const resp = await geminiClient.models.generateContent({
        model: modelName,
        contents: prompt,
      });
      const text = (resp.text || "").trim();
      if (text) {
        return {
          content: text,
          detectedDomain,
          suggestedTopicId: match?.topic.id || null,
          suggestedSubjectId: match?.subject.id || null,
          suggestedTopicTitle: match?.topic.title || null,
          webSources: webData.webResults.slice(0, 3),
        };
      }
    } catch {
      // Fall back smoothly to structured deterministic + live-web grounded notes
    }
  }

  const wantsProgram =
    /program|code|trace|run|algorithm|syntax|ప్రోగ్రామ్|प्रोग्राम/i.test(query);

  const webSummaryBlock =
    webData.webAnswer && !webData.webAnswer.startsWith("No instant web summary")
      ? truncateAtSentenceBoundary(webData.webAnswer, 640)
      : "";

  let content = "";

  if (note) {
    const ml = note.multilingual[language];
    const points = note.concise5Mark.keyPoints.map((p) => `• ${p}`).join("\n");
    const traceBlock =
      wantsProgram && note.program
        ? `\n\n💻 **Step-by-Step Code Trace (${note.program.language} — ${note.program.filename}):**\n` +
          note.program.steps.map((s) => `${s.step}. [${s.lineRef}] ${s.action} → ${s.variables}`).join("\n") +
          `\n⏱️ Time: ${note.program.timeComplexity} | Space: ${note.program.spaceComplexity}`
        : "";

    if (language === "te") {
      content = [
        `🏷️ **గుర్తించిన విభాగం (Domain):** ${detectedDomain}`,
        `📌 **అంశం:** ${note.topicTitle} (${note.subjectName})`,
        ``,
        `📖 **నిర్వచనం & సారాంశం:**\n${ml.summary}`,
        webSummaryBlock ? `\n🌐 **వెబ్ / గూగుల్ సమాచారం:**\n${webSummaryBlock}` : "",
        ``,
        `📝 **పరీక్షా ముఖ్య అంశాలు (Structured Notes):**\n${points}`,
        `\n📐 **సూత్రం / సింటాక్స్:** ${note.concise5Mark.formulaOrSyntax}`,
        `🔑 **ముఖ్యమైన చిట్కా:** ${ml.keyTakeaway}`,
        traceBlock,
      ]
        .filter(Boolean)
        .join("\n");
    } else if (language === "hi") {
      content = [
        `🏷️ **पहचाना गया विषय-क्षेत्र (Domain):** ${detectedDomain}`,
        `📌 **विषय:** ${note.topicTitle} (${note.subjectName})`,
        ``,
        `📖 **परिभाषा और सार:**\n${ml.summary}`,
        webSummaryBlock ? `\n🌐 **वेब / गूगल संदर्भ:**\n${webSummaryBlock}` : "",
        ``,
        `📝 **परीक्षा उपयोगी मुख्य बिंदु (Structured Notes):**\n${points}`,
        `\n📐 **मुख्य सूत्र / सिंटैक्स:** ${note.concise5Mark.formulaOrSyntax}`,
        `🔑 **मुख्य निष्कर्ष:** ${ml.keyTakeaway}`,
        traceBlock,
      ]
        .filter(Boolean)
        .join("\n");
    } else {
      content = [
        `🏷️ **Detected Domain:** ${detectedDomain}`,
        `📌 **Matched Topic:** ${note.topicTitle} (${note.subjectName})`,
        ``,
        `📖 **Definition & Core Concept:**\n${note.concise5Mark.definition}`,
        webSummaryBlock ? `\n🌐 **Live Web / Search Grounding:**\n${webSummaryBlock}` : "",
        ``,
        `📝 **Structured Study Notes (Exam-Ready):**\n${points}`,
        `\n📐 **Formula / Core Syntax:** \`${note.concise5Mark.formulaOrSyntax}\``,
        `🎯 **Exam Tip:** ${note.concise5Mark.examTip}`,
        traceBlock,
      ]
        .filter(Boolean)
        .join("\n");
    }
  } else {
    // Raw pasted notes or general topic not matching a specific syllabus ID strongly
    const bulletLines = query
      .split(/[\n.;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 6)
      .slice(0, 5)
      .map((s) => `• ${s}`)
      .join("\n");

    if (language === "te") {
      content = [
        `🏷️ **గుర్తించిన విభాగం (Domain):** ${detectedDomain}`,
        `📌 **వివరణ & స్ట్రక్చర్డ్ నోట్స్:**`,
        webSummaryBlock || `మీరు పంపిన "${query.slice(0, 80)}" అంశంపై ముఖ్యాంశాలు క్రింద ఇవ్వబడ్డాయి:`,
        bulletLines ? `\n📝 **ముఖ్యాంశాలు:**\n${bulletLines}` : "",
        `\n🎯 **పరీక్షా సూచన:** నిర్వచనం, ముఖ్య సూత్రాలు మరియు ఒక ఉదాహరణతో సమాధానాన్ని రాయండి.`,
      ]
        .filter(Boolean)
        .join("\n");
    } else if (language === "hi") {
      content = [
        `🏷️ **पहचाना गया डोमेन:** ${detectedDomain}`,
        `📌 **संरचित अध्ययन नोट्स (Structured Notes):**`,
        webSummaryBlock || `आपके विषय "${query.slice(0, 80)}" पर व्यवस्थित नोट्स:`,
        bulletLines ? `\n📝 **मुख्य बिंदु:**\n${bulletLines}` : "",
        `\n🎯 **परीक्षा सुझाव:** पहले परिभाषा, फिर मुख्य नियम/सूत्र और एक हल किया उदाहरण लिखें।`,
      ]
        .filter(Boolean)
        .join("\n");
    } else {
      content = [
        `🏷️ **Detected Domain:** ${detectedDomain}`,
        `📌 **Structured Study Notes & Explanation:**`,
        webSummaryBlock || `Structured breakdown for your query "${query.slice(0, 90)}":`,
        bulletLines ? `\n📝 **Key Concepts Extracted:**\n${bulletLines}` : "",
        `\n🎯 **Exam-Ready Structure:** Open with a 2-line definition in ${detectedDomain}, derive/explain the core steps clearly, and verify with an example or diagram.`,
      ]
        .filter(Boolean)
        .join("\n");
    }
  }

  return {
    content,
    detectedDomain,
    suggestedTopicId: match?.topic.id || null,
    suggestedSubjectId: match?.subject.id || null,
    suggestedTopicTitle: match?.topic.title || null,
    webSources: webData.webResults.slice(0, 3),
  };
}
