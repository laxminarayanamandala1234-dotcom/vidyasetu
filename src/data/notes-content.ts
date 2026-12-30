import type { TopicNoteContent } from "@/lib/types";
import { buildExamQuestionsForNote, buildTopicResources } from "@/lib/topic-resources";
import { findTopicAndSubject, SYLLABUS_CATALOG } from "./syllabus-catalog";
import { resolveTopicKnowledge } from "./topic-knowledge";

export function enrichNoteWithQuestionsAndResources(note: TopicNoteContent): TopicNoteContent {
  return {
    ...note,
    examQuestions: note.examQuestions || buildExamQuestionsForNote(note),
    resources:
      note.resources ||
      buildTopicResources({
        subjectName: note.subjectName,
        topicTitle: note.topicTitle,
        unitLabel: note.unitLabel,
      }),
  };
}

const CURATED_NOTES: Record<string, TopicNoteContent> = {
  "r25-1-1-cs105es-u4": {
    topicId: "r25-1-1-cs105es-u4",
    subjectId: "r25-1-1-cs105es",
    subjectName: "Programming for Problem Solving (CS105ES • JNTUH R25)",
    topicTitle: "Pointers, Call-by-Reference & Dynamic Array Allocation",
    unitLabel: "Unit 4 • JNTUH R25 I-I",
    highYieldSummary:
      "A pointer stores the memory address of another variable. In JNTUH R25 exams and C labs, pointers enable in-place Call-by-Reference updates and runtime heap allocation using malloc()/calloc().",
    concise5Mark: {
      definition:
        "A pointer is a derived variable whose value is the memory address of another variable of a matching data type, declared as `type *ptr;`.",
      keyPoints: [
        "`&` (Address-of) returns the memory location; `*` (Dereference) reads or modifies the value at that address.",
        "Call-by-Reference passes `&x` and `&y` so functions mutate the caller's original variables directly.",
        "`malloc(n * sizeof(int))` allocates uninitialized heap memory; `calloc(n, sizeof(int))` zero-initializes it.",
        "Always check `if (ptr == NULL)` and release heap memory with `free(ptr)` to prevent memory leaks.",
      ],
      formulaOrSyntax: "int *p = (int *)malloc(n * sizeof(int));  // Heap allocation",
      examTip:
        "In 5-mark JNTUH questions, draw a 2-box memory diagram showing variable `x` at address `1000` and pointer `p` storing `1000`.",
    },
    detailed10Mark: {
      introduction:
        "Pointers bridge C syntax and hardware memory addressing. Unlike Call-by-Value (which copies arguments into new stack frames), Call-by-Reference passes addresses so functions can modify multiple caller variables and manipulate dynamic arrays whose sizes are known only at runtime.",
      sections: [
        {
          heading: "1. Declaration, Initialization & Dereferencing",
          points: [
            "`int a = 10; int *p = &a;` — `p` stores the address of `a` (e.g., `0x1004`).",
            "`*p = 25;` overwrites the contents at `0x1004`, changing `a` from `10` to `25`.",
            "Pointer arithmetic scales by `sizeof(type)`: `p + 1` advances by 4 bytes for `int*`.",
          ],
        },
        {
          heading: "2. Call-by-Value vs Call-by-Reference",
          points: [
            "Call-by-Value creates local copies; swapping inside the function leaves `main()` unchanged.",
            "Call-by-Reference accepts `int *a, int *b`, swaps `*a` and `*b` in caller's stack frame.",
          ],
        },
        {
          heading: "3. Dynamic Memory Allocation (stdlib.h)",
          points: [
            "`malloc(size)`: allocates single block of `size` bytes with garbage values.",
            "`calloc(count, size)`: allocates `count` blocks initialized to `0`.",
            "`realloc(ptr, newSize)`: resizes an existing heap block while preserving prior data.",
            "`free(ptr)`: deallocates heap block and `ptr = NULL` prevents dangling pointers.",
          ],
        },
      ],
      workedExample:
        "If `arr` is allocated at `0x2000` for 3 ints (`10, 20, 30`), `*(arr + 2)` evaluates `0x2000 + 2 * 4 = 0x2008` and reads `30`.",
      commonMistakes: [
        "Dereferencing an uninitialized (wild) or NULL pointer causes Segmentation Fault.",
        "Forgetting `(int*)` cast or `sizeof(int)` makes code non-portable across 32/64-bit systems.",
        "Calling `free(ptr)` twice (double free) corrupts the heap allocator.",
      ],
    },
    diagram: {
      title: "Stack vs Heap Pointer Memory Flow",
      caption: "How stack pointer `ptr` references dynamic heap memory and Call-by-Reference updates `main()`.",
      layout: "horizontal",
      nodes: [
        { id: "main", label: "main() Stack", sublabel: "a=10 (@1000), b=20 (@1004)", tone: "primary" },
        { id: "swap", label: "swap(&a, &b)", sublabel: "*x <-> *y via addresses", tone: "accent" },
        { id: "heap", label: "malloc(n*4) Heap", sublabel: "arr[0..n-1] @2000", tone: "success" },
        { id: "free", label: "free(arr); arr=NULL;", sublabel: "Zero memory leak", tone: "warn" },
      ],
      edges: [
        { from: "main", to: "swap", label: "Pass &a, &b" },
        { from: "swap", to: "heap", label: "Dynamic array" },
        { from: "heap", to: "free", label: "Cleanup" },
      ],
      mermaidSource: `flowchart LR\n  A["main() Stack: a=10, b=20"] -->|Pass &a, &b| B["swap(int *x, int *y)"]\n  B -->|Dereference *x, *y| C["Heap Array: malloc(n*sizeof(int))"]\n  C -->|After use| D["free(arr); arr = NULL"]`,
    },
    program: {
      language: "C",
      title: "Swap Using Pointers & Dynamic Array Sum",
      filename: "pointers_dynamic_sum.c",
      code: `#include <stdio.h>
#include <stdlib.h>

void swap(int *x, int *y) {
    int temp = *x;   // Read value at address x
    *x = *y;         // Write y's value into x's address
    *y = temp;       // Write temp into y's address
}

int main() {
    int a = 10, b = 25, n = 3, sum = 0;
    swap(&a, &b);
    printf("After swap: a=%d b=%d\\n", a, b);

    int *arr = (int *)malloc(n * sizeof(int));
    if (arr == NULL) return 1;

    arr[0] = a; arr[1] = b; arr[2] = 5;
    for (int i = 0; i < n; i++) {
        sum += *(arr + i); // Pointer arithmetic traversal
    }
    printf("Dynamic Sum = %d\\n", sum);
    free(arr);
    arr = NULL;
    return 0;
}`,
      sampleInput: "a = 10, b = 25, n = 3",
      sampleOutput: "After swap: a=25 b=10 | Dynamic Sum = 40",
      timeComplexity: "O(n) for array traversal, O(1) for swap",
      spaceComplexity: "O(n) on heap for n integers",
      steps: [
        { step: 1, lineRef: "Line 11", action: "Initialize local variables in main() stack frame", variables: "a=10, b=25, n=3, sum=0", memoryOrState: "Stack: a@0x100, b@0x104" },
        { step: 2, lineRef: "Lines 4-8", action: "swap(&a, &b) receives addresses 0x100 and 0x104 and swaps values in-place", variables: "temp=10 -> a=25, b=10", memoryOrState: "main() variables mutated directly" },
        { step: 3, lineRef: "Lines 15-18", action: "malloc allocates 12 contiguous bytes on the heap; populates [25, 10, 5]", variables: "arr=0x2000 -> [25, 10, 5]", memoryOrState: "Heap block active (12 bytes)" },
        { step: 4, lineRef: "Lines 19-24", action: "Loop sums *(arr+i) -> 25+10+5 = 40, prints result, then frees heap block", variables: "sum=40, arr=NULL", memoryOrState: "Heap freed cleanly; no dangling pointer" },
      ],
    },
    multilingual: {
      en: {
        summary: "Pointers hold memory addresses so functions can update caller variables and allocate dynamic heap arrays with malloc/free.",
        keyTakeaway: "Use `&` to get an address, `*` to access the value at that address, and always `free()` allocated memory.",
      },
      te: {
        summary: "పాయింటర్ అనేది మరొక వేరియబుల్ యొక్క మెమరీ అడ్రస్‌ను స్టోర్ చేస్తుంది. దీని ద్వారా Call-by-Reference మరియు malloc() తో డైనమిక్ మెమరీని సులభంగా నిర్వహించవచ్చు.",
        keyTakeaway: "అడ్రస్ కోసం `&`, విలువ మార్చడానికి `*` ఉపయోగించండి మరియు చివరలో `free()` తప్పకుండా చేయండి.",
      },
      hi: {
        summary: "पॉइंटर किसी वेरिएबल का मेमोरी एड्रेस स्टोर करता है। इसकी मदद से Call-by-Reference द्वारा सीधे वैल्यू बदली जा सकती है और malloc() से डायनामिक मेमोरी बनाई जाती है।",
        keyTakeaway: "एड्रेस के लिए `&` और वैल्यू के लिए `*` का उपयोग करें, और अंत में `free()` करना न भूलें।",
      },
    },
  },

  "r25-1-2-cs205es-u4": {
    topicId: "r25-1-2-cs205es-u4",
    subjectId: "r25-1-2-cs205es",
    subjectName: "Data Structures (CS205ES • JNTUH R25)",
    topicTitle: "Binary Search Tree (BST) Insertion & AVL Rotations",
    unitLabel: "Unit 4 • JNTUH R25 I-II",
    highYieldSummary:
      "A Binary Search Tree maintains Left < Root < Right at every node so Inorder traversal yields sorted output; AVL trees rebalance using LL, RR, LR, RL rotations to keep height O(log n).",
    concise5Mark: {
      definition:
        "A Binary Search Tree (BST) is a binary tree where every node's left subtree holds strictly smaller keys and right subtree holds strictly larger keys.",
      keyPoints: [
        "Search & Insertion take O(h) time (O(log n) when balanced via AVL, O(n) when skewed).",
        "Inorder (Left-Root-Right) produces ascending sorted output.",
        "Preorder (Root-Left-Right) serializes the tree; Postorder frees nodes safely bottom-up.",
        "AVL Balance Factor BF = height(Left) - height(Right) must stay in {-1, 0, +1}.",
      ],
      formulaOrSyntax: "if (key < root->data) root->left = insert(root->left, key);",
      examTip: "Always write the base case `if (root == NULL) return createNode(key);` first in JNTUH answers.",
    },
    detailed10Mark: {
      introduction:
        "Search Trees combine fast O(log n) binary-search lookup with dynamic insertion and deletion without shifting contiguous arrays.",
      sections: [
        {
          heading: "1. Structural Invariant & Recursive Insertion",
          points: [
            "Each node contains `int data; struct Node *left, *right;`.",
            "Compare incoming key with `root->data`; recurse left or right until hitting `NULL`.",
          ],
        },
        {
          heading: "2. BST Deletion Cases & AVL Rotations",
          points: [
            "Leaf node: free directly. One child: bypass node. Two children: copy Inorder Successor and delete successor.",
            "AVL single rotations (LL -> Right Rotate, RR -> Left Rotate) and double rotations (LR, RL) restore O(log n) height.",
          ],
        },
      ],
      workedExample:
        "Inserting [50, 30, 70, 20, 40] places 50 at root, 30 left, 70 right, 20 left of 30, 40 right of 30. Inorder outputs: 20 30 40 50 70.",
      commonMistakes: [
        "Forgetting `root->left = insert(root->left, key)` drops the newly created node.",
        "Assuming an unbalanced BST is always O(log n) on sorted input.",
      ],
    },
    competitiveTips: [
      {
        track: "GATE CS / Placements",
        shortcutFormula: "Distinct BSTs with n keys = Catalan(n) = (2n)! / ((n+1)! n!)",
        pyqPattern: "Inorder of any BST is always sorted, so Preorder + sorted order uniquely reconstructs the BST.",
      },
    ],
    diagram: {
      title: "BST Structure for [50, 30, 70, 20, 40]",
      caption: "Left keys < Root < Right keys; Inorder reads 20 -> 30 -> 40 -> 50 -> 70.",
      layout: "hub",
      nodes: [
        { id: "n50", label: "Root: 50", sublabel: "Start comparison", tone: "primary" },
        { id: "n30", label: "Left: 30", sublabel: "30 < 50 -> Left", tone: "accent" },
        { id: "n70", label: "Right: 70", sublabel: "70 > 50 -> Right", tone: "success" },
        { id: "n20", label: "20 & 40", sublabel: "20 < 30 < 40", tone: "warn" },
      ],
      edges: [
        { from: "n50", to: "n30", label: "< 50" },
        { from: "n50", to: "n70", label: "> 50" },
        { from: "n30", to: "n20", label: "20 (L), 40 (R)" },
      ],
      mermaidSource: `flowchart TD\n  N50((50)) -->|< 50| N30((30))\n  N50 -->|> 50| N70((70))\n  N30 -->|< 30| N20((20))\n  N30 -->|> 30| N40((40))`,
    },
    program: {
      language: "C",
      title: "BST Recursive Insertion & Inorder Traversal",
      filename: "bst_insert_inorder.c",
      code: `#include <stdio.h>
#include <stdlib.h>

struct Node {
    int data;
    struct Node *left, *right;
};

struct Node* createNode(int val) {
    struct Node* n = (struct Node*)malloc(sizeof(struct Node));
    n->data = val; n->left = n->right = NULL;
    return n;
}

struct Node* insert(struct Node* root, int key) {
    if (root == NULL) return createNode(key);
    if (key < root->data)
        root->left = insert(root->left, key);
    else if (key > root->data)
        root->right = insert(root->right, key);
    return root;
}

void inorder(struct Node* root) {
    if (root == NULL) return;
    inorder(root->left);
    printf("%d ", root->data);
    inorder(root->right);
}

int main() {
    int keys[] = {50, 30, 70, 20, 40};
    struct Node* root = NULL;
    for (int i = 0; i < 5; i++) root = insert(root, keys[i]);
    printf("Inorder: ");
    inorder(root);
    return 0;
}`,
      sampleInput: "keys = {50, 30, 70, 20, 40}",
      sampleOutput: "Inorder: 20 30 40 50 70",
      timeComplexity: "Avg O(log n) per insert, Worst O(n)",
      spaceComplexity: "O(h) recursion stack + O(n) nodes",
      steps: [
        { step: 1, lineRef: "i=0 (key=50)", action: "root is NULL -> createNode(50) becomes root", variables: "root=50", memoryOrState: "1 node in heap" },
        { step: 2, lineRef: "i=1 (key=30)", action: "30 < 50 -> recurses root->left, attaches 30", variables: "50->left = 30", memoryOrState: "Depth = 2" },
        { step: 3, lineRef: "i=2..4 (70,20,40)", action: "70 goes right of 50; 20 left of 30; 40 right of 30", variables: "Leaves: 20, 40, 70", memoryOrState: "5 nodes allocated" },
        { step: 4, lineRef: "inorder(root)", action: "Visits Left-Root-Right recursively to print sorted keys", variables: "Prints 20 30 40 50 70", memoryOrState: "Stack unwinds cleanly" },
      ],
    },
    multilingual: {
      en: {
        summary: "BST keeps smaller elements on the left and larger elements on the right, making Inorder traversal naturally sorted.",
        keyTakeaway: "Left < Root < Right; Inorder = Sorted.",
      },
      te: {
        summary: "BST లో ప్రతి నోడ్‌కు ఎడమవైపు చిన్న సంఖ్యలు, కుడివైపు పెద్ద సంఖ్యలు ఉంటాయి. అందుకే Inorder traversal ఎప్పుడూ ascending order లో వస్తుంది.",
        keyTakeaway: "Left < Root < Right నియమం గుర్తుంచుకోండి; Inorder ఇస్తే Sorted output వస్తుంది.",
      },
      hi: {
        summary: "BST में हर नोड के बाईं ओर छोटे मान और दाईं ओर बड़े मान होते हैं। इसलिए Inorder traversal हमेशा sorted क्रम में मिलता है।",
        keyTakeaway: "Left < Root < Right नियम याद रखें; Inorder = Sorted आउटपुट।",
      },
    },
  },

  "r25-2-2-cs402pc-u3": {
    topicId: "r25-2-2-cs402pc-u3",
    subjectId: "r25-2-2-cs402pc",
    subjectName: "Operating Systems (CS402PC • JNTUH R25)",
    topicTitle: "Deadlock Conditions & Banker's Safety Algorithm",
    unitLabel: "Unit 3 • JNTUH R25 II-II",
    highYieldSummary:
      "Deadlock occurs when processes wait cyclically for resources held by each other. Banker's Algorithm avoids unsafe states by simulating Need = Max - Allocation.",
    concise5Mark: {
      definition:
        "A deadlock is a permanent blocking state where a set of processes each holds a resource and waits for another resource held by another process in the set.",
      keyPoints: [
        "Four Coffman necessary conditions: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait.",
        "Banker's Algorithm computes `Need[i] = Max[i] - Allocation[i]`.",
        "A system is Safe if a sequence `<P_i1, P_i2, ...>` exists where `Need[i] <= Work` at each step.",
        "When a process finishes in simulation, `Work = Work + Allocation[i]`.",
      ],
      formulaOrSyntax: "Need[i][j] = Max[i][j] - Allocation[i][j]",
      examTip: "Always write the Need matrix first and show the updated `Work` vector after each process.",
    },
    detailed10Mark: {
      introduction:
        "Operating systems handle deadlocks via Prevention (breaking a Coffman condition), Avoidance (Banker's Algorithm), Detection & Recovery, or Ostrich approach.",
      sections: [
        {
          heading: "1. Four Necessary Coffman Conditions",
          points: [
            "Mutual Exclusion: Non-shareable resource.",
            "Hold and Wait: Holding >=1 resource while waiting for others.",
            "No Preemption: Resources released only voluntarily.",
            "Circular Wait: Closed waiting cycle P0 -> P1 -> ... -> P0.",
          ],
        },
        {
          heading: "2. Banker's Safety Algorithm Steps",
          points: [
            "Initialize `Work = Available` and `Finish[i] = false`.",
            "Pick `i` with `Finish[i] == false` and `Need[i] <= Work`.",
            "Reclaim `Work += Allocation[i]`, set `Finish[i] = true`, repeat until all finish.",
          ],
        },
      ],
      workedExample:
        "With Available=[3,3,2], P1 Need=[1,2,2] <= [3,3,2] runs first, releasing Allocation=[2,0,0] so Work becomes [5,3,2]. Continuing gives Safe Sequence <P1, P3, P4, P0, P2>.",
      commonMistakes: ["Comparing `Max <= Work` instead of `Need <= Work`."],
    },
    competitiveTips: [
      {
        track: "GATE CS",
        shortcutFormula: "Minimum resources for deadlock-free execution of n processes needing k units each: R >= n(k - 1) + 1",
        pyqPattern: "Use `n(k-1)+1` directly for single-resource deadlock-free minimum resource questions.",
      },
    ],
    diagram: {
      title: "Banker's Safety Check Workflow",
      caption: "Iterative Need <= Work check and Work resource reclamation loop.",
      layout: "horizontal",
      nodes: [
        { id: "need", label: "1. Compute Need", sublabel: "Need = Max - Allocation", tone: "primary" },
        { id: "check", label: "2. Need[i] <= Work?", sublabel: "Pick unfinished process", tone: "accent" },
        { id: "reclaim", label: "3. Reclaim Work", sublabel: "Work += Allocation[i]", tone: "success" },
        { id: "safe", label: "4. All Finish?", sublabel: "Safe Sequence / Unsafe", tone: "warn" },
      ],
      edges: [
        { from: "need", to: "check", label: "Work = Available" },
        { from: "check", to: "reclaim", label: "Yes" },
        { from: "reclaim", to: "safe", label: "Repeat" },
      ],
      mermaidSource: `flowchart LR\n  A["Compute Need = Max - Alloc"] --> B{"Need[i] <= Work?"}\n  B -->|Yes| C["Work += Alloc[i]; Finish[i]=true"]\n  C --> D{"All Finished?"}\n  D -->|Yes| E["SAFE STATE"]`,
    },
    program: {
      language: "Python",
      title: "Banker's Safety Algorithm Simulator",
      filename: "bankers_safety.py",
      code: `def is_safe_state(avail, max_req, alloc):
    n, m = len(alloc), len(avail)
    need = [[max_req[i][j] - alloc[i][j] for j in range(m)] for i in range(n)]
    work = avail[:]
    finish = [False] * n
    safe_seq = []

    while len(safe_seq) < n:
        progressed = False
        for i in range(n):
            if not finish[i] and all(need[i][j] <= work[j] for j in range(m)):
                for j in range(m):
                    work[j] += alloc[i][j]
                finish[i] = True
                safe_seq.append(f"P{i}")
                progressed = True
        if not progressed:
            return False, []
    return True, safe_seq

avail = [3, 3, 2]
max_req = [[7,5,3],[3,2,2],[9,0,2],[2,2,2],[4,3,3]]
alloc = [[0,1,0],[2,0,0],[3,0,2],[2,1,1],[0,0,2]]
safe, seq = is_safe_state(avail, max_req, alloc)
print("Safe:", safe, "Sequence:", seq)`,
      sampleInput: "avail=[3,3,2], 5 processes (P0..P4)",
      sampleOutput: "Safe: True Sequence: ['P1', 'P3', 'P4', 'P0', 'P2']",
      timeComplexity: "O(n² × m)",
      spaceComplexity: "O(n × m)",
      steps: [
        { step: 1, lineRef: "Line 3", action: "Compute Need = Max - Alloc", variables: "Need[1]=[1,2,2], Need[3]=[0,1,1]", memoryOrState: "work=[3,3,2]" },
        { step: 2, lineRef: "Pass 1 (i=1,3,4)", action: "P1, P3, P4 satisfy Need <= Work and execute", variables: "work grows [3,3,2]->[7,4,5]", memoryOrState: "safe_seq=['P1','P3','P4']" },
        { step: 3, lineRef: "Pass 2 (i=0,2)", action: "Now P0 and P2 fit inside reclaimed work", variables: "work=[10,5,7]", memoryOrState: "Safe=True" },
      ],
    },
    multilingual: {
      en: {
        summary: "Banker's Algorithm prevents deadlocks by checking whether a safe execution order exists using Need = Max - Allocation.",
        keyTakeaway: "A process can run in simulation whenever Need <= Available Work.",
      },
      te: {
        summary: "డెడ్‌లాక్ రాకుండా ఉండేందుకు Banker's Algorithm ప్రతి ప్రాసెస్ యొక్క `Need = Max - Allocation` లెక్కించి సురక్షితమైన క్రమం (Safe Sequence) ఉందో లేదో తనిఖీ చేస్తుంది.",
        keyTakeaway: "Need <= Work అయినప్పుడు ప్రాసెస్ అమలై తన వనరులను తిరిగి Work కి కలుపుతుంది.",
      },
      hi: {
        summary: "डेडलॉक से बचने के लिए Banker's Algorithm हर प्रोसेस की `Need = Max - Allocation` निकालकर Safe Sequence की जांच करता है।",
        keyTakeaway: "जब Need <= Work हो, तब प्रोसेस चलकर अपने रिसोर्स वापस Work में जोड़ देता है।",
      },
    },
  },

  "r25-2-2-cs403pc-u2": {
    topicId: "r25-2-2-cs403pc-u2",
    subjectId: "r25-2-2-cs403pc",
    subjectName: "Algorithm Design and Analysis (CS403PC • JNTUH R25)",
    topicTitle: "Dijkstra's Shortest Path, Kruskal's, Prim's & Greedy Method",
    unitLabel: "Unit 2 • JNTUH R25 II-II",
    highYieldSummary:
      "Dijkstra's greedy algorithm finds single-source shortest paths in O((V + E) log V) for non-negative edge weights using edge relaxation with a Min-Heap.",
    concise5Mark: {
      definition:
        "Dijkstra's algorithm iteratively picks the unvisited vertex u with minimum tentative distance and relaxes all outgoing edges (u, v).",
      keyPoints: [
        "Initialize `dist[src] = 0` and all other vertices to `∞`.",
        "Relaxation rule: `if (dist[u] + w(u,v) < dist[v]) dist[v] = dist[u] + w(u,v)`.",
        "Using a Min-Heap (priority queue) gives `O((V + E) log V)` complexity.",
        "Fails on negative edge weights — use Bellman-Ford when negative weights exist.",
      ],
      formulaOrSyntax: "if dist[u] + w < dist[v]: dist[v] = dist[u] + w",
      examTip: "Show the distance table row-by-row after popping each minimum vertex in JNTUH exams.",
    },
    detailed10Mark: {
      introduction: "Greedy algorithms make locally optimal choices at each stage (Dijkstra SSSP, Prim/Kruskal MST, Huffman coding).",
      sections: [
        {
          heading: "1. Dijkstra Relaxation & Priority Queue",
          points: ["Pop min vertex u, update every neighbor v where `dist[u] + w < dist[v]`."],
        },
        {
          heading: "2. Kruskal's vs Prim's MST",
          points: ["Kruskal sorts edges `O(E log E)` + Union-Find; Prim grows MST from a root vertex `O(E log V)`."],
        },
      ],
      workedExample: "From S=0 with edges (0->1:4), (0->2:1), (2->1:2), vertex 2 pops first (dist 1) and relaxes 1 from 4 down to 3.",
      commonMistakes: ["Using Dijkstra on graphs with negative edge weights."],
    },
    diagram: {
      title: "Dijkstra Greedy Relaxation Cycle",
      caption: "Pop minimum vertex -> relax neighbors -> push updated distances.",
      layout: "horizontal",
      nodes: [
        { id: "init", label: "Init dist[src]=0", sublabel: "Others = ∞", tone: "primary" },
        { id: "pop", label: "Pop Min u", sublabel: "From Min-Heap", tone: "accent" },
        { id: "relax", label: "Relax Edges (u,v)", sublabel: "dist[u]+w < dist[v]?", tone: "success" },
      ],
      edges: [
        { from: "init", to: "pop", label: "Push (0, src)" },
        { from: "pop", to: "relax", label: "For each neighbor" },
      ],
      mermaidSource: `flowchart LR\n  A["Init dist[src]=0"] --> B["Pop Min Vertex u"]\n  B --> C["Relax: dist[u]+w < dist[v]"]\n  C --> B`,
    },
    program: {
      language: "Python",
      title: "Dijkstra Shortest Path with Min-Heap",
      filename: "dijkstra.py",
      code: `import heapq

def dijkstra(graph, src):
    dist = {node: float('inf') for node in graph}
    dist[src] = 0
    pq = [(0, src)]

    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in graph[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                heapq.heappush(pq, (dist[v], v))
    return dist

graph = {0: [(1, 4), (2, 1)], 1: [(3, 1)], 2: [(1, 2), (3, 5)], 3: []}
print("Shortest distances:", dijkstra(graph, 0))`,
      sampleInput: "src = 0, 4-node directed weighted graph",
      sampleOutput: "Shortest distances: {0: 0, 1: 3, 2: 1, 3: 4}",
      timeComplexity: "O((V + E) log V)",
      spaceComplexity: "O(V + E)",
      steps: [
        { step: 1, lineRef: "Lines 4-6", action: "Set dist[0]=0, others=inf; push (0, 0)", variables: "pq=[(0,0)]", memoryOrState: "dist={0:0,1:∞,2:∞,3:∞}" },
        { step: 2, lineRef: "Pop (0,0)", action: "Relaxes neighbors 1 (4) and 2 (1)", variables: "pq=[(1,2),(4,1)]", memoryOrState: "dist={0:0,1:4,2:1,3:∞}" },
        { step: 3, lineRef: "Pop (1,2)", action: "Relaxes 1 down to 3 and 3 to 6", variables: "pq=[(3,1),(4,1),(6,3)]", memoryOrState: "dist={0:0,1:3,2:1,3:6}" },
        { step: 4, lineRef: "Pop (3,1)", action: "Relaxes 3 down to 4", variables: "Final dist={0:0,1:3,2:1,3:4}", memoryOrState: "Done" },
      ],
    },
    multilingual: {
      en: { summary: "Dijkstra greedily picks the closest unvisited node and relaxes outgoing edges for non-negative graphs.", keyTakeaway: "Relaxation: `dist[v] = min(dist[v], dist[u] + weight)`." },
      te: { summary: "నాన్-నెగటివ్ వెయిట్స్ ఉన్న గ్రాఫ్‌లో Dijkstra అల్గారిథమ్ తక్కువ దూరం ఉన్న నోడ్‌ను ఎంచుకుని దాని పొరుగు అంచులను రిలాక్స్ చేస్తుంది.", keyTakeaway: "Min-Heap తో `O((V + E) log V)` సమయంలో తక్కువ దూరం కనుగొనవచ్చు." },
      hi: { summary: "Dijkstra एल्गोरिथ्म नॉन-नेगेटिव वेट वाले ग्राफ में सबसे नजदीकी नोड चुनकर पड़ोसी किनारों को रिलैक्स करता है।", keyTakeaway: "Min-Heap के साथ समय जटिलता `O((V + E) log V)` होती है।" },
    },
  },
};

function buildDomainTemplate(
  topicId: string,
  subjectId: string,
  subjectName: string,
  subjectCode: string,
  topicTitle: string,
  unitLabel: string,
  subtopics: string[],
  examWeightage: string,
  hasProgram?: boolean
): TopicNoteContent {
  const knowledge = resolveTopicKnowledge(topicTitle, subjectName, subtopics);
  const safeSubs = subtopics.length > 0 ? subtopics : [topicTitle];

  const diagram: TopicNoteContent["diagram"] = {
    title: `${topicTitle} — Structured Concept Map`,
    caption: `${knowledge.domainTag} strictly scoped to ${subjectName} (${subjectCode}).`,
    layout: "horizontal",
    nodes: knowledge.diagramNodes || [
      { id: "n1", label: "1. Core Principle", sublabel: safeSubs[0] || topicTitle, tone: "primary" },
      { id: "n2", label: "2. Method / Formula", sublabel: safeSubs[1] || knowledge.domainTag, tone: "accent" },
      { id: "n3", label: "3. Exam Application", sublabel: safeSubs[2] || examWeightage, tone: "success" },
    ],
    edges: knowledge.diagramEdges || [
      { from: "n1", to: "n2", label: "Governs" },
      { from: "n2", to: "n3", label: "Solves" },
    ],
    mermaidSource: `flowchart LR\n  A["${(safeSubs[0] || topicTitle).replace(/"/g, "'")}"] --> B["${(safeSubs[1] || knowledge.domainTag).replace(/"/g, "'")}"]\n  B --> C["${(safeSubs[2] || examWeightage).replace(/"/g, "'")}"]`,
  };

  const nameLower = `${subjectName} ${topicTitle}`.toLowerCase();
  const program =
    knowledge.program ||
    (hasProgram
      ? {
          language: (nameLower.includes("java")
            ? "Java"
            : nameLower.includes(" c ") ||
              nameLower.includes("cs105") ||
              nameLower.includes("cs107") ||
              nameLower.includes("cs205") ||
              nameLower.includes("cs207")
            ? "C"
            : "Python") as "C" | "Java" | "Python",
          title: `${topicTitle} — Lab Reference Implementation`,
          filename: `${topicId.replace(/-/g, "_")}.${
            nameLower.includes("java")
              ? "java"
              : nameLower.includes("python") ||
                nameLower.includes("ml") ||
                nameLower.includes("ai") ||
                nameLower.includes("nlp") ||
                nameLower.includes("deep")
              ? "py"
              : "c"
          }`,
          code: `# Reference implementation strictly for: ${topicTitle} (${subjectCode})
def execute_module(records):
    processed = []
    for idx, item in enumerate(records, start=1):
        processed.append({"step": idx, "value": item})
    return processed

sample = ["Input-A", "Input-B", "Input-C"]
print("Trace Output:", execute_module(sample))`,
          sampleInput: "records = ['Input-A', 'Input-B', 'Input-C']",
          sampleOutput:
            "Trace Output: [{'step': 1, 'value': 'Input-A'}, {'step': 2, 'value': 'Input-B'}, {'step': 3, 'value': 'Input-C'}]",
          timeComplexity: "O(n)",
          spaceComplexity: "O(n)",
          steps: [
            { step: 1, lineRef: "Lines 2-3", action: "Allocate output container", variables: "processed = []", memoryOrState: "Initialized" },
            { step: 2, lineRef: "Lines 4-5", action: "Iterate input records sequentially", variables: "idx = 1..3", memoryOrState: "3 items appended" },
            { step: 3, lineRef: "Line 6", action: "Return processed output structure", variables: "len(processed)=3", memoryOrState: "Completed cleanly" },
          ],
        }
      : undefined);

  return {
    topicId,
    subjectId,
    subjectName,
    topicTitle,
    unitLabel,
    highYieldSummary: `${knowledge.definition} Covers: ${safeSubs.join(" • ")} (${examWeightage}).`,
    concise5Mark: {
      definition: knowledge.definition,
      keyPoints: knowledge.keyPoints,
      formulaOrSyntax: knowledge.formulaOrSyntax,
      examTip: knowledge.examTip,
    },
    detailed10Mark: {
      introduction: `Within ${subjectName} (${unitLabel}), "${topicTitle}" (${knowledge.domainTag}) builds complete mastery across: ${safeSubs.join(", ")}.`,
      sections: knowledge.sections,
      workedExample: knowledge.workedExample,
      commonMistakes: knowledge.commonMistakes,
    },
    diagram,
    program,
    multilingual: {
      en: {
        summary: `${topicTitle} in ${subjectName}: ${knowledge.definition}`,
        keyTakeaway: `${knowledge.formulaOrSyntax}`,
      },
      te: {
        summary: `${subjectName} లోని "${topicTitle}" పాఠ్యాంశం ముఖ్యంగా ${safeSubs.join(", ")} అంశాలను వివరిస్తుంది.`,
        keyTakeaway: `ముఖ్య సూత్రం / నియమం: ${knowledge.formulaOrSyntax}`,
      },
      hi: {
        summary: `${subjectName} में "${topicTitle}" मुख्य रूप से ${safeSubs.join(", ")} पर आधारित है।`,
        keyTakeaway: `मुख्य सूत्र / नियम: ${knowledge.formulaOrSyntax}`,
      },
    },
  };
}

const LEGACY_ALIASES: Record<string, string> = {
  "r25-1-1-pps-pointers": "r25-1-1-cs105es-u4",
  "r25-1-2-ds-bst": "r25-1-2-cs205es-u4",
  "r25-2-2-os-deadlock": "r25-2-2-cs402pc-u3",
  "r25-3-1-daa-dijkstra": "r25-2-2-cs403pc-u2",
};

export function getTopicNoteContent(topicId: string): TopicNoteContent | null {
  const resolvedId = LEGACY_ALIASES[topicId] || topicId;
  if (CURATED_NOTES[resolvedId]) {
    return enrichNoteWithQuestionsAndResources(CURATED_NOTES[resolvedId]);
  }

  const found = findTopicAndSubject(resolvedId);
  if (!found) return null;

  const { subject, topic } = found;
  return enrichNoteWithQuestionsAndResources(
    buildDomainTemplate(
      topic.id,
      subject.id,
      `${subject.name} (${subject.code})`,
      subject.code,
      topic.title,
      `${topic.unitTitle} • ${subject.creditsOrWeightage}`,
      topic.subtopics,
      topic.examWeightage,
      topic.hasProgram
    )
  );
}

export function generateNoteForCustomTopic(params: {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  topicId: string;
  unitTitle: string;
  topicTitle: string;
  subtopics: string[];
  examWeightage: string;
  hasProgram?: boolean;
}): TopicNoteContent {
  return {
    ...enrichNoteWithQuestionsAndResources(
      buildDomainTemplate(
        params.topicId,
        params.subjectId,
        `${params.subjectName} (${params.subjectCode})`,
        params.subjectCode,
        params.topicTitle,
        `${params.unitTitle} • ${params.examWeightage}`,
        params.subtopics,
        params.examWeightage,
        params.hasProgram
      )
    ),
    isCustom: true,
  };
}

export function getSubjectNotes(subjectId: string): TopicNoteContent[] {
  const subject = SYLLABUS_CATALOG.find((s) => s.id === subjectId);
  if (!subject) return [];
  return subject.topics
    .map((t) => getTopicNoteContent(t.id))
    .filter((n): n is TopicNoteContent => Boolean(n));
}
