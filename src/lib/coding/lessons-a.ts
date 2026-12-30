import type { CodingLanguageId, CodingLesson } from "./types";

export const LESSONS_A: Partial<Record<CodingLanguageId, CodingLesson[]>> = {
  html: [
    {
      id: "html-l1",
      title: "1. Semantic HTML Structure",
      summary: "Use meaningful tags like header, main, section, and footer for accessibility and SEO.",
      points: [
        "Wrap primary content inside <main> and group themes with <section>.",
        "Always pair <label> with <input> for screen readers.",
      ],
      snippet: `<header><h1>VidyaSetu</h1></header>\n<main>\n  <section>\n    <h2>Today's Goal</h2>\n    <p>Complete 2 coding lab programs.</p>\n  </section>\n</main>`,
    },
    {
      id: "html-l2",
      title: "2. CSS Flexbox Layout",
      summary: "Align items horizontally or vertically with responsive wrapping.",
      points: [
        "display: flex activates flex context on the container.",
        "Use gap, justify-content, and flex-wrap for clean spacing.",
      ],
      snippet: `<div style="display:flex;gap:12px;flex-wrap:wrap;font-family:sans-serif">\n  <div style="background:#e0e7ff;padding:12px;border-radius:8px">OS</div>\n  <div style="background:#dcfce7;padding:12px;border-radius:8px">DBMS</div>\n  <div style="background:#fef3c7;padding:12px;border-radius:8px">CN</div>\n</div>`,
    },
    {
      id: "html-l3",
      title: "3. CSS Grid & Cards",
      summary: "Build responsive multi-column grids without media queries.",
      points: [
        "repeat(auto-fit, minmax(140px, 1fr)) automatically adapts columns.",
      ],
      snippet: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;font-family:sans-serif">\n  <div style="border:1px solid #cbd5e1;padding:10px;border-radius:8px">Unit 1</div>\n  <div style="border:1px solid #cbd5e1;padding:10px;border-radius:8px">Unit 2</div>\n  <div style="border:1px solid #cbd5e1;padding:10px;border-radius:8px">Unit 3</div>\n</div>`,
    },
    {
      id: "html-l4",
      title: "4. DOM Selection & Events",
      summary: "Query elements safely and react to clicks or form submissions.",
      points: [
        "Use addEventListener instead of inline onclick attributes.",
        "Update text with textContent to avoid XSS bugs.",
      ],
      snippet: `<button id="b">Click Me (0)</button>\n<script>\nlet c = 0;\ndocument.getElementById('b').addEventListener('click', (e) => {\n  e.target.textContent = 'Click Me (' + (++c) + ')';\n  console.log('Clicks:', c);\n});\n</script>`,
    },
    {
      id: "html-l5",
      title: "5. Forms & Validation",
      summary: "Intercept submit events and show helpful inline validation states.",
      points: [
        "Call e.preventDefault() inside the submit handler.",
        "Trim input values before checking length or format.",
      ],
      snippet: `<form id="f">\n  <input id="n" placeholder="Your name" />\n  <button>Check</button>\n  <p id="out"></p>\n</form>\n<script>\ndocument.getElementById('f').addEventListener('submit', (e) => {\n  e.preventDefault();\n  const v = document.getElementById('n').value.trim();\n  document.getElementById('out').textContent = v.length >= 2 ? 'Hello, ' + v : 'Enter at least 2 chars';\n});\n</script>`,
    },
  ],

  javascript: [
    {
      id: "js-l1",
      title: "1. Variables & Template Literals",
      summary: "Prefer const by default, let when reassigning, and backtick strings for interpolation.",
      points: [
        "Avoid var due to function-scoping quirks.",
        "Use === instead of == for strict equality.",
      ],
      snippet: `const name = "Ravi";\nlet score = 85;\nscore += 10;\nconsole.log(\`\${name} scored \${score}/100\`);`,
    },
    {
      id: "js-l2",
      title: "2. Functions & Arrow Syntax",
      summary: "Write reusable functions with default parameters and arrow expressions.",
      points: [
        "Arrow functions implicitly return single expressions.",
        "Default parameters avoid manual undefined checks.",
      ],
      snippet: `const area = (w, h = w) => w * h;\nconsole.log("Square:", area(5));\nconsole.log("Rect:", area(5, 8));`,
    },
    {
      id: "js-l3",
      title: "3. Arrays: map, filter, reduce",
      summary: "Transform arrays cleanly without mutating the original list.",
      points: [
        "filter keeps matching items; map transforms each item; reduce combines into one value.",
      ],
      snippet: `const nums = [1, 2, 3, 4, 5, 6];\nconst evenSquares = nums.filter(n => n % 2 === 0).map(n => n * n);\nconst sum = evenSquares.reduce((a, b) => a + b, 0);\nconsole.log(evenSquares, "Sum:", sum);`,
    },
    {
      id: "js-l4",
      title: "4. Objects & Destructuring",
      summary: "Extract properties concisely and clone objects with the spread operator.",
      points: [
        "Destructuring works inside function parameters too.",
        "Use { ...obj, key: val } for immutable updates.",
      ],
      snippet: `const student = { id: 101, name: "Ananya", branch: "CSE" };\nconst { name, branch } = student;\nconst updated = { ...student, year: 3 };\nconsole.log(name, branch, updated);`,
    },
    {
      id: "js-l5",
      title: "5. Maps, Sets & Frequency Counting",
      summary: "Use Set for deduplication and Map/object for O(1) frequency lookups.",
      points: [
        "new Set(arr) removes duplicates in one line.",
      ],
      snippet: `const arr = [2, 3, 2, 5, 3, 7];\nconsole.log("Unique:", [...new Set(arr)]);\nconst freq = new Map();\nfor (const x of arr) freq.set(x, (freq.get(x) || 0) + 1);\nconsole.log("Counts:", Object.fromEntries(freq));`,
    },
    {
      id: "js-l6",
      title: "6. Closures & Timers",
      summary: "Closures remember variables from their outer lexical scope—key for debouncing.",
      points: [
        "Returning an inner function preserves private state like counters or timer IDs.",
      ],
      snippet: `function makeCounter(start = 0) {\n  let n = start;\n  return () => ++n;\n}\nconst next = makeCounter(10);\nconsole.log(next(), next(), next());`,
    },
  ],

  xml: [
    {
      id: "xml-l1",
      title: "1. Well-Formedness Rules",
      summary: "Every XML document needs a single root element, matching case-sensitive closing tags, and quoted attributes.",
      points: [
        "Tags are case-sensitive: <Name> does not close <name>.",
        "Self-close empty tags as <br/> or <item/>.",
      ],
      snippet: `<?xml version="1.0" encoding="UTF-8"?>\n<student id="S101">\n  <name>Kiran</name>\n  <branch>CSE</branch>\n</student>`,
    },
    {
      id: "xml-l2",
      title: "2. Elements vs Attributes",
      summary: "Use attributes for short metadata (ids/codes) and child elements for structured or repeatable values.",
      points: [
        "Attribute values must always be wrapped in single or double quotes.",
      ],
      snippet: `<library>\n  <book isbn="978-0131103627" lang="en">\n    <title>The C Programming Language</title>\n    <author>Kernighan &amp; Ritchie</author>\n  </book>\n</library>`,
    },
    {
      id: "xml-l3",
      title: "3. Escaping Special Characters",
      summary: "Reserved characters inside text must be escaped with XML entities.",
      points: [
        "Use &amp; for &, &lt; for <, &gt; for >, &quot; for \", and &apos; for '.",
      ],
      snippet: `<formula>\n  <expression>a &lt; b &amp;&amp; b &gt; 0</expression>\n  <note>Use &quot;entities&quot; inside XML text.</note>\n</formula>`,
    },
    {
      id: "xml-l4",
      title: "4. Namespaces & Prefixes",
      summary: "Namespaces avoid tag collisions when combining XML vocabularies.",
      points: [
        "Declare with xmlns:prefix=\"URI\" on a root or parent element.",
      ],
      snippet: `<root xmlns:edu="https://vidyasetu.edu/ns">\n  <edu:course code="CS402PC">\n    <edu:title>Operating Systems</edu:title>\n  </edu:course>\n</root>`,
    },
    {
      id: "xml-l5",
      title: "5. Debugging Malformed XML",
      summary: "Spot unclosed tags, mismatched nesting, and unescaped ampersands quickly with DOMParser.",
      points: [
        "Ensure nested tags close in LIFO order: <a><b></b></a>.",
      ],
      snippet: `<timetable>\n  <slot day="Mon" time="09:00">\n    <subject>DBMS</subject>\n  </slot>\n</timetable>`,
    },
  ],

  json: [
    {
      id: "json-l1",
      title: "1. Strict JSON Syntax",
      summary: "JSON supports objects, arrays, strings, numbers, booleans, and null—with strict double quotes.",
      points: [
        "All property keys and string values MUST use double quotes (\").",
        "Trailing commas and comments are invalid in standard JSON.",
      ],
      snippet: `{\n  "name": "VidyaSetu",\n  "version": 2,\n  "active": true,\n  "notes": null\n}`,
    },
    {
      id: "json-l2",
      title: "2. Arrays & Nested Objects",
      summary: "Model hierarchical API responses using nested objects and arrays.",
      points: [
        "Keep array item shapes consistent for easier frontend mapping.",
      ],
      snippet: `{\n  "semester": "2-2",\n  "subjects": [\n    { "code": "CS401PC", "title": "Discrete Maths", "credits": 3 },\n    { "code": "CS402PC", "title": "Operating Systems", "credits": 3 }\n  ]\n}`,
    },
    {
      id: "json-l3",
      title: "3. REST API Response Envelopes",
      summary: "Standard API envelopes pair status metadata with a data payload.",
      points: [
        "Include status, total_results, and results[] for search APIs.",
      ],
      snippet: `{\n  "status": "success",\n  "tier": "cache",\n  "total_results": 1,\n  "results": [{ "title": "Deadlock Handling", "unit": "Unit 3" }]\n}`,
    },
    {
      id: "json-l4",
      title: "4. Quiz / Config Schema",
      summary: "Store multiple-choice questions cleanly using zero-based answer indices.",
      points: [
        "Using answerIndex prevents mismatch bugs from editing option strings.",
      ],
      snippet: `{\n  "question": "Which protocol is connection-oriented?",\n  "options": ["UDP", "TCP", "ICMP", "ARP"],\n  "answerIndex": 1\n}`,
    },
    {
      id: "json-l5",
      title: "5. Fixing Common JSON Errors",
      summary: "Watch for trailing commas, single quotes, and unquoted keys.",
      points: [
        "Use JSON.stringify(obj, null, 2) to pretty-print valid JSON.",
      ],
      snippet: `{\n  "fixed": true,\n  "commonBugs": ["trailing comma", "single quotes", "missing brace"]\n}`,
    },
  ],

  c: [
    {
      id: "c-l1",
      title: "1. Input/Output & Format Specifiers",
      summary: "Use stdio.h with printf/scanf and match format specifiers carefully.",
      points: [
        "%d int, %f float, %lf double, %c char, %s string.",
        "Pass address (&x) to scanf for scalar variables.",
      ],
      snippet: `#include <stdio.h>\nint main(void) {\n  int a, b;\n  if (scanf("%d %d", &a, &b) == 2)\n    printf("Sum = %d\\n", a + b);\n  return 0;\n}`,
    },
    {
      id: "c-l2",
      title: "2. Conditions & Loops",
      summary: "Combine if/else, switch, for, and while loops to control program flow.",
      points: [
        "Check loop termination bounds carefully to avoid infinite loops.",
      ],
      snippet: `#include <stdio.h>\nint main(void) {\n  int n = 5;\n  for (int i = 1; i <= n; i++) printf("%d ", i * i);\n  printf("\\n");\n  return 0;\n}`,
    },
    {
      id: "c-l3",
      title: "3. Functions & Recursion",
      summary: "Break problems into modular functions with a clear base case for recursion.",
      points: [
        "Every recursive function needs a terminating base condition.",
      ],
      snippet: `#include <stdio.h>\nlong fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }\nint main(void) {\n  printf("5! = %ld\\n", fact(5));\n  return 0;\n}`,
    },
    {
      id: "c-l4",
      title: "4. Arrays & Strings",
      summary: "Arrays are contiguous memory blocks; C strings end with the null byte '\\0'.",
      points: [
        "Always check array index bounds (0 to n-1).",
      ],
      snippet: `#include <stdio.h>\n#include <string.h>\nint main(void) {\n  char s[] = "VidyaSetu";\n  printf("Length = %zu\\n", strlen(s));\n  return 0;\n}`,
    },
    {
      id: "c-l5",
      title: "5. Pointers & Address Arithmetic",
      summary: "Pointers store memory addresses; * dereferences and & takes the address.",
      points: [
        "p + 1 advances by sizeof(*p) bytes automatically.",
      ],
      snippet: `#include <stdio.h>\nint main(void) {\n  int a[] = {10, 20, 30}, *p = a;\n  for (int i = 0; i < 3; i++) printf("%d ", *(p + i));\n  printf("\\n");\n  return 0;\n}`,
    },
    {
      id: "c-l6",
      title: "6. Structures (struct)",
      summary: "Group related fields of different types into a single record.",
      points: [
        "Use dot (.) for values and arrow (->) for pointers to structs.",
      ],
      snippet: `#include <stdio.h>\nstruct Student { int roll; char name[20]; float gpa; };\nint main(void) {\n  struct Student s = {1, "Asha", 9.1f};\n  printf("%d %s %.1f\\n", s.roll, s.name, s.gpa);\n  return 0;\n}`,
    },
  ],

  cpp: [
    {
      id: "cpp-l1",
      title: "1. Modern C++ I/O & Fast Sync",
      summary: "Use iostream (cin/cout) and disable stdio sync for competitive coding.",
      points: [
        "Prefer '\\n' over endl to avoid unnecessary buffer flushes.",
      ],
      snippet: `#include <iostream>\nusing namespace std;\nint main() {\n  ios::sync_with_stdio(false);\n  cin.tie(nullptr);\n  cout << "Hello Modern C++!\\n";\n  return 0;\n}`,
    },
    {
      id: "cpp-l2",
      title: "2. Classes & Constructors",
      summary: "Encapsulate state and behavior using access specifiers and initializer lists.",
      points: [
        "Initialize members in the constructor initializer list for efficiency.",
      ],
      snippet: `#include <iostream>\n#include <string>\nusing namespace std;\nclass Student {\n  string name;\n  int marks;\npublic:\n  Student(string n, int m) : name(move(n)), marks(m) {}\n  void print() const { cout << name << ": " << marks << "\\n"; }\n};\nint main() { Student s("Ravi", 92); s.print(); }`,
    },
    {
      id: "cpp-l3",
      title: "3. Inheritance & Virtual Functions",
      summary: "Achieve runtime polymorphism using virtual methods and override.",
      points: [
        "Always give base classes with virtual methods a virtual destructor.",
      ],
      snippet: `#include <iostream>\nusing namespace std;\nstruct Shape { virtual double area() const = 0; virtual ~Shape() = default; };\nstruct Square : Shape { double s; explicit Square(double x):s(x){} double area() const override { return s*s; } };\nint main() { Square sq(4); Shape* p = &sq; cout << p->area() << "\\n"; }`,
    },
    {
      id: "cpp-l4",
      title: "4. STL vector & sort",
      summary: "vector provides dynamic arrays with O(1) amortized push_back.",
      points: [
        "Use sort(v.begin(), v.end()) from <algorithm>.",
      ],
      snippet: `#include <algorithm>\n#include <iostream>\n#include <vector>\nusing namespace std;\nint main() {\n  vector<int> v = {40, 10, 30, 20};\n  sort(v.begin(), v.end());\n  for (int x : v) cout << x << " ";\n  cout << "\\n";\n}`,
    },
    {
      id: "cpp-l5",
      title: "5. STL unordered_map & stack",
      summary: "Hash maps and stacks power classic Two Sum and Valid Parentheses problems.",
      points: [
        "unordered_map gives O(1) average lookup.",
      ],
      snippet: `#include <iostream>\n#include <unordered_map>\n#include <vector>\nusing namespace std;\nint main() {\n  unordered_map<string, int> freq;\n  for (auto& w : vector<string>{"os","dbms","os"}) freq[w]++;\n  cout << "os count = " << freq["os"] << "\\n";\n}`,
    },
  ],

  python: [
    {
      id: "py-l1",
      title: "1. Variables, f-Strings & Input",
      summary: "Python uses dynamic typing, clean indentation, and readable f-strings.",
      points: [
        "input() returns a string—cast with int() or float() for math.",
      ],
      snippet: `name = "Ananya"\nmarks = [88, 92, 95]\nprint(f"{name}'s average = {sum(marks)/len(marks):.2f}")`,
    },
    {
      id: "py-l2",
      title: "2. Lists & Comprehensions",
      summary: "Create filtered/transformed lists in one expressive line.",
      points: [
        "[expr for x in items if cond] replaces verbose loops cleanly.",
      ],
      snippet: `nums = list(range(1, 11))\neven_sq = [x * x for x in nums if x % 2 == 0]\nprint("Even squares:", even_sq)`,
    },
    {
      id: "py-l3",
      title: "3. Dictionaries & Counting",
      summary: "Dictionaries map keys to values in O(1) average time.",
      points: [
        "Use d.get(key, 0) to safely read missing keys.",
      ],
      snippet: `words = "os dbms cn os dbms os".split()\ncounts = {}\nfor w in words:\n    counts[w] = counts.get(w, 0) + 1\nprint(counts)`,
    },
    {
      id: "py-l4",
      title: "4. Functions & Default Args",
      summary: "Define reusable functions with def, type hints, and default values.",
      points: [
        "Return multiple values cleanly as a tuple.",
      ],
      snippet: `def stats(nums: list[int]) -> tuple[int, int, float]:\n    return min(nums), max(nums), sum(nums) / len(nums)\n\nprint(stats([12, 45, 28, 60]))`,
    },
    {
      id: "py-l5",
      title: "5. Classes & OOP",
      summary: "Use __init__ to initialize attributes and __repr__ for readable prints.",
      points: [
        "self refers to the current object instance.",
      ],
      snippet: `class Student:\n    def __init__(self, name: str, gpa: float):\n        self.name = name\n        self.gpa = gpa\n    def __repr__(self) -> str:\n        return f"Student({self.name}, {self.gpa})"\n\nprint(Student("Karthik", 9.0))`,
    },
    {
      id: "py-l6",
      title: "6. Sorting & Key Functions",
      summary: "Use sorted(..., key=lambda ...) for custom object or tuple ordering.",
      points: [
        "Pass reverse=True for descending order.",
      ],
      snippet: `students = [("Asha", 88), ("Ravi", 95), ("Neha", 91)]\nranked = sorted(students, key=lambda x: x[1], reverse=True)\nprint(ranked)`,
    },
  ],

  java: [
    {
      id: "java-l1",
      title: "1. Main Class & Output",
      summary: "Every runnable Java program executes inside public static void main(String[] args).",
      points: [
        "Use class Main when compiling inside single-file sandboxes.",
      ],
      snippet: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Java!");\n    }\n}`,
    },
    {
      id: "java-l2",
      title: "2. Scanner Input & Loops",
      summary: "Read standard input safely with java.util.Scanner.",
      points: [
        "Always check sc.hasNextInt() when input might be optional.",
      ],
      snippet: `import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        int n = 5, sum = 0;\n        for (int i = 1; i <= n; i++) sum += i;\n        System.out.println("Sum = " + sum);\n    }\n}`,
    },
    {
      id: "java-l3",
      title: "3. Classes, Constructors & Encapsulation",
      summary: "Keep fields private and expose behavior through constructors and getters.",
      points: [
        "Use this.field = field inside constructors to resolve shadowing.",
      ],
      snippet: `class Student {\n    private final String name;\n    private final int marks;\n    Student(String name, int marks) { this.name = name; this.marks = marks; }\n    void display() { System.out.println(name + ": " + marks); }\n}\npublic class Main {\n    public static void main(String[] args) { new Student("Asha", 91).display(); }\n}`,
    },
    {
      id: "java-l4",
      title: "4. Interfaces & Inheritance",
      summary: "Interfaces define contracts; subclasses override methods with @Override.",
      points: [
        "Java supports single class inheritance and multiple interface implementation.",
      ],
      snippet: `interface Greetable { String greet(); }\nclass Tutor implements Greetable {\n    @Override public String greet() { return "Welcome to VidyaSetu!"; }\n}\npublic class Main {\n    public static void main(String[] args) { System.out.println(new Tutor().greet()); }\n}`,
    },
    {
      id: "java-l5",
      title: "5. Collections: ArrayList & HashMap",
      summary: "Use ArrayList for dynamic arrays and HashMap for fast key-value maps.",
      points: [
        "Collections require wrapper types (Integer, Double) instead of primitives.",
      ],
      snippet: `import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n        Map<String, Integer> scores = new HashMap<>();\n        scores.put("OS", 89);\n        scores.put("DBMS", 94);\n        System.out.println(scores);\n    }\n}`,
    },
    {
      id: "java-l6",
      title: "6. Exception Handling",
      summary: "Handle runtime errors gracefully using try, catch, and finally.",
      points: [
        "Catch specific exceptions before generic Exception.",
      ],
      snippet: `public class Main {\n    public static void main(String[] args) {\n        try {\n            System.out.println(10 / 0);\n        } catch (ArithmeticException e) {\n            System.out.println("Caught: " + e.getMessage());\n        } finally {\n            System.out.println("Cleanup done.");\n        }\n    }\n}`,
    },
  ],
};
