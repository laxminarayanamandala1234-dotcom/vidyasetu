import type {
  CodingChallenge,
  McqQuestion,
  StudentProfile,
  SyllabusMode,
  SyllabusSubject,
  SyllabusTopic,
} from "@/lib/types";
import { getTopicNoteContent } from "./notes-content";
import { getScopedSubjects } from "./syllabus-catalog";

export const MCQ_BANK: McqQuestion[] = [
  // ===================== JNTUH R25 B.TECH =====================
  // Year 1 Sem 1
  {
    id: "mcq-r25-ptr-1",
    streamKey: "jntuh-r25-y1-s1",
    subjectId: "r25-1-1-cs105es",
    topicId: "r25-1-1-cs105es-u4",
    topicTitle: "Pointers, Call-by-Reference & Dynamic Array Allocation",
    difficulty: "Medium",
    examTag: "JNTUH R25 I-I • CS105ES",
    question: "Which dynamic memory function in C initializes all allocated bytes to zero?",
    options: ["malloc()", "calloc()", "realloc()", "sizeof()"],
    correctIndex: 1,
    explanation:
      "`calloc(n, size)` allocates n blocks of size bytes and initializes every byte to 0, unlike `malloc()`, which leaves garbage values.",
  },
  {
    id: "mcq-r25-ptr-2",
    streamKey: "jntuh-r25-y1-s1",
    subjectId: "r25-1-1-cs105es",
    topicId: "r25-1-1-cs105es-u4",
    topicTitle: "Pointers, Call-by-Reference & Dynamic Array Allocation",
    difficulty: "Easy",
    examTag: "JNTUH R25 I-I • CS105ES",
    question: "If `int a = 15, *p = &a;`, what does `*p = 30;` do?",
    options: [
      "Changes the address stored in p",
      "Causes a compile error",
      "Changes the value of a to 30",
      "Allocates 30 bytes on heap",
    ],
    correctIndex: 2,
    explanation: "Dereferencing `p` via `*p` accesses the memory location of `a` directly and updates `a` to 30.",
  },
  {
    id: "mcq-r25-pps-u2",
    streamKey: "jntuh-r25-y1-s1",
    subjectId: "r25-1-1-cs105es",
    topicId: "r25-1-1-cs105es-u2",
    topicTitle: "Arrays, Strings & Linear/Binary Search",
    difficulty: "Easy",
    examTag: "JNTUH R25 I-I • CS105ES",
    question: "Which condition is mandatory before applying Binary Search on a 1D array in C?",
    options: [
      "All elements must be positive",
      "The array must be sorted",
      "Array size must be a power of 2",
      "Elements must be stored in a linked list",
    ],
    correctIndex: 1,
    explanation: "Binary Search halves the search space by comparing with the middle element, which only works when sorted.",
  },
  {
    id: "mcq-r25-eigen-1",
    streamKey: "jntuh-r25-y1-s1",
    subjectId: "r25-1-1-ma101bs",
    topicId: "r25-1-1-ma101bs-u2",
    topicTitle: "Cayley-Hamilton Theorem & Diagonalization",
    difficulty: "Medium",
    examTag: "JNTUH R25 I-I • MA101BS",
    question: "According to the Cayley-Hamilton Theorem, every square matrix satisfies:",
    options: [
      "Its trace equation",
      "Its own characteristic equation",
      "Only symmetric identities",
      "Zero determinant condition",
    ],
    correctIndex: 1,
    explanation: "Every square matrix A satisfies its own characteristic equation `|A - λI| = 0` when λ is replaced by A.",
  },
  {
    id: "mcq-r25-chem-1",
    streamKey: "jntuh-r25-y1-s1",
    subjectId: "r25-1-1-ch102bs",
    topicId: "r25-1-1-ch102bs-u2",
    topicTitle: "Hardness, Boiler Troubles & Desalination",
    difficulty: "Medium",
    examTag: "JNTUH R25 I-I • CH102BS",
    question: "Which chemical indicator is used in EDTA complexometric titration to determine water hardness?",
    options: ["Phenolphthalein", "Methyl Orange", "Eriochrome Black-T (EBT)", "Litmus"],
    correctIndex: 2,
    explanation: "EBT forms an unstable wine-red complex with Ca²⁺/Mg²⁺ at pH 9–10 and turns steel-blue at the EDTA endpoint.",
  },

  // Year 1 Sem 2
  {
    id: "mcq-r25-bst-1",
    streamKey: "jntuh-r25-y1-s2",
    subjectId: "r25-1-2-cs205es",
    topicId: "r25-1-2-cs205es-u4",
    topicTitle: "Binary Search Tree (BST) Insertion & AVL Rotations",
    difficulty: "Easy",
    examTag: "JNTUH R25 I-II • CS205ES",
    question: "Which traversal of a Binary Search Tree always prints keys in ascending sorted order?",
    options: ["Preorder", "Inorder", "Postorder", "Level-order"],
    correctIndex: 1,
    explanation: "Inorder traversal visits Left -> Root -> Right, matching the BST invariant Left < Root < Right.",
  },
  {
    id: "mcq-r25-bst-2",
    streamKey: "jntuh-r25-y1-s2",
    subjectId: "r25-1-2-cs205es",
    topicId: "r25-1-2-cs205es-u4",
    topicTitle: "Binary Search Tree (BST) Insertion & AVL Rotations",
    difficulty: "Hard",
    examTag: "JNTUH R25 I-II • GATE",
    question: "What is the worst-case time complexity of searching for a key in an unbalanced BST of n nodes?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    correctIndex: 2,
    explanation: "When keys are inserted in sorted order, the BST becomes a skewed chain of height n, making search O(n).",
  },
  {
    id: "mcq-r25-stack-1",
    streamKey: "jntuh-r25-y1-s2",
    subjectId: "r25-1-2-cs205es",
    topicId: "r25-1-2-cs205es-u2",
    topicTitle: "Stacks, Queues & Applications",
    difficulty: "Easy",
    examTag: "JNTUH R25 I-II • CS205ES",
    question: "Which data structure is used for infix-to-postfix conversion and recursive function call tracking?",
    options: ["Queue", "Stack", "Circular Linked List", "Adjacency Matrix"],
    correctIndex: 1,
    explanation: "A Stack's LIFO discipline matches operator precedence nesting and activation record unwinding.",
  },

  // Year 2 Sem 1
  {
    id: "mcq-r25-dbms-1",
    streamKey: "jntuh-r25-y2-s1",
    subjectId: "r25-2-1-cs305pc",
    topicId: "r25-2-1-cs305pc-u3",
    topicTitle: "Functional Dependencies, Closure & 1NF to BCNF/4NF",
    difficulty: "Medium",
    examTag: "JNTUH R25 II-I • CS305PC",
    question: "A relation R is in BCNF if for every non-trivial functional dependency X -> Y:",
    options: ["Y is a prime attribute", "X is a superkey of R", "X has only 1 attribute", "R has no composite keys"],
    correctIndex: 1,
    explanation: "BCNF requires that the determinant X of every non-trivial FD `X -> Y` must be a superkey.",
  },
  {
    id: "mcq-r25-java-1",
    streamKey: "jntuh-r25-y2-s1",
    subjectId: "r25-2-1-cs303pc",
    topicId: "r25-2-1-cs303pc-u2",
    topicTitle: "super, Dynamic Method Dispatch & Abstract Classes",
    difficulty: "Easy",
    examTag: "JNTUH R25 II-I • CS303PC",
    question: "How does Java achieve multiple inheritance of type cleanly without the diamond problem?",
    options: [
      "Extending multiple classes",
      "Implementing multiple interfaces",
      "Using static constructors",
      "Using goto blocks",
    ],
    correctIndex: 1,
    explanation: "A Java class can extend only one superclass but can implement any number of interfaces.",
  },

  // Year 2 Sem 2
  {
    id: "mcq-r25-os-1",
    streamKey: "jntuh-r25-y2-s2",
    subjectId: "r25-2-2-cs402pc",
    topicId: "r25-2-2-cs402pc-u3",
    topicTitle: "Deadlock Conditions & Banker's Safety Algorithm",
    difficulty: "Medium",
    examTag: "JNTUH R25 II-II • CS402PC",
    question: "In Banker's Algorithm, how is the `Need` matrix computed?",
    options: ["Allocation - Max", "Max - Allocation", "Available + Max", "Allocation + Available"],
    correctIndex: 1,
    explanation: "`Need[i][j] = Max[i][j] - Allocation[i][j]` represents remaining resources required by process i.",
  },
  {
    id: "mcq-r25-daa-1",
    streamKey: "jntuh-r25-y2-s2",
    subjectId: "r25-2-2-cs403pc",
    topicId: "r25-2-2-cs403pc-u2",
    topicTitle: "Dijkstra's Shortest Path, Kruskal's, Prim's & Greedy Method",
    difficulty: "Medium",
    examTag: "JNTUH R25 II-II • CS403PC",
    question: "When does Dijkstra's greedy shortest-path algorithm fail to guarantee the optimal shortest path?",
    options: ["Disconnected vertices", "Self-loops", "Negative edge weights", "Dense graphs"],
    correctIndex: 2,
    explanation: "Dijkstra assumes once a vertex is popped its distance cannot decrease later, which breaks if negative edges exist.",
  },

  // Year 3 Sem 1 & 2, Year 4
  {
    id: "mcq-r25-atcd-1",
    streamKey: "jntuh-r25-y3-s1",
    subjectId: "r25-3-1-cs501pc",
    topicId: "r25-3-1-cs501pc-u2",
    topicTitle: "CFG Derivations, Ambiguity, LL(1) & Recursive Descent",
    difficulty: "Medium",
    examTag: "JNTUH R25 III-I • CS501PC",
    question: "Which issue must be eliminated from a Context-Free Grammar before constructing a Top-Down LL(1) parser?",
    options: ["Right recursion", "Left recursion", "Unit productions only", "Terminal symbols"],
    correctIndex: 1,
    explanation: "Top-down parsers enter infinite loops on left-recursive productions `A -> Aα`, so left recursion must be eliminated.",
  },
  {
    id: "mcq-r25-cn-1",
    streamKey: "jntuh-r25-y3-s1",
    subjectId: "r25-3-1-cs502pc",
    topicId: "r25-3-1-cs502pc-u3",
    topicTitle: "IPv4 CIDR Subnetting & Routing",
    difficulty: "Medium",
    examTag: "JNTUH R25 III-I • CS502PC",
    question: "How many usable host IPv4 addresses exist in a `/26` CIDR subnet?",
    options: ["30", "62", "64", "126"],
    correctIndex: 1,
    explanation: "32 - 26 = 6 host bits → 2⁶ - 2 = 64 - 2 = 62 usable host addresses.",
  },
  {
    id: "mcq-r25-ml-1",
    streamKey: "jntuh-r25-y3-s1",
    subjectId: "r25-3-1-cs504pc",
    topicId: "r25-3-1-cs504pc-u1",
    topicTitle: "Supervised Learning, Regression & Model Evaluation",
    difficulty: "Medium",
    examTag: "JNTUH R25 III-I • CS504PC",
    question: "Which metric is the harmonic mean of Precision and Recall?",
    options: ["ROC-AUC", "F1-Score", "R² Score", "Cross-Entropy"],
    correctIndex: 1,
    explanation: "F1-Score = 2 × (Precision × Recall) / (Precision + Recall), balancing false positives and false negatives.",
  },
  {
    id: "mcq-r25-crypto-1",
    streamKey: "jntuh-r25-y3-s2",
    subjectId: "r25-3-2-cs601pc",
    topicId: "r25-3-2-cs601pc-u3",
    topicTitle: "RSA, Diffie-Hellman & Digital Signatures",
    difficulty: "Medium",
    examTag: "JNTUH R25 III-II • CS601PC",
    question: "In RSA with primes p and q (n = p×q), the decryption key d is the modular inverse of e modulo:",
    options: ["p × q", "(p - 1)(q - 1)", "p + q", "2^(p + q)"],
    correctIndex: 1,
    explanation: "Euler's totient φ(n) = (p - 1)(q - 1), and d satisfies e·d ≡ 1 (mod φ(n)).",
  },
  {
    id: "mcq-r25-nlp-1",
    streamKey: "jntuh-r25-y4-s1",
    subjectId: "r25-4-1-cs701pc",
    topicId: "r25-4-1-cs701pc-u1",
    topicTitle: "Tokenization, Stemming/Lemmatization, BPE & N-Gram Smoothing",
    difficulty: "Medium",
    examTag: "JNTUH R25 IV-I • CS701PC",
    question: "Why is Laplace (+1) smoothing applied to N-gram language models?",
    options: [
      "To remove stop words",
      "To avoid zero probability for unseen N-grams",
      "To speed up GPU matrix multiplication",
      "To convert text to uppercase",
    ],
    correctIndex: 1,
    explanation: "Zero probability for any unseen bigram/trigram makes the product of sentence probabilities 0 and perplexity infinite.",
  },

  // ===================== INTERMEDIATE (TGBIE & BIEAP) =====================
  {
    id: "mcq-tg-phy-1",
    streamKey: "inter-tgbie-y1-mpc",
    subjectId: "tg-1-phy",
    topicId: "tg-1-phy-ch4",
    topicTitle: "Motion in a Plane",
    difficulty: "Medium",
    examTag: "TGBIE 1st Year • EAMCET",
    question: "At the highest point of an oblique projectile launched at angle θ with speed u, what is its speed?",
    options: ["0", "u sin θ", "u cos θ", "u tan θ"],
    correctIndex: 2,
    explanation: "At maximum height, vertical velocity `vy = 0`, leaving only the constant horizontal component `u cos θ`.",
  },
  {
    id: "mcq-ap-phy-1",
    streamKey: "inter-bieap-y1-mpc",
    subjectId: "ap-1-phy",
    topicId: "ap-1-phy-ch3",
    topicTitle: "Motion in a Plane",
    difficulty: "Hard",
    examTag: "BIEAP 1st Year • JEE/EAPCET",
    question: "For a projectile, if horizontal range R equals 4 times the maximum height H, what is the angle of projection?",
    options: ["30°", "45°", "60°", "75°"],
    correctIndex: 1,
    explanation: "Using `R = 4 H cot θ`: `4H = 4H cot θ` => `cot θ = 1` => `θ = 45°`.",
  },
  {
    id: "mcq-ap-bio-1",
    streamKey: "inter-bieap-y2-bipc",
    subjectId: "ap-2-bio",
    topicId: "ap-2-bio-ch3",
    topicTitle: "Botany: Molecular Basis of Inheritance",
    difficulty: "Medium",
    examTag: "BIEAP 2nd Year • NEET UG",
    question: "In the Lac Operon of E. coli, which structural gene encodes permease to increase cell permeability to β-galactosides?",
    options: ["lacI", "lacZ", "lacY", "lacA"],
    correctIndex: 2,
    explanation: "`lacZ` codes for β-galactosidase, `lacY` for permease, `lacA` for transacetylase, and `lacI` for the repressor.",
  },
  {
    id: "mcq-tg-math2b-1",
    streamKey: "inter-tgbie-y2-mpc",
    subjectId: "tg-2-math2b",
    topicId: "tg-2-math2b-ch7",
    topicTitle: "Definite Integrals",
    difficulty: "Medium",
    examTag: "TGBIE 2nd Year • Math IIB",
    question: "What is the value of ∫[0 to π/2] sin(x) / (sin(x) + cos(x)) dx?",
    options: ["0", "π/4", "π/2", "1"],
    correctIndex: 1,
    explanation: "By King's Property, replacing x with π/2 - x yields 2I = ∫[0 to π/2] 1 dx = π/2 ⇒ I = π/4.",
  },
  {
    id: "mcq-ap-math2-1",
    streamKey: "inter-bieap-y2-mpc",
    subjectId: "ap-2-math",
    topicId: "ap-2-math-ch3",
    topicTitle: "Matrices",
    difficulty: "Easy",
    examTag: "BIEAP 2nd Year • Math",
    question: "If A is a skew-symmetric matrix of odd order (e.g. 3×3), then det(A) is always:",
    options: ["1", "-1", "0", "trace(A)"],
    correctIndex: 2,
    explanation: "For skew-symmetric Aᵀ = -A, det(A) = det(Aᵀ) = (-1)ⁿ det(A) = -det(A) for odd n ⇒ det(A) = 0.",
  },

  // ===================== SCHOOL (TS & AP CLASSES 5-10) =====================
  {
    id: "mcq-ts-10-trig-1",
    streamKey: "school-ts-class-10",
    subjectId: "ts-10-math",
    topicId: "ts-10-math-u11",
    topicTitle: "11. Trigonometry",
    difficulty: "Easy",
    examTag: "TS Class 10 SSC",
    question: "What is the value of `9 sec²A - 9 tan²A`?",
    options: ["0", "1", "9", "8"],
    correctIndex: 2,
    explanation: "Factor out 9: `9(sec²A - tan²A) = 9(1) = 9`.",
  },
  {
    id: "mcq-ap-10-trig-1",
    streamKey: "school-ap-class-10",
    subjectId: "ap-10-math",
    topicId: "ap-10-math-u8",
    topicTitle: "8. Introduction to Trigonometry",
    difficulty: "Easy",
    examTag: "AP Class 10 SSC",
    question: "What is the value of `sin² 30° + cos² 30°`?",
    options: ["0", "1/2", "1", "√3/2"],
    correctIndex: 2,
    explanation: "By the Pythagorean trigonometric identity, `sin²θ + cos²θ = 1` for every angle θ.",
  },
  {
    id: "mcq-ts-10-phy-1",
    streamKey: "school-ts-class-10",
    subjectId: "ts-10-phy",
    topicId: "ts-10-phy-u9",
    topicTitle: "9. Electric Current",
    difficulty: "Medium",
    examTag: "TS Class 10 SSC",
    question: "Two 6 Ω resistors are connected in parallel. What is their equivalent resistance?",
    options: ["12 Ω", "6 Ω", "3 Ω", "1.5 Ω"],
    correctIndex: 2,
    explanation: "`1/R_eq = 1/6 + 1/6 = 2/6 = 1/3` => `R_eq = 3 Ω`.",
  },
  {
    id: "mcq-ap-10-phy-1",
    streamKey: "school-ap-class-10",
    subjectId: "ap-10-phy",
    topicId: "ap-10-phy-u7",
    topicTitle: "7. Electricity (Ohm's Law, Resistors & Heating Effect)",
    difficulty: "Medium",
    examTag: "AP Class 10 SSC",
    question: "If a 12 V battery drives 2 A current through a resistor, what is its resistance?",
    options: ["24 Ω", "6 Ω", "10 Ω", "0.16 Ω"],
    correctIndex: 1,
    explanation: "By Ohm's Law `V = I × R`, `R = V / I = 12 / 2 = 6 Ω`.",
  },
  {
    id: "mcq-comp-jee-1",
    streamKey: "competitive-jee",
    subjectId: "comp-jee-math",
    topicId: "comp-jee-math-calc",
    topicTitle: "Limits, Continuity, Definite Integrals (King's Rule) & Differential Equations",
    difficulty: "Medium",
    examTag: "JEE Main",
    question: "Using King's property, ∫[0 to π] x sin(x) / (1 + cos²x) dx equals:",
    options: ["π²/4", "π²/2", "π/2", "π"],
    correctIndex: 0,
    explanation: "Applying x → π - x adds to 2I = π ∫[0 to π] sin(x)/(1+cos²x) dx = π(π/2) ⇒ I = π²/4.",
  },
  {
    id: "mcq-comp-neet-1",
    streamKey: "competitive-neet",
    subjectId: "comp-neet-bio",
    topicId: "comp-neet-bio-eco",
    topicTitle: "Meiosis Pachytene Crossing Over, Population Growth Curves & Biodiversity",
    difficulty: "Medium",
    examTag: "NEET UG",
    question: "During which substage of Prophase I of meiosis does crossing over (recombination) occur?",
    options: ["Leptotene", "Zygotene", "Pachytene", "Diakinesis"],
    correctIndex: 2,
    explanation: "Recombinase-mediated crossing over between non-sister chromatids takes place in Pachytene.",
  },
  {
    id: "mcq-comp-gate-1",
    streamKey: "competitive-gate",
    subjectId: "comp-gate-cs",
    topicId: "comp-gate-cs-sys",
    topicTitle: "Scheduling, Deadlock n(k-1)+1, Paging, BCNF/Serializability & IPv4/TCP",
    difficulty: "Hard",
    examTag: "GATE CS",
    question: "If 4 processes each require up to 3 units of a single resource type, what is the minimum number of resource units for deadlock-free execution?",
    options: ["8", "9", "10", "12"],
    correctIndex: 1,
    explanation: "Using `R >= n(k - 1) + 1`: `4(3 - 1) + 1 = 8 + 1 = 9` units.",
  },
];

export const CODING_CHALLENGE_BANK: CodingChallenge[] = [
  {
    id: "code-r25-ptr-1",
    streamKey: "jntuh-r25-y1-s1",
    subjectId: "r25-1-1-cs105es",
    topicId: "r25-1-1-cs105es-u4",
    topicTitle: "Pointers, Call-by-Reference & Dynamic Array Allocation",
    language: "C",
    challengeType: "output-prediction",
    title: "Pointer Arithmetic Output Prediction",
    prompt: "What does this C snippet print on stdout?",
    codeSnippet: `int arr[] = {10, 20, 30, 40};
int *p = arr;
p = p + 2;
printf("%d", *p + 5);`,
    options: ["15", "25", "35", "45"],
    correctIndex: 2,
    explanation: "`p` starts at `arr[0]` (10). `p + 2` moves two `int` steps to `arr[2]` (30). `*p + 5` evaluates to `30 + 5 = 35`.",
  },
  {
    id: "code-r25-ptr-2",
    streamKey: "jntuh-r25-y1-s1",
    subjectId: "r25-1-1-cs105es",
    topicId: "r25-1-1-cs105es-u4",
    topicTitle: "Pointers, Call-by-Reference & Dynamic Array Allocation",
    language: "C",
    challengeType: "bug-fix",
    title: "Prevent Dangling Pointer After free()",
    prompt: "Which statement should immediately follow `free(ptr);` to avoid a dangling pointer?",
    codeSnippet: `int *ptr = (int*)malloc(4 * sizeof(int));
free(ptr);
// <-- ADD SAFE STATEMENT HERE`,
    options: ["*ptr = 0;", "ptr = NULL;", "free(ptr);", "sizeof(ptr);"],
    correctIndex: 1,
    explanation: "Setting `ptr = NULL;` ensures any accidental later check or `free(ptr)` is safe instead of dereferencing freed memory.",
  },
  {
    id: "code-r25-bst-1",
    streamKey: "jntuh-r25-y1-s2",
    subjectId: "r25-1-2-cs205es",
    topicId: "r25-1-2-cs205es-u4",
    topicTitle: "Binary Search Tree (BST) Insertion & AVL Rotations",
    language: "C",
    challengeType: "bug-fix",
    title: "Fix the Missing BST Return Assignment",
    prompt: "The BST insert function loses newly added leaves. Which replacement fixes line 3?",
    codeSnippet: `struct Node* insert(struct Node* root, int key) {
    if (root == NULL) return createNode(key);
    if (key < root->data) insert(root->left, key); // <-- BUG HERE
    return root;
}`,
    options: [
      "root = insert(root->left, key);",
      "root->left = insert(root->left, key);",
      "root->right = insert(root->left, key);",
      "return insert(root->left, key);",
    ],
    correctIndex: 1,
    explanation: "You must assign the returned subtree pointer back to `root->left` so the new leaf links to its parent.",
  },
  {
    id: "code-r25-java-1",
    streamKey: "jntuh-r25-y2-s1",
    subjectId: "r25-2-1-cs303pc",
    topicId: "r25-2-1-cs303pc-u2",
    topicTitle: "super, Dynamic Method Dispatch & Abstract Classes",
    language: "Java",
    challengeType: "output-prediction",
    title: "Java Dynamic Method Dispatch Trace",
    prompt: "What does `obj.show();` print?",
    codeSnippet: `class Base { void show() { System.out.print("Base"); } }
class Sub extends Base { void show() { System.out.print("Sub"); } }
Base obj = new Sub();
obj.show();`,
    options: ["Base", "Sub", "BaseSub", "Compile Error"],
    correctIndex: 1,
    explanation: "Java dispatches non-static overridden methods dynamically using the actual runtime object (`Sub`).",
  },
  {
    id: "code-r25-os-1",
    streamKey: "jntuh-r25-y2-s2",
    subjectId: "r25-2-2-cs402pc",
    topicId: "r25-2-2-cs402pc-u3",
    topicTitle: "Deadlock Conditions & Banker's Safety Algorithm",
    language: "Python",
    challengeType: "code-completion",
    title: "Complete Banker's Safety Condition",
    prompt: "Complete the condition inside Banker's loop to verify process `i` can safely execute:",
    codeSnippet: `if not finish[i] and _______________:
    for j in range(m):
        work[j] += alloc[i][j]
    finish[i] = True`,
    options: [
      "all(max_req[i][j] <= work[j] for j in range(m))",
      "all(need[i][j] <= work[j] for j in range(m))",
      "any(need[i][j] <= work[j] for j in range(m))",
      "all(alloc[i][j] <= work[j] for j in range(m))",
    ],
    correctIndex: 1,
    explanation: "Every resource type `j` must satisfy `need[i][j] <= work[j]` before process `i` can finish.",
  },
  {
    id: "code-r25-daa-1",
    streamKey: "jntuh-r25-y2-s2",
    subjectId: "r25-2-2-cs403pc",
    topicId: "r25-2-2-cs403pc-u2",
    topicTitle: "Dijkstra's Shortest Path, Kruskal's, Prim's & Greedy Method",
    language: "Python",
    challengeType: "output-prediction",
    title: "Dijkstra Edge Relaxation Trace",
    prompt: "If `dist = {0:0, 1:5, 2:2}` and we pop `(2, 2)` with edge `2 -> 1` of weight `1`, what becomes `dist[1]`?",
    codeSnippet: `if dist[u] + w < dist[v]:
    dist[v] = dist[u] + w`,
    options: ["5", "3", "2", "1"],
    correctIndex: 1,
    explanation: "`dist[2] + 1 = 2 + 1 = 3 < 5`, so `dist[1]` relaxes from 5 down to 3.",
  },
  {
    id: "code-gate-cs-1",
    streamKey: "competitive-gate",
    subjectId: "comp-gate-cs",
    topicId: "comp-gate-cs-dsa",
    topicTitle: "Pointers, Recursion, Trees/BST/Heaps, Asymptotics & Graph Shortest Paths",
    language: "C",
    challengeType: "output-prediction",
    title: "GATE Recursion Call Count",
    prompt: "What does `fun(4)` return?",
    codeSnippet: `int fun(int n) {
    if (n <= 1) return 1;
    return fun(n - 1) + fun(n - 2);
}`,
    options: ["3", "4", "5", "8"],
    correctIndex: 2,
    explanation: "`fun(2)=2`, `fun(3)=2+1=3`, `fun(4)=3+2=5`.",
  },
];

// ================= DETERMINISTIC SEEDED UTILITIES =================
function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle<T>(items: T[], seedNum: number): T[] {
  const arr = [...items];
  let s = seedNum || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildOptions(
  correct: string,
  distractors: string[],
  seedNum: number
): { options: [string, string, string, string]; correctIndex: number } {
  const uniqueDistractors: string[] = [];
  for (const d of distractors) {
    const clean = d.trim();
    if (clean && clean !== correct.trim() && !uniqueDistractors.includes(clean)) {
      uniqueDistractors.push(clean);
    }
    if (uniqueDistractors.length === 3) break;
  }

  const fallbacks = [
    "Applies only to unrelated auxiliary topics outside this unit",
    "Violates the primary conservation / structural invariant",
    "Produces an undefined or contradictory boundary state",
  ];
  for (const fb of fallbacks) {
    if (uniqueDistractors.length === 3) break;
    if (fb !== correct.trim() && !uniqueDistractors.includes(fb)) {
      uniqueDistractors.push(fb);
    }
  }

  const combined = seededShuffle([correct.trim(), ...uniqueDistractors.slice(0, 3)], seedNum);
  const correctIndex = Math.max(0, combined.indexOf(correct.trim()));
  return {
    options: [combined[0], combined[1], combined[2], combined[3]],
    correctIndex,
  };
}

function trimSentence(text: string, maxLen = 115): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + "…";
}

function generateMcqsFromTopicPool(params: {
  targetTopics: { subject: SyllabusSubject; topic: SyllabusTopic }[];
  peerPool: { subject: SyllabusSubject; topic: SyllabusTopic }[];
  streamKey: string;
  examTagPrefix: string;
  needed: number;
  seedNum: number;
}): McqQuestion[] {
  const { targetTopics, peerPool, streamKey, examTagPrefix, needed, seedNum } = params;
  if (targetTopics.length === 0) return [];

  const allNotes = new Map<string, ReturnType<typeof getTopicNoteContent>>();
  for (const entry of [...targetTopics, ...peerPool]) {
    if (!allNotes.has(entry.topic.id)) {
      allNotes.set(entry.topic.id, getTopicNoteContent(entry.topic.id));
    }
  }

  const generated: McqQuestion[] = [];
  const seenPrompts = new Set<string>();

  const peerFormulas = peerPool
    .map((e) => allNotes.get(e.topic.id)?.concise5Mark.formulaOrSyntax || "")
    .filter(Boolean);
  const peerDefinitions = peerPool
    .map((e) => trimSentence(allNotes.get(e.topic.id)?.concise5Mark.definition || ""))
    .filter(Boolean);
  const peerSubtopicPairs = peerPool
    .map((e) => e.topic.subtopics.slice(0, 2).join(" & "))
    .filter(Boolean);
  const peerUnitNames = peerPool.map((e) => `${e.topic.unitTitle}: ${e.topic.title}`);

  const pushQuestion = (q: McqQuestion) => {
    if (seenPrompts.has(q.question)) return;
    seenPrompts.add(q.question);
    generated.push(q);
  };

  // Multiple varied passes across targetTopics so even a single topic yields 10-15+ distinct questions
  for (let pass = 0; pass < 6 && generated.length < needed; pass++) {
    for (let idx = 0; idx < targetTopics.length && generated.length < needed; idx++) {
      const { subject, topic } = targetTopics[idx];
      const note = allNotes.get(topic.id);
      if (!note) continue;

      const localSeed = seedNum + pass * 131 + idx * 37;
      const otherEntries = peerPool.filter((p) => p.topic.id !== topic.id);

      if (pass === 0) {
        // Archetype 1: Formula / Governing Rule / Syntax Identification
        const correct = trimSentence(note.concise5Mark.formulaOrSyntax, 120);
        const distractors = seededShuffle(
          peerFormulas.filter((f) => trimSentence(f, 120) !== correct),
          localSeed
        ).map((f) => trimSentence(f, 120));
        const { options, correctIndex } = buildOptions(correct, distractors, localSeed);
        pushQuestion({
          id: `gen-f-${topic.id}-${pass}`,
          streamKey,
          subjectId: subject.id,
          topicId: topic.id,
          topicTitle: topic.title,
          difficulty: "Medium",
          examTag: `${examTagPrefix} • ${subject.code}`,
          question: `In ${subject.name}, which key formula, governing law, or syntax applies directly to "${topic.title}"?`,
          options,
          correctIndex,
          explanation: `For ${topic.title} (${topic.unitTitle}), the core relation is: ${note.concise5Mark.formulaOrSyntax}`,
        });
      } else if (pass === 1) {
        // Archetype 2: Subtopic-to-Unit Mapping
        const subPair = topic.subtopics.slice(0, 2).join(" & ") || topic.title;
        const distractors = seededShuffle(
          peerSubtopicPairs.filter((s) => s !== subPair),
          localSeed
        );
        const { options, correctIndex } = buildOptions(subPair, distractors, localSeed);
        pushQuestion({
          id: `gen-sub-${topic.id}-${pass}`,
          streamKey,
          subjectId: subject.id,
          topicId: topic.id,
          topicTitle: topic.title,
          difficulty: "Easy",
          examTag: `${examTagPrefix} • ${subject.code}`,
          question: `Which pair of topics is officially covered in ${topic.unitTitle} ("${topic.title}") of ${subject.name}?`,
          options,
          correctIndex,
          explanation: `${topic.unitTitle} (${topic.title}) covers: ${topic.subtopics.join(", ")}.`,
        });
      } else if (pass === 2) {
        // Archetype 3: Core Definition Identification
        const correct = trimSentence(note.concise5Mark.definition, 120);
        const distractors = seededShuffle(
          peerDefinitions.filter((d) => d !== correct),
          localSeed
        );
        const { options, correctIndex } = buildOptions(correct, distractors, localSeed);
        pushQuestion({
          id: `gen-def-${topic.id}-${pass}`,
          streamKey,
          subjectId: subject.id,
          topicId: topic.id,
          topicTitle: topic.title,
          difficulty: "Easy",
          examTag: `${examTagPrefix} • ${subject.code}`,
          question: `Which statement best defines "${topic.title}" in ${subject.name}?`,
          options,
          correctIndex,
          explanation: note.concise5Mark.definition,
        });
      } else if (pass === 3) {
        // Archetype 4: Key Point Verification (one per subtopic/keyPoint)
        for (let k = 0; k < note.concise5Mark.keyPoints.length && generated.length < needed; k++) {
          const kp = trimSentence(note.concise5Mark.keyPoints[k], 120);
          const mistakes = note.detailed10Mark.commonMistakes.map((m) => `Common pitfall: ${trimSentence(m, 95)}`);
          const otherKps = otherEntries
            .slice(0, 3)
            .map((e) => trimSentence(allNotes.get(e.topic.id)?.concise5Mark.keyPoints[0] || "", 120))
            .filter(Boolean);
          const { options, correctIndex } = buildOptions(kp, [...mistakes, ...otherKps], localSeed + k * 19);
          pushQuestion({
            id: `gen-kp-${topic.id}-${k}`,
            streamKey,
            subjectId: subject.id,
            topicId: topic.id,
            topicTitle: topic.title,
            difficulty: "Medium",
            examTag: `${examTagPrefix} • ${subject.code}`,
            question: `Which statement is an accurate exam concept for "${topic.title}" (Concept #${k + 1})?`,
            options,
            correctIndex,
            explanation: `${note.concise5Mark.keyPoints[k]} (${topic.unitTitle})`,
          });
        }
      } else if (pass === 4) {
        // Archetype 5: Common Mistake to Avoid
        const mistake = trimSentence(
          note.detailed10Mark.commonMistakes[0] || `Confusing formulas outside ${topic.title}`,
          120
        );
        const validPoints = note.concise5Mark.keyPoints.slice(0, 3).map((p) => trimSentence(p, 120));
        const { options, correctIndex } = buildOptions(mistake, validPoints, localSeed);
        pushQuestion({
          id: `gen-err-${topic.id}-${pass}`,
          streamKey,
          subjectId: subject.id,
          topicId: topic.id,
          topicTitle: topic.title,
          difficulty: "Hard",
          examTag: `${examTagPrefix} • ${subject.code}`,
          question: `When answering a board/university question on "${topic.title}", which error must you AVOID?`,
          options,
          correctIndex,
          explanation: `Avoid this mistake: ${note.detailed10Mark.commonMistakes[0] || mistake}`,
        });
      } else {
        // Archetype 6: Subtopic -> Unit Reverse Lookup
        for (let sIdx = 0; sIdx < topic.subtopics.length && generated.length < needed; sIdx++) {
          const st = topic.subtopics[sIdx];
          const unitLabel = `${topic.unitTitle}: ${topic.title}`;
          const distractors = seededShuffle(
            peerUnitNames.filter((u) => u !== unitLabel),
            localSeed + sIdx * 13
          );
          const { options, correctIndex } = buildOptions(unitLabel, distractors, localSeed + sIdx * 13);
          pushQuestion({
            id: `gen-rev-${topic.id}-${sIdx}`,
            streamKey,
            subjectId: subject.id,
            topicId: topic.id,
            topicTitle: topic.title,
            difficulty: "Easy",
            examTag: `${examTagPrefix} • ${subject.code}`,
            question: `Which unit/chapter in ${subject.name} specifically includes "${st}"?`,
            options,
            correctIndex,
            explanation: `"${st}" is part of ${topic.unitTitle} (${topic.title}).`,
          });
        }
      }
    }
  }

  return generated;
}

function generateCodingFromTopics(params: {
  targetTopics: { subject: SyllabusSubject; topic: SyllabusTopic }[];
  streamKey: string;
  needed: number;
  seedNum: number;
}): CodingChallenge[] {
  const { targetTopics, streamKey, needed, seedNum } = params;
  const generated: CodingChallenge[] = [];
  const seen = new Set<string>();

  for (let pass = 0; pass < 3 && generated.length < needed; pass++) {
    for (let idx = 0; idx < targetTopics.length && generated.length < needed; idx++) {
      const { subject, topic } = targetTopics[idx];
      const note = getTopicNoteContent(topic.id);
      const prog = note?.program;
      if (!prog) continue;

      const localSeed = seedNum + pass * 97 + idx * 29;

      if (pass === 0) {
        const key = `out-${topic.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          const { options, correctIndex } = buildOptions(
            prog.sampleOutput,
            [
              "Runtime Segmentation Fault / NullPointerException",
              "0 (Empty output buffer)",
              "Infinite loop without termination",
            ],
            localSeed
          );
          generated.push({
            id: `gen-code-out-${topic.id}`,
            streamKey,
            subjectId: subject.id,
            topicId: topic.id,
            topicTitle: topic.title,
            language: prog.language,
            challengeType: "output-prediction",
            title: `${prog.title} — Output Trace`,
            prompt: `Given sample input (${prog.sampleInput}), what output does this ${prog.language} program produce?`,
            codeSnippet: prog.code,
            options,
            correctIndex,
            explanation: `Tracing ${prog.steps.map((s) => s.action).join(" → ")} yields: ${prog.sampleOutput}`,
          });
        }
      } else if (pass === 1) {
        const key = `cmp-${topic.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          const { options, correctIndex } = buildOptions(
            prog.timeComplexity,
            ["O(2^n) exponential", "O(n^3) cubic matrix", "O(1) constant always"].filter(
              (c) => c !== prog.timeComplexity
            ),
            localSeed
          );
          generated.push({
            id: `gen-code-cmp-${topic.id}`,
            streamKey,
            subjectId: subject.id,
            topicId: topic.id,
            topicTitle: topic.title,
            language: prog.language,
            challengeType: "code-completion",
            title: `${prog.title} — Complexity Analysis`,
            prompt: `What is the time complexity of this ${prog.language} implementation (${prog.filename})?`,
            codeSnippet: prog.code,
            options,
            correctIndex,
            explanation: `Time Complexity: ${prog.timeComplexity}; Space Complexity: ${prog.spaceComplexity}.`,
          });
        }
      } else {
        for (let sIdx = 0; sIdx < prog.steps.length && generated.length < needed; sIdx++) {
          const st = prog.steps[sIdx];
          const key = `step-${topic.id}-${sIdx}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const { options, correctIndex } = buildOptions(
            st.action,
            [
              "Deallocates the stack frame before entering the loop",
              "Throws an unhandled compile-time syntax error",
              "Skips initialization and returns garbage memory",
            ],
            localSeed + sIdx * 11
          );
          generated.push({
            id: `gen-code-step-${topic.id}-${sIdx}`,
            streamKey,
            subjectId: subject.id,
            topicId: topic.id,
            topicTitle: topic.title,
            language: prog.language,
            challengeType: "output-prediction",
            title: `${prog.title} — Step ${st.step} (${st.lineRef})`,
            prompt: `During Step ${st.step} (${st.lineRef}), with variables [${st.variables}], what happens?`,
            codeSnippet: prog.code,
            options,
            correctIndex,
            explanation: `${st.action}. Memory/State: ${st.memoryOrState}.`,
          });
        }
      }
    }
  }

  return generated;
}

function getExamTagPrefix(profile: Partial<StudentProfile>, mode: SyllabusMode): string {
  if (mode === "competitive") {
    return profile.competitiveTrack && profile.competitiveTrack !== "none"
      ? profile.competitiveTrack.toUpperCase()
      : "Competitive";
  }
  if (profile.stream === "school") {
    return `${profile.schoolBoard || "TS"} Class ${profile.schoolClass || "10"}`;
  }
  if (profile.stream === "inter") {
    return `${profile.interBoard || "TGBIE"} Y${profile.interYear || "1"}`;
  }
  return `${profile.engRegulation || "JNTUH-R25"} ${profile.engYear || "1"}-${profile.engSemester || "1"}`;
}

export function getScopedMcqs(options: {
  profile: Pick<
    StudentProfile,
    | "stream"
    | "schoolBoard"
    | "schoolClass"
    | "interBoard"
    | "interYear"
    | "interGroup"
    | "engRegulation"
    | "engYear"
    | "engSemester"
    | "engBranch"
    | "competitiveTrack"
  >;
  mode?: SyllabusMode;
  subjectId?: string;
  topicId?: string;
  streamKey?: string;
  count?: number;
  seed?: string;
}): McqQuestion[] {
  const {
    profile,
    mode = "academic",
    subjectId,
    topicId,
    streamKey = "scoped",
    count = 15,
    seed = "1",
  } = options;

  const targetCount = Math.max(5, Math.min(25, count));
  const seedNum = hashSeed(`${streamKey}:${subjectId || ""}:${topicId || ""}:${seed}`);

  const scopedSubjects = getScopedSubjects(profile, mode);
  const scopedSubjectIds = new Set(scopedSubjects.map((s) => s.id));
  const peerPool = scopedSubjects.flatMap((subject) =>
    subject.topics.map((topic) => ({ subject, topic }))
  );

  let targetTopics = peerPool;
  let curatedPool: McqQuestion[] = [];

  if (topicId) {
    const exactTopics = peerPool.filter((e) => e.topic.id === topicId);
    if (exactTopics.length > 0) {
      targetTopics = exactTopics;
      curatedPool = MCQ_BANK.filter((q) => q.topicId === topicId);
    }
  } else if (subjectId && scopedSubjectIds.has(subjectId)) {
    targetTopics = peerPool.filter((e) => e.subject.id === subjectId);
    curatedPool = MCQ_BANK.filter((q) => q.subjectId === subjectId);
  } else {
    curatedPool = MCQ_BANK.filter((q) => scopedSubjectIds.has(q.subjectId));
  }

  const shuffledCurated = seededShuffle(curatedPool, seedNum);
  const remainingNeeded = Math.max(0, targetCount - shuffledCurated.length);

  const generated =
    remainingNeeded > 0
      ? generateMcqsFromTopicPool({
          targetTopics: seededShuffle(targetTopics, seedNum + 7),
          peerPool,
          streamKey,
          examTagPrefix: getExamTagPrefix(profile, mode),
          needed: remainingNeeded + 4,
          seedNum,
        })
      : [];

  const merged: McqQuestion[] = [...shuffledCurated];
  const seenQuestions = new Set(merged.map((m) => m.question));
  for (const g of generated) {
    if (merged.length >= targetCount) break;
    if (!seenQuestions.has(g.question)) {
      seenQuestions.add(g.question);
      merged.push(g);
    }
  }

  return merged.slice(0, targetCount);
}

export function getScopedCodingChallenges(options: {
  profile: Pick<
    StudentProfile,
    | "stream"
    | "schoolBoard"
    | "schoolClass"
    | "interBoard"
    | "interYear"
    | "interGroup"
    | "engRegulation"
    | "engYear"
    | "engSemester"
    | "engBranch"
    | "competitiveTrack"
  >;
  mode?: SyllabusMode;
  subjectId?: string;
  topicId?: string;
  streamKey?: string;
  count?: number;
  seed?: string;
}): CodingChallenge[] {
  const {
    profile,
    mode = "academic",
    subjectId,
    topicId,
    streamKey = "scoped",
    count = 10,
    seed = "1",
  } = options;

  const targetCount = Math.max(5, Math.min(20, count));
  const seedNum = hashSeed(`code:${streamKey}:${subjectId || ""}:${topicId || ""}:${seed}`);

  const scopedSubjects = getScopedSubjects(profile, mode);
  const scopedSubjectIds = new Set(scopedSubjects.map((s) => s.id));
  const peerPool = scopedSubjects.flatMap((subject) =>
    subject.topics.map((topic) => ({ subject, topic }))
  );

  let targetTopics = peerPool;
  let curatedPool: CodingChallenge[] = [];

  if (topicId) {
    targetTopics = peerPool.filter((e) => e.topic.id === topicId);
    curatedPool = CODING_CHALLENGE_BANK.filter((c) => c.topicId === topicId);
  } else if (subjectId && scopedSubjectIds.has(subjectId)) {
    targetTopics = peerPool.filter((e) => e.subject.id === subjectId);
    curatedPool = CODING_CHALLENGE_BANK.filter((c) => c.subjectId === subjectId);
  } else {
    curatedPool = CODING_CHALLENGE_BANK.filter((c) => scopedSubjectIds.has(c.subjectId));
  }

  const shuffledCurated = seededShuffle(curatedPool, seedNum);
  const remaining = Math.max(0, targetCount - shuffledCurated.length);

  const generated =
    remaining > 0
      ? generateCodingFromTopics({
          targetTopics: seededShuffle(targetTopics, seedNum + 13),
          streamKey,
          needed: remaining + 2,
          seedNum,
        })
      : [];

  const merged = [...shuffledCurated];
  const seenIds = new Set(merged.map((m) => m.id));
  for (const g of generated) {
    if (merged.length >= targetCount) break;
    if (!seenIds.has(g.id)) {
      seenIds.add(g.id);
      merged.push(g);
    }
  }

  return merged.slice(0, targetCount);
}
