import type {
  CompetitiveTrack,
  InterBoard,
  InterGroup,
  SchoolBoard,
  StudentProfile,
  SyllabusMode,
  SyllabusSubject,
} from "@/lib/types";

export interface CurriculumOutline {
  name: string;
  code: string;
  topics: readonly string[];
}

export interface CurriculumTrackDefinition {
  id: string;
  family: "school" | "inter" | "engineering" | "competitive";
  label: string;
  schoolBoard?: SchoolBoard;
  interBoard?: InterBoard;
  regulation?: string;
  competitiveTrack?: Exclude<CompetitiveTrack, "none">;
  classes?: readonly string[];
  groups?: readonly InterGroup[];
  branches?: readonly string[];
  subjectOutlines?: readonly CurriculumOutline[];
}

export interface CurriculumScopeSelection {
  trackId: string;
  level?: string;
  group?: InterGroup;
  branch?: string;
  year?: string;
  semester?: string;
}

export interface CurriculumScopeOption {
  value: string;
  label: string;
  selection: CurriculumScopeSelection;
}

type ProfileCurriculum = Pick<
  StudentProfile,
  "stream" | "schoolBoard" | "schoolClass" | "interBoard" | "interYear" | "interGroup" |
  "engRegulation" | "engYear" | "engSemester" | "engBranch"
> & Partial<Pick<StudentProfile, "competitiveTrack">>;

const outline = (name: string, code: string, topics: string): CurriculumOutline => ({
  name,
  code,
  topics: topics.split("|").map((topic) => topic.trim()).filter(Boolean),
});

const SCHOOL_CLASSES = ["5", "6", "7", "8", "9", "10"] as const;
export const INTER_GROUPS: readonly InterGroup[] = ["MPC", "BiPC", "CEC", "MEC", "HEC", "ACE"];
export const BTECH_BRANCHES = ["CSE", "IT", "AIML", "DS", "ECE", "EEE", "MECH", "CIVIL"] as const;
export const BTECH_YEARS = ["1", "2", "3", "4"] as const;
export const BTECH_SEMESTERS = ["1", "2"] as const;

const SCHOOL_OUTLINES: readonly CurriculumOutline[] = [
  outline("Mathematics", "MATH", "Number systems and operations|Algebra and equations|Geometry and mensuration|Statistics and probability"),
  outline("Science", "SCI", "Matter and materials|Force, motion and energy|Life processes and ecosystems|Earth and environmental science"),
  outline("Social Science", "SOC", "History and culture|Geography and resources|Civics and government|Economics and society"),
  outline("English", "ENG", "Reading comprehension|Grammar and sentence structure|Writing and communication"),
];

const INTER_GROUP_OUTLINES: Record<InterGroup, readonly CurriculumOutline[]> = {
  MPC: [
    outline("Mathematics", "MATH", "Functions and algebra|Trigonometry|Calculus|Coordinate geometry"),
    outline("Physics", "PHY", "Units and mechanics|Waves and oscillations|Electricity and magnetism|Modern physics"),
    outline("Chemistry", "CHEM", "Atomic structure and bonding|States of matter and solutions|Chemical equilibrium|Organic chemistry"),
  ],
  BiPC: [
    outline("Botany", "BOT", "Plant diversity and morphology|Plant anatomy and physiology|Genetics and biotechnology|Ecology"),
    outline("Zoology", "ZOO", "Animal diversity and organization|Human physiology|Reproduction and development|Evolution and health"),
    outline("Physics", "PHY", "Mechanics and waves|Thermal physics|Electricity and magnetism|Optics and modern physics"),
    outline("Chemistry", "CHEM", "Atomic structure and bonding|Solutions and equilibrium|Organic chemistry|Biomolecules"),
  ],
  CEC: [
    outline("Civics", "CIV", "Constitution and rights|Government institutions|Democracy and elections|Public policy"),
    outline("Economics", "ECO", "Demand and supply|National income|Money and banking|Development and public finance"),
    outline("Commerce", "COM", "Business organization|Accounting fundamentals|Trade and services|Business finance"),
  ],
  MEC: [
    outline("Mathematics", "MATH", "Sets and functions|Algebra and calculus|Statistics|Financial mathematics"),
    outline("Economics", "ECO", "Demand and supply|National income|Money and banking|Development and public finance"),
    outline("Commerce", "COM", "Business organization|Accounting fundamentals|Trade and services|Business finance"),
  ],
  HEC: [
    outline("History", "HIS", "Ancient and medieval societies|Modern India|World history|Telangana and Andhra history"),
    outline("Economics", "ECO", "Demand and supply|National income|Money and banking|Development and public finance"),
    outline("Civics", "CIV", "Constitution and rights|Government institutions|Democracy and elections|Public policy"),
  ],
  ACE: [
    outline("Accountancy", "ACC", "Journal and ledger|Trial balance and final accounts|Partnership accounts|Company accounts"),
    outline("Commerce", "COM", "Business organization|Accounting fundamentals|Trade and services|Business finance"),
    outline("Economics", "ECO", "Demand and supply|National income|Money and banking|Development and public finance"),
  ],
};

const BRANCH_OUTLINES: Record<string, readonly CurriculumOutline[]> = {
  CSE: [
    outline("Programming and Data Structures", "PDS", "Programming fundamentals|Arrays, lists and trees|Graphs and hashing|Algorithm analysis"),
    outline("Database Management Systems", "DBMS", "Relational model and SQL|Normalization|Transactions and concurrency|Indexing and query processing"),
    outline("Operating Systems", "OS", "Processes and threads|CPU scheduling|Memory management|File systems and deadlocks"),
    outline("Computer Networks", "CN", "Network models and addressing|Routing and switching|Transport protocols|Application protocols and security"),
  ],
  IT: [
    outline("Programming and Data Structures", "PDS", "Programming fundamentals|Arrays, lists and trees|Graphs and hashing|Algorithm analysis"),
    outline("Database Systems", "DBS", "Relational model and SQL|Normalization|Transactions|Indexing and query processing"),
    outline("Web Technologies", "WEB", "HTML and CSS|Client-side programming|Server-side APIs|Web security and deployment"),
    outline("Computer Networks", "CN", "Network models and addressing|Routing and switching|Transport protocols|Application protocols and security"),
  ],
  AIML: [
    outline("Artificial Intelligence", "AI", "State-space search|Knowledge representation|Planning and inference|Responsible AI"),
    outline("Machine Learning", "ML", "Regression and classification|Model evaluation|Clustering and dimensionality reduction|Neural networks"),
    outline("Probability and Statistics", "STAT", "Probability distributions|Estimation and hypothesis testing|Linear algebra|Optimization"),
    outline("Deep Learning", "DL", "Neural network fundamentals|Convolutional networks|Sequence models|Training and regularization"),
  ],
  DS: [
    outline("Statistics and Probability", "STAT", "Descriptive statistics|Probability distributions|Inference and testing|Regression"),
    outline("Data Engineering", "DE", "Data modeling|ETL pipelines|Distributed processing|Data quality and governance"),
    outline("Machine Learning", "ML", "Regression and classification|Model evaluation|Clustering|Feature engineering"),
    outline("Data Visualization", "DV", "Visual encodings|Exploratory analysis|Dashboards|Communicating data insights"),
  ],
  ECE: [
    outline("Electronic Circuits", "EC", "Diodes and rectifiers|BJT and MOSFET circuits|Amplifiers|Feedback and oscillators"),
    outline("Signals and Systems", "SS", "Signal classification|LTI systems|Fourier analysis|Laplace and Z transforms"),
    outline("Digital Systems", "DS", "Boolean algebra|Combinational circuits|Sequential circuits|State machines"),
    outline("Communication Systems", "COM", "Modulation|Noise and detection|Digital communication|Information theory"),
  ],
  EEE: [
    outline("Circuit Theory", "CT", "Network laws and theorems|AC steady state|Transient analysis|Two-port networks"),
    outline("Electrical Machines", "EM", "Transformers|DC machines|Induction machines|Synchronous machines"),
    outline("Power Systems", "PS", "Generation and transmission|Load flow|Fault analysis|Protection and stability"),
    outline("Control Systems", "CS", "System modeling|Time response|Stability analysis|Frequency response and controllers"),
  ],
  MECH: [
    outline("Engineering Mechanics", "EM", "Statics and force systems|Kinematics|Kinetics and energy|Friction and mechanisms"),
    outline("Thermodynamics", "TH", "Properties and first law|Second law and entropy|Power cycles|Refrigeration"),
    outline("Manufacturing Processes", "MP", "Casting and forming|Machining|Joining processes|Modern manufacturing"),
    outline("Strength of Materials", "SOM", "Stress and strain|Bending and torsion|Deflection|Failure theories"),
  ],
  CIVIL: [
    outline("Structural Analysis", "SA", "Determinacy and equilibrium|Beams and frames|Deflection methods|Influence lines"),
    outline("Geotechnical Engineering", "GE", "Soil properties|Permeability and seepage|Consolidation|Shear strength and foundations"),
    outline("Environmental Engineering", "EE", "Water quality and treatment|Wastewater treatment|Air pollution|Solid waste management"),
    outline("Transportation Engineering", "TE", "Highway alignment|Geometric design|Pavement materials|Traffic engineering"),
  ],
};

const COMPETITIVE_EXAMS: readonly {
  track: Exclude<CompetitiveTrack, "none">;
  label: string;
  subjects: readonly CurriculumOutline[];
}[] = [
  { track: "jee", label: "JEE Main", subjects: [
    outline("Mathematics", "MATH", "Quadratic equations and complex numbers|Calculus and differential equations|Vectors and 3D geometry|Probability and sequences"),
    outline("Physics", "PHY", "Mechanics and rotational motion|Electrostatics and current electricity|Optics and waves|Modern physics"),
    outline("Chemistry", "CHEM", "Mole concept and chemical equilibrium|Atomic structure and bonding|Organic reaction mechanisms|Coordination compounds"),
  ] },
  { track: "jee-advanced", label: "JEE Advanced", subjects: [
    outline("Mathematics", "MATH", "Advanced algebra and inequalities|Multivariable calculus|Conic sections and vectors|Probability and combinatorics"),
    outline("Physics", "PHY", "Rigid body dynamics|Electromagnetism and induction|Thermodynamics and kinetic theory|Wave optics and modern physics"),
    outline("Chemistry", "CHEM", "Chemical bonding and energetics|Equilibrium and electrochemistry|Organic synthesis and stereochemistry|Coordination chemistry"),
  ] },
  { track: "eamcet", label: "EAMCET (Legacy)", subjects: [
    outline("Mathematics", "MATH", "Algebra and matrices|Trigonometry|Calculus|Coordinate geometry"),
    outline("Physics", "PHY", "Mechanics|Thermal physics|Electricity and magnetism|Optics and modern physics"),
    outline("Chemistry", "CHEM", "Atomic structure|Chemical bonding|Equilibrium|Organic chemistry"),
  ] },
  { track: "tg-eapcet", label: "TG EAPCET (EAMCET)", subjects: [
    outline("Mathematics", "MATH", "Algebra and matrices|Trigonometry|Calculus|Coordinate geometry"),
    outline("Physics", "PHY", "Mechanics|Thermal physics|Electricity and magnetism|Optics and modern physics"),
    outline("Chemistry", "CHEM", "Atomic structure|Chemical bonding|Equilibrium|Organic chemistry"),
  ] },
  { track: "ap-eapcet", label: "AP EAPCET (EAMCET)", subjects: [
    outline("Mathematics", "MATH", "Algebra and matrices|Trigonometry|Calculus|Coordinate geometry"),
    outline("Physics", "PHY", "Mechanics|Thermal physics|Electricity and magnetism|Optics and modern physics"),
    outline("Chemistry", "CHEM", "Atomic structure|Chemical bonding|Equilibrium|Organic chemistry"),
  ] },
  { track: "neet", label: "NEET UG", subjects: [
    outline("Physics", "PHY", "Mechanics and fluids|Thermodynamics and waves|Electrostatics and circuits|Optics and modern physics"),
    outline("Chemistry", "CHEM", "Physical chemistry and equilibrium|Chemical bonding|Organic chemistry|Coordination compounds"),
    outline("Biology", "BIO", "Cell biology and genetics|Human physiology|Plant physiology|Ecology and evolution"),
  ] },
  { track: "bitsat", label: "BITSAT", subjects: [
    outline("Physics", "PHY", "Mechanics|Electricity and magnetism|Optics and waves|Modern physics"),
    outline("Chemistry", "CHEM", "Physical chemistry|Inorganic bonding|Organic reactions|Biomolecules"),
    outline("Mathematics", "MATH", "Algebra|Calculus|Coordinate geometry|Probability"),
    outline("English and Logical Reasoning", "ELR", "Grammar and vocabulary|Reading comprehension|Verbal reasoning|Analytical reasoning"),
  ] },
  { track: "cuet-ug", label: "CUET UG", subjects: [
    outline("Language", "LANG", "Reading comprehension|Vocabulary and usage|Grammar|Verbal ability"),
    outline("Domain Subjects", "DOMAIN", "Core subject concepts|Application-based questions|Data interpretation|Curriculum-aligned practice"),
    outline("General Test", "GT", "General knowledge|Quantitative aptitude|Logical reasoning|Current affairs"),
  ] },
  { track: "polycet", label: "POLYCET", subjects: [
    outline("Mathematics", "MATH", "Number systems and algebra|Geometry and mensuration|Trigonometry|Statistics"),
    outline("Physics", "PHY", "Motion and force|Heat and energy|Electricity|Light and sound"),
    outline("Chemistry", "CHEM", "Matter and atomic structure|Acids, bases and salts|Metals and non-metals|Carbon compounds"),
  ] },
  { track: "ecet", label: "ECET", subjects: [
    outline("Mathematics", "MATH", "Differential calculus|Integral calculus|Matrices and vectors|Probability"),
    outline("Physics", "PHY", "Mechanics|Thermal physics|Electricity and magnetism|Optics"),
    outline("Engineering Branch Core", "CORE", "Branch fundamentals|Applied mathematics|Engineering materials|Core problem solving"),
  ] },
  { track: "icet", label: "ICET", subjects: [
    outline("Analytical Ability", "AA", "Data sufficiency|Problem solving|Sequences and series|Logical deductions"),
    outline("Mathematical Ability", "MA", "Arithmetic|Algebra|Geometry|Statistics"),
    outline("Communication Ability", "CA", "Vocabulary|Grammar|Reading comprehension|Business communication"),
  ] },
  { track: "gate", label: "GATE", subjects: [
    outline("Engineering Mathematics", "EM", "Linear algebra|Calculus and differential equations|Probability and statistics|Numerical methods"),
    outline("General Aptitude", "GA", "Verbal ability|Quantitative aptitude|Analytical reasoning|Data interpretation"),
    outline("Branch Core", "CORE", "Core principles and definitions|Standard derivations|Numerical problem solving|Previous-year question patterns"),
  ] },
  { track: "upsc-csat", label: "UPSC Prelims & CSAT", subjects: [
    outline("General Studies Paper I", "GS1", "Indian history and national movement|Indian and world geography|Polity and governance|Economy, environment and science"),
    outline("CSAT Paper II", "CSAT", "Reading comprehension|Logical reasoning|Numerical aptitude|Data interpretation"),
    outline("Current Affairs", "CA", "National issues|International relations|Government schemes|Science and environment updates"),
  ] },
  { track: "ssc-cgl-chsl", label: "SSC CGL / CHSL", subjects: [
    outline("Quantitative Aptitude", "QA", "Arithmetic and percentages|Algebra and geometry|Trigonometry|Data interpretation"),
    outline("Reasoning", "REAS", "Analogy and classification|Series and coding|Spatial reasoning|Syllogisms and puzzles"),
    outline("English and General Awareness", "EGA", "Grammar and comprehension|Vocabulary|Indian polity and history|Science and current affairs"),
  ] },
  { track: "rrb-ntpc-group-d", label: "RRB NTPC / Group D", subjects: [
    outline("Mathematics", "MATH", "Number systems and simplification|Ratio and percentage|Time, speed and distance|Mensuration and statistics"),
    outline("General Intelligence and Reasoning", "GIR", "Series and analogies|Coding and decoding|Venn diagrams|Puzzles and directions"),
    outline("General Science and Awareness", "GSA", "Physics fundamentals|Chemistry and biology|Indian history and geography|Current affairs"),
  ] },
  { track: "tgpsc", label: "TGPSC (TSPSC)", subjects: [
    outline("General Studies", "GS", "Indian polity and economy|Geography and environment|Science and technology|Current affairs"),
    outline("Telangana History and Culture", "THC", "Ancient and medieval Telangana|Kakatiya and Qutb Shahi periods|Telangana movement|Culture and heritage"),
    outline("Governance and Society", "GOV", "Constitution and administration|Public policy|Social issues|Rural and urban development"),
  ] },
  { track: "appsc", label: "APPSC", subjects: [
    outline("General Studies", "GS", "Indian polity and economy|Geography and environment|Science and technology|Current affairs"),
    outline("Andhra Pradesh History and Culture", "APH", "Ancient Andhra history|Medieval and modern periods|State formation|Culture and heritage"),
    outline("Governance and Society", "GOV", "Constitution and administration|Public policy|Social issues|Andhra Pradesh development"),
  ] },
  { track: "ibps-sbi", label: "IBPS / SBI PO & Clerk", subjects: [
    outline("Quantitative Aptitude", "QA", "Arithmetic and percentages|Algebra and number series|Data interpretation|Time and work"),
    outline("Reasoning Ability", "RA", "Puzzles and seating|Syllogisms|Inequalities|Coding and logical reasoning"),
    outline("English and Banking Awareness", "EBA", "Reading comprehension|Grammar and vocabulary|Banking fundamentals|Financial and current affairs"),
  ] },
  { track: "cat", label: "CAT", subjects: [
    outline("Quantitative Aptitude", "QA", "Arithmetic|Algebra|Geometry and mensuration|Number systems"),
    outline("Data Interpretation and Logical Reasoning", "DILR", "Tables and charts|Caselets|Arrangements and games|Logical networks"),
    outline("Verbal Ability and Reading Comprehension", "VARC", "Reading comprehension|Para-jumbles|Summary and inference|Sentence usage"),
  ] },
  { track: "clat", label: "CLAT", subjects: [
    outline("Legal Reasoning", "LR", "Principle and fact application|Constitutional law|Contracts and torts|Legal current affairs"),
    outline("English Language", "ENG", "Reading comprehension|Vocabulary in context|Inference and argument|Grammar"),
    outline("Logical Reasoning and Current Affairs", "LRA", "Arguments and assumptions|Critical reasoning|National current affairs|Static general knowledge"),
  ] },
  { track: "nda", label: "NDA", subjects: [
    outline("Mathematics", "MATH", "Algebra and matrices|Trigonometry|Calculus|Statistics and probability"),
    outline("English", "ENG", "Grammar and usage|Vocabulary|Comprehension|Coherent writing"),
    outline("General Ability", "GA", "Physics and chemistry|History and polity|Geography|Current events"),
  ] },
];

const SCHOOL_TRACKS: readonly CurriculumTrackDefinition[] = [
  { id: "school-ts", family: "school", label: "TG SCERT", schoolBoard: "TS", classes: SCHOOL_CLASSES },
  { id: "school-ap", family: "school", label: "AP SCERT", schoolBoard: "AP", classes: SCHOOL_CLASSES },
  { id: "school-cbse", family: "school", label: "CBSE", schoolBoard: "CBSE", classes: SCHOOL_CLASSES.slice(1) },
  { id: "school-icse", family: "school", label: "ICSE", schoolBoard: "ICSE", classes: SCHOOL_CLASSES.slice(1) },
];

const INTER_TRACKS: readonly CurriculumTrackDefinition[] = [
  { id: "inter-tg", family: "inter", label: "TG Inter", interBoard: "TGBIE", groups: INTER_GROUPS },
  { id: "inter-ap", family: "inter", label: "AP Inter", interBoard: "BIEAP", groups: INTER_GROUPS },
];

const ENGINEERING_TRACKS: readonly CurriculumTrackDefinition[] = [
  { id: "btech-r25", family: "engineering", label: "JNTUH R25", regulation: "JNTUH-R25", branches: BTECH_BRANCHES },
  { id: "btech-r22", family: "engineering", label: "JNTUH R22", regulation: "JNTUH-R22", branches: BTECH_BRANCHES },
  { id: "btech-general", family: "engineering", label: "General B.Tech", regulation: "GENERAL-BTECH", branches: BTECH_BRANCHES },
];

export const COMPETITIVE_EXAM_DEFINITIONS = COMPETITIVE_EXAMS;

export const CURRICULUM_TRACKS: readonly CurriculumTrackDefinition[] = [
  ...SCHOOL_TRACKS,
  ...INTER_TRACKS,
  ...ENGINEERING_TRACKS,
  ...COMPETITIVE_EXAMS.map((exam) => ({
    id: `exam-${exam.track}`,
    family: "competitive" as const,
    label: exam.label,
    competitiveTrack: exam.track,
    subjectOutlines: exam.subjects,
  })),
];

export const SCHOOL_BOARD_OPTIONS = SCHOOL_TRACKS.map(({ schoolBoard, label }) => ({
  value: schoolBoard!,
  label,
}));

export const ENGINEERING_REGULATION_OPTIONS = ENGINEERING_TRACKS.map(({ regulation, label }) => ({
  value: regulation!,
  label,
}));

function getTrack(trackId: string): CurriculumTrackDefinition | undefined {
  return CURRICULUM_TRACKS.find((item) => item.id === trackId);
}

export function getCurriculumTrackLabel(trackId: string): string {
  return getTrack(trackId)?.label || trackId;
}

export function getCompetitiveExamLabel(track: CompetitiveTrack): string {
  if (track === "none") return "All Competitive Exams";
  return COMPETITIVE_EXAMS.find((exam) => exam.track === track)?.label || track.toUpperCase();
}

export function getCurriculumScopeOptions(trackId: string): CurriculumScopeOption[] {
  const track = getTrack(trackId);
  if (!track) return [];
  if (track.family === "school") {
    return (track.classes || []).map((level) => ({
      value: level,
      label: `Class ${level}`,
      selection: { trackId, level },
    }));
  }
  if (track.family === "inter") {
    return ["1", "2"].flatMap((year) =>
      (track.groups || []).map((group) => ({
        value: `${year}:${group}`,
        label: `${year === "1" ? "1st" : "2nd"} Year • ${group}`,
        selection: { trackId, level: year, group },
      }))
    );
  }
  if (track.family === "engineering") {
    return (track.branches || []).flatMap((branch) =>
      BTECH_YEARS.flatMap((year) =>
        BTECH_SEMESTERS.map((semester) => ({
          value: `${branch}:${year}:${semester}`,
          label: `${branch} • Year ${year} • Sem ${semester}`,
          selection: { trackId, branch, year, semester },
        }))
      )
    );
  }
  return [{ value: "all", label: "All sections", selection: { trackId, level: "all" } }];
}

export function getCurriculumTrackOptions(): { value: string; label: string; family: CurriculumTrackDefinition["family"] }[] {
  return CURRICULUM_TRACKS.map(({ id, label, family }) => ({ value: id, label, family }));
}

export function getCurriculumSubjects(selection: CurriculumScopeSelection): SyllabusSubject[] {
  const track = getTrack(selection.trackId);
  if (!track) return [];
  const scopeOption = getCurriculumScopeOptions(track.id).find((option) =>
    option.value === (track.family === "school"
      ? selection.level
      : track.family === "inter"
        ? `${selection.level}:${selection.group}`
        : track.family === "engineering"
          ? `${selection.branch}:${selection.year}:${selection.semester}`
          : "all")
  );
  if (!scopeOption) return [];

  let outlines: readonly CurriculumOutline[] = [];
  if (track.family === "school") {
    outlines = SCHOOL_OUTLINES;
  } else if (track.family === "inter") {
    outlines = selection.group ? INTER_GROUP_OUTLINES[selection.group] || [] : [];
  } else if (track.family === "engineering") {
    outlines = selection.branch ? BRANCH_OUTLINES[selection.branch] || [] : [];
  } else {
    outlines = track.subjectOutlines || [];
  }

  const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const stream = track.family === "school" ? "school" : track.family === "inter" ? "inter" : "engineering";
  return outlines.map((item) => {
    const scopeId = [track.id, selection.level, selection.group, selection.branch, selection.year, selection.semester]
      .filter(Boolean)
      .join("-");
    const id = `curr-${slug(scopeId)}-${slug(item.code)}`;
    return {
      id,
      code: item.code,
      name: `${item.name}${track.family === "school" ? ` (Class ${selection.level})` : ""}`,
      stream,
      subjectType: track.family === "competitive" ? "Competitive" : "Theory",
      schoolBoard: track.schoolBoard,
      schoolClass: track.family === "school" ? selection.level : undefined,
      interBoard: track.interBoard,
      interYear: track.family === "inter" ? selection.level : undefined,
      interGroups: selection.group ? [selection.group] : undefined,
      engRegulation: track.regulation,
      engYear: selection.year,
      engSemester: selection.semester,
      engBranch: selection.branch,
      competitiveExam: track.competitiveTrack,
      creditsOrWeightage: track.family === "competitive" ? `${track.label} syllabus outline` : "Starter syllabus outline",
      description: `${track.label}: curated starter outline for ${item.name}.`,
      topics: item.topics.map((title, index) => ({
        id: `${id}-u${index + 1}`,
        unitNumber: index + 1,
        unitTitle: `Unit ${index + 1}: ${title}`,
        title,
        subtopics: ["Core concepts and definitions", "Applications and exam-style practice"],
        examWeightage: "Starter outline",
        tags: [slug(track.id), slug(item.code), slug(title)],
      })),
    };
  });
}

export function getProfileCurriculumSelection(
  profile: ProfileCurriculum,
  mode: SyllabusMode = "academic"
): CurriculumScopeSelection {
  if (mode === "competitive") {
    const trackId = !profile.competitiveTrack || profile.competitiveTrack === "none"
      ? "exam-jee"
      : `exam-${profile.competitiveTrack}`;
    return { trackId, level: "all" };
  }
  if (profile.stream === "school") {
    const trackId = `school-${profile.schoolBoard === "TS" ? "ts" : profile.schoolBoard === "AP" ? "ap" : profile.schoolBoard.toLowerCase()}`;
    return { trackId, level: profile.schoolClass };
  }
  if (profile.stream === "inter") {
    return {
      trackId: profile.interBoard === "TGBIE" ? "inter-tg" : "inter-ap",
      level: profile.interYear,
      group: profile.interGroup,
    };
  }
  const trackId = profile.engRegulation === "JNTUH-R25"
    ? "btech-r25"
    : profile.engRegulation === "JNTUH-R22"
      ? "btech-r22"
      : "btech-general";
  return { trackId, branch: profile.engBranch, year: profile.engYear, semester: profile.engSemester };
}

export function sameCurriculumSelection(
  left: CurriculumScopeSelection,
  right: CurriculumScopeSelection
): boolean {
  return left.trackId === right.trackId &&
    (left.level || "") === (right.level || "") &&
    (left.group || "") === (right.group || "") &&
    (left.branch || "") === (right.branch || "") &&
    (left.year || "") === (right.year || "") &&
    (left.semester || "") === (right.semester || "");
}

export function describeProfileCurriculum(
  profile: ProfileCurriculum,
  mode: SyllabusMode = "academic"
): string {
  if (mode === "competitive" && (!profile.competitiveTrack || profile.competitiveTrack === "none")) {
    return "All Competitive Exams";
  }
  const selection = getProfileCurriculumSelection(profile, mode);
  const track = getTrack(selection.trackId);
  if (!track) return "General studies";
  if (track.family === "school") return `${track.label} • Class ${selection.level}`;
  if (track.family === "inter") return `${track.label} • Year ${selection.level} • ${selection.group}`;
  if (track.family === "engineering") return `${track.label} • ${selection.branch} • Year ${selection.year} Sem ${selection.semester}`;
  return track.label;
}
