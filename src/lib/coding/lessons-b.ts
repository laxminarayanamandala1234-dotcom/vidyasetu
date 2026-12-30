import type { CodingLanguageId, CodingLesson } from "./types";

export const LESSONS_B: Partial<Record<CodingLanguageId, CodingLesson[]>> = {
  sql: [
    {
      id: "sql-l1",
      title: "1. CREATE TABLE & INSERT",
      summary: "Define table schemas with primary keys and insert sample rows.",
      points: [
        "Choose appropriate types: INT, VARCHAR, DECIMAL, DATE.",
        "End every SQL statement with a semicolon (;).",
      ],
      snippet: `CREATE TABLE students (id INT PRIMARY KEY, name VARCHAR(50), marks INT);\nINSERT INTO students VALUES (1, 'Asha', 90), (2, 'Ravi', 76);\nSELECT * FROM students;`,
    },
    {
      id: "sql-l2",
      title: "2. WHERE, ORDER BY & LIMIT",
      summary: "Filter rows with predicates and sort results cleanly.",
      points: [
        "Use ORDER BY col DESC for highest-first rankings.",
      ],
      snippet: `CREATE TABLE scores (name VARCHAR(30), marks INT);\nINSERT INTO scores VALUES ('Asha', 92), ('Ravi', 68), ('Neha', 84);\nSELECT name, marks FROM scores WHERE marks >= 75 ORDER BY marks DESC;`,
    },
    {
      id: "sql-l3",
      title: "3. Aggregates, GROUP BY & HAVING",
      summary: "Summarize grouped rows using COUNT, SUM, AVG, MIN, and MAX.",
      points: [
        "WHERE filters rows before grouping; HAVING filters groups after aggregation.",
      ],
      snippet: `CREATE TABLE marks (branch VARCHAR(10), score INT);\nINSERT INTO marks VALUES ('CSE', 90), ('CSE', 80), ('ECE', 70);\nSELECT branch, AVG(score) AS avg_score FROM marks GROUP BY branch HAVING AVG(score) >= 75;`,
    },
    {
      id: "sql-l4",
      title: "4. INNER JOIN & LEFT JOIN",
      summary: "Combine normalized tables via foreign keys.",
      points: [
        "INNER JOIN returns matching rows only; LEFT JOIN preserves all left-table rows.",
      ],
      snippet: `CREATE TABLE s (id INT, name VARCHAR(20));\nCREATE TABLE m (sid INT, subject VARCHAR(20), score INT);\nINSERT INTO s VALUES (1, 'Asha'), (2, 'Ravi');\nINSERT INTO m VALUES (1, 'OS', 91);\nSELECT s.name, m.subject, m.score FROM s LEFT JOIN m ON s.id = m.sid;`,
    },
    {
      id: "sql-l5",
      title: "5. Subqueries & CASE WHEN",
      summary: "Find 2nd highest scores and compute grade buckets inside SELECT.",
      points: [
        "Subqueries inside WHERE compare against derived aggregates.",
      ],
      snippet: `CREATE TABLE t (name VARCHAR(20), score INT);\nINSERT INTO t VALUES ('Asha', 92), ('Ravi', 74), ('Neha', 55);\nSELECT name, CASE WHEN score >= 85 THEN 'A' WHEN score >= 65 THEN 'B' ELSE 'C' END AS grade FROM t;`,
    },
  ],

  typescript: [
    {
      id: "ts-l1",
      title: "1. Type Annotations & Inference",
      summary: "TypeScript catches type mismatches at compile time before code runs.",
      points: [
        "Explicitly type function parameters and return values.",
      ],
      snippet: `function add(a: number, b: number): number {\n  return a + b;\n}\nconsole.log("Sum:", add(12, 30));`,
    },
    {
      id: "ts-l2",
      title: "2. Interfaces & Type Aliases",
      summary: "Model object contracts with optional and readonly properties.",
      points: [
        "Use ? for optional fields and readonly for immutable identifiers.",
      ],
      snippet: `interface Student {\n  readonly id: number;\n  name: string;\n  gpa?: number;\n}\nconst s: Student = { id: 1, name: "Ananya", gpa: 9.2 };\nconsole.log(s.name, s.gpa);`,
    },
    {
      id: "ts-l3",
      title: "3. Unions & Type Narrowing",
      summary: "Safely handle values that may be one of several types.",
      points: [
        "Check typeof or discriminant fields before accessing type-specific properties.",
      ],
      snippet: `function formatId(id: string | number): string {\n  return typeof id === "string" ? id.toUpperCase() : \`#\${id}\`;\n}\nconsole.log(formatId("cs402"), formatId(101));`,
    },
    {
      id: "ts-l4",
      title: "4. Generics",
      summary: "Write reusable functions that preserve caller type information.",
      points: [
        "<T> acts as a placeholder type resolved at the call site.",
      ],
      snippet: `function first<T>(items: T[]): T | undefined {\n  return items[0];\n}\nconsole.log(first([10, 20, 30]), first(["OS", "DBMS"]));`,
    },
    {
      id: "ts-l5",
      title: "5. Async/Await & Promises",
      summary: "Type asynchronous results cleanly with Promise<T>.",
      points: [
        "Handle errors around await with try/catch.",
      ],
      snippet: `async function fetchMarks(): Promise<number> {\n  return 94;\n}\nfetchMarks().then((m) => console.log("Marks:", m));`,
    },
  ],

  php: [
    {
      id: "php-l1",
      title: "1. Variables, Echo & Concatenation",
      summary: "PHP variables start with $ and strings join with dot (.).",
      points: [
        "Double-quoted strings interpolate variables directly.",
      ],
      snippet: `<?php\n$name = "Ravi";\n$marks = 88;\necho "$name scored $marks/100\\n";`,
    },
    {
      id: "php-l2",
      title: "2. Conditions & Loops",
      summary: "Control logic using if/elseif/else, for, and foreach.",
      points: [
        "Use strict comparison (===) to avoid loose-type surprises.",
      ],
      snippet: `<?php\n$sum = 0;\nfor ($i = 1; $i <= 5; $i++) $sum += $i;\necho "Sum = $sum\\n";`,
    },
    {
      id: "php-l3",
      title: "3. Indexed & Associative Arrays",
      summary: "PHP arrays double as both lists and key-value hash maps.",
      points: [
        "Loop key/value pairs using foreach ($arr as $k => $v).",
      ],
      snippet: `<?php\n$scores = ["OS" => 90, "DBMS" => 85];\nforeach ($scores as $sub => $val) {\n  echo "$sub: $val\\n";\n}`,
    },
    {
      id: "php-l4",
      title: "4. Functions & Strings",
      summary: "Built-in string helpers simplify form and web text processing.",
      points: [
        "Common helpers: strlen, strrev, strtolower, trim.",
      ],
      snippet: `<?php\nfunction isPal($s) {\n  $c = strtolower(trim($s));\n  return $c === strrev($c);\n}\necho isPal("Madam") ? "Palindrome\\n" : "No\\n";`,
    },
    {
      id: "php-l5",
      title: "5. Basic OOP Classes",
      summary: "Use __construct and $this-> to build clean object models.",
      points: [
        "Always mark properties private/public explicitly.",
      ],
      snippet: `<?php\nclass Student {\n  public function __construct(public string $name, public int $gpa) {}\n  public function info(): string { return "{$this->name}: {$this->gpa}"; }\n}\n$s = new Student("Asha", 9);\necho $s->info() . "\\n";`,
    },
  ],

  bash: [
    {
      id: "sh-l1",
      title: "1. Shebang, Echo & Variables",
      summary: "Start scripts with #!/usr/bin/env bash and assign variables without spaces around =.",
      points: [
        "Always double-quote variable expansions: \"$var\".",
      ],
      snippet: `#!/usr/bin/env bash\nname="VidyaSetu"\necho "Welcome to $name Linux Lab!"`,
    },
    {
      id: "sh-l2",
      title: "2. Arithmetic & Conditions",
      summary: "Use (( ... )) for integer math and [[ ... ]] for safe tests.",
      points: [
        "Numeric tests inside [ ]: -eq, -ne, -gt, -lt, -ge, -le.",
      ],
      snippet: `#!/usr/bin/env bash\nn=14\nif (( n % 2 == 0 )); then\n  echo "$n is Even"\nelse\n  echo "$n is Odd"\nfi`,
    },
    {
      id: "sh-l3",
      title: "3. Loops & Ranges",
      summary: "Repeat commands cleanly with C-style for loops or brace ranges.",
      points: [
        "seq 1 n works when n is a variable.",
      ],
      snippet: `#!/usr/bin/env bash\nsum=0\nfor ((i=1; i<=5; i++)); do\n  sum=$((sum + i))\ndone\necho "Sum = $sum"`,
    },
    {
      id: "sh-l4",
      title: "4. Case Statements & Menus",
      summary: "Build menu-driven shell scripts cleanly with case ... esac.",
      points: [
        "End every branch with ;; and use *) for default.",
      ],
      snippet: `#!/usr/bin/env bash\nop="+"\na=10; b=5\ncase "$op" in\n  +) echo $((a + b)) ;;\n  -) echo $((a - b)) ;;\n  *) echo "Unknown" ;;\nesac`,
    },
    {
      id: "sh-l5",
      title: "5. Functions & Strings",
      summary: "Use ${#str} for string length and local variables inside functions.",
      points: [
        "Pass arguments as $1, $2 inside shell functions.",
      ],
      snippet: `#!/usr/bin/env bash\ngreet() {\n  local user="$1"\n  echo "Hi $user (len=\${#user})"\n}\ngreet "Ananya"`,
    },
  ],

  csharp: [
    {
      id: "cs-l1",
      title: "1. Console I/O & Interpolation",
      summary: "Use Console.WriteLine and $\"...\" interpolated strings.",
      points: [
        "Program.Main serves as the classic entry point.",
      ],
      snippet: `using System;\nclass Program {\n  static void Main() {\n    string name = "Asha";\n    Console.WriteLine($"Hello, {name}!");\n  }\n}`,
    },
    {
      id: "cs-l2",
      title: "2. Conditions & Loops",
      summary: "Standard C-style control flow with strongly typed locals or var.",
      points: [
        "Prefer int.TryParse when validating user input.",
      ],
      snippet: `using System;\nclass Program {\n  static void Main() {\n    for (int i = 1; i <= 5; i++) Console.Write($"{i * i} ");\n    Console.WriteLine();\n  }\n}`,
    },
    {
      id: "cs-l3",
      title: "3. Classes & Auto-Properties",
      summary: "Use { get; set; } auto-properties for clean encapsulation.",
      points: [
        "Override ToString() for readable debug output.",
      ],
      snippet: `using System;\nclass Student {\n  public string Name { get; set; } = "";\n  public int Marks { get; set; }\n  public override string ToString() => $"{Name}: {Marks}";\n}\nclass Program {\n  static void Main() => Console.WriteLine(new Student { Name = "Ravi", Marks = 88 });\n}`,
    },
    {
      id: "cs-l4",
      title: "4. List<T> & Dictionary<K,V>",
      summary: "Strongly typed generic collections in System.Collections.Generic.",
      points: [
        "Use ContainsKey or TryGetValue before indexing dictionaries.",
      ],
      snippet: `using System;\nusing System.Collections.Generic;\nclass Program {\n  static void Main() {\n    var list = new List<int> { 10, 20, 30 };\n    list.Add(40);\n    Console.WriteLine(string.Join(", ", list));\n  }\n}`,
    },
    {
      id: "cs-l5",
      title: "5. LINQ Basics",
      summary: "Filter and transform sequences declaratively with Where and Select.",
      points: [
        "Import System.Linq to enable query extensions.",
      ],
      snippet: `using System;\nusing System.Linq;\nclass Program {\n  static void Main() {\n    int[] nums = { 1, 2, 3, 4, 5, 6 };\n    var evens = nums.Where(n => n % 2 == 0).Select(n => n * n);\n    Console.WriteLine(string.Join(", ", evens));\n  }\n}`,
    },
  ],

  go: [
    {
      id: "go-l1",
      title: "1. Package Main & fmt",
      summary: "Every executable Go program starts with package main and func main().",
      points: [
        "Unused variables and unused imports are compile errors in Go.",
      ],
      snippet: `package main\nimport "fmt"\nfunc main() {\n\tname := "VidyaSetu"\n\tfmt.Printf("Hello %s from Go!\\n", name)\n}`,
    },
    {
      id: "go-l2",
      title: "2. Loops & Multiple Returns",
      summary: "Go has only the for loop and supports returning multiple values natively.",
      points: [
        "Conventionally return (value, error) from fallible functions.",
      ],
      snippet: `package main\nimport "fmt"\nfunc div(a, b int) (int, bool) {\n\tif b == 0 { return 0, false }\n\treturn a / b, true\n}\nfunc main() {\n\tif q, ok := div(10, 2); ok { fmt.Println("Quotient:", q) }\n}`,
    },
    {
      id: "go-l3",
      title: "3. Slices & Maps",
      summary: "Slices are dynamic views over arrays; maps hold key-value data.",
      points: [
        "Initialize maps with make(map[string]int) or literal syntax.",
      ],
      snippet: `package main\nimport "fmt"\nfunc main() {\n\tscores := map[string]int{"OS": 90, "CN": 85}\n\tfor k, v := range scores { fmt.Println(k, v) }\n}`,
    },
    {
      id: "go-l4",
      title: "4. Structs & Methods",
      summary: "Attach receiver methods to structs instead of class hierarchies.",
      points: [
        "Use pointer receivers (*T) when mutating struct fields.",
      ],
      snippet: `package main\nimport "fmt"\ntype Rect struct { W, H int }\nfunc (r Rect) Area() int { return r.W * r.H }\nfunc main() { fmt.Println(Rect{W: 4, H: 6}.Area()) }`,
    },
    {
      id: "go-l5",
      title: "5. Goroutines & Channels",
      summary: "Spawn lightweight concurrent work with go and synchronize with channels.",
      points: [
        "Always wait on a channel or WaitGroup before main() exits.",
      ],
      snippet: `package main\nimport "fmt"\nfunc main() {\n\tch := make(chan string, 1)\n\tgo func() { ch <- "Done from goroutine!" }()\n\tfmt.Println(<-ch)\n}`,
    },
  ],

  kotlin: [
    {
      id: "kt-l1",
      title: "1. val, var & String Templates",
      summary: "Prefer immutable val over mutable var and interpolate with $name or ${expr}.",
      points: [
        "Semicolons are optional in Kotlin.",
      ],
      snippet: `fun main() {\n    val name = "Ananya"\n    var xp = 100\n    xp += 50\n    println("$name has $xp XP")\n}`,
    },
    {
      id: "kt-l2",
      title: "2. when Expressions",
      summary: "Kotlin's when replaces switch and can return a value directly.",
      points: [
        "Include an else branch when using when as an expression.",
      ],
      snippet: `fun main() {\n    val marks = 86\n    val grade = when {\n        marks >= 90 -> "A+"\n        marks >= 80 -> "A"\n        else -> "B"\n    }\n    println("Grade: $grade")\n}`,
    },
    {
      id: "kt-l3",
      title: "3. Data Classes",
      summary: "data class automatically generates equals, hashCode, toString, and copy.",
      points: [
        "Great for Android UI state and API models.",
      ],
      snippet: `data class Student(val name: String, val gpa: Double)\nfun main() {\n    val s = Student("Karthik", 9.1)\n    println(s.copy(gpa = 9.3))\n}`,
    },
    {
      id: "kt-l4",
      title: "4. Null Safety (?., ?:)",
      summary: "Distinguish nullable types (String?) from non-null types at compile time.",
      points: [
        "Use ?: (Elvis operator) to provide safe fallback values.",
      ],
      snippet: `fun main() {\n    val nickname: String? = null\n    println(nickname?.uppercase() ?: "Guest Student")\n}`,
    },
    {
      id: "kt-l5",
      title: "5. Collection Lambdas",
      summary: "Use filter, map, and sortedBy with the implicit it parameter.",
      points: [
        "Chains stay concise and immutable by default.",
      ],
      snippet: `fun main() {\n    val nums = listOf(1, 2, 3, 4, 5, 6)\n    println(nums.filter { it % 2 == 0 }.map { it * it })\n}`,
    },
  ],

  r: [
    {
      id: "r-l1",
      title: "1. Vectors & Assignment",
      summary: "Combine elements with c() and assign using <- in idiomatic R.",
      points: [
        "Vector indexing in R starts at 1, not 0.",
      ],
      snippet: `x <- c(10, 20, 30, 40, 50)\ncat("Length:", length(x), "First:", x[1], "\\n")`,
    },
    {
      id: "r-l2",
      title: "2. Descriptive Statistics",
      summary: "Compute mean, median, variance, standard deviation, and summary in one call.",
      points: [
        "Pass na.rm = TRUE if vectors contain missing values (NA).",
      ],
      snippet: `marks <- c(78, 85, 92, 69, 88, 95)\nprint(summary(marks))\ncat("SD:", round(sd(marks), 2), "\\n")`,
    },
    {
      id: "r-l3",
      title: "3. Data Frames & Filtering",
      summary: "Store tabular datasets using data.frame() and subset rows logically.",
      points: [
        "df[condition, ] selects all columns for matching rows.",
      ],
      snippet: `df <- data.frame(name = c("Asha", "Ravi", "Neha"), marks = c(92, 68, 85))\nprint(df[df$marks >= 80, ])`,
    },
    {
      id: "r-l4",
      title: "4. Functions & Loops",
      summary: "Wrap reusable calculations in function(...) blocks.",
      points: [
        "The last evaluated expression is returned automatically.",
      ],
      snippet: `fact <- function(n) {\n  if (n <= 1) return(1)\n  return(n * fact(n - 1))\n}\ncat("5! =", fact(5), "\\n")`,
    },
    {
      id: "r-l5",
      title: "5. Simple Linear Regression",
      summary: "Fit statistical models concisely using lm(y ~ x).",
      points: [
        "Inspect coefficients and R-squared with coef() and summary().",
      ],
      snippet: `hours <- c(1, 2, 3, 4, 5)\nscore <- c(52, 61, 69, 78, 86)\nmodel <- lm(score ~ hours)\nprint(round(coef(model), 2))`,
    },
  ],
};
