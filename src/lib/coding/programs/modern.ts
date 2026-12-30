import type { PracticeProgram } from "../types";

export const MODERN_PROGRAMS: PracticeProgram[] = [
  // ================= TYPESCRIPT (6) =================
  {
    id: "ts-typed-funcs",
    language: "typescript",
    title: "Typed Variables & Functions",
    category: "Web & API",
    difficulty: "Easy",
    description: "Annotate function parameters, return types, and defaults.",
    expectedOutput: "Welcome Ananya! Avg: 89.0",
    hint: "Explicit return types catch mismatches at compile time.",
    code: `function formatSummary(name: string, marks: number[]): string {
  const avg = marks.reduce((s, m) => s + m, 0) / marks.length;
  return \`Welcome \${name}! Avg: \${avg.toFixed(1)}\`;
}

console.log(formatSummary("Ananya", [88, 92, 87]));`,
  },
  {
    id: "ts-interface-type",
    language: "typescript",
    title: "interface & type (Student Record)",
    category: "OOP",
    difficulty: "Easy",
    description: "Model structured records with interfaces and literal union types.",
    expectedOutput: "Ananya [CSE] - Pass",
    hint: "Use literal unions like 'CSE' | 'ECE' | 'IT' for branch safety.",
    code: `type Branch = "CSE" | "ECE" | "IT";
interface Student {
  id: number;
  name: string;
  branch: Branch;
  cgpa: number;
}

const s: Student = { id: 101, name: "Ananya", branch: "CSE", cgpa: 9.1 };
console.log(\`\${s.name} [\${s.branch}] - \${s.cgpa >= 6 ? "Pass" : "Review"}\`);`,
  },
  {
    id: "ts-generics-array",
    language: "typescript",
    title: "Array filter/map with Generics",
    category: "Placement Prep",
    difficulty: "Medium",
    description: "Write a reusable generic helper preserving item types.",
    expectedOutput: "[92, 88]",
    hint: "Generic <T> allows the same function to work on numbers, strings, or objects.",
    code: `function filterAndMap<T, R>(
  items: T[],
  pred: (item: T) => boolean,
  mapper: (item: T) => R
): R[] {
  return items.filter(pred).map(mapper);
}

const marks = [
  { name: "Asha", score: 92 },
  { name: "Ravi", score: 45 },
  { name: "Neha", score: 88 },
];
console.log(JSON.stringify(filterAndMap(marks, (m) => m.score >= 80, (m) => m.score)));`,
  },
  {
    id: "ts-union-guards",
    language: "typescript",
    title: "Union Types & Type Guards",
    category: "Web & API",
    difficulty: "Medium",
    description: "Narrow string | number inputs safely using typeof.",
    expectedOutput: "ID-101\nID-202",
    hint: "TypeScript narrows union types automatically inside typeof checks.",
    code: `function normalizeId(id: string | number): string {
  if (typeof id === "number") return \`ID-\${id}\`;
  return id.toUpperCase();
}

console.log(normalizeId(101));
console.log(normalizeId("id-202"));`,
  },
  {
    id: "ts-todo-helper",
    language: "typescript",
    title: "Simple Todo State Helper",
    category: "Web & API",
    difficulty: "Easy",
    description: "Immutable state updates typical in React/Next.js apps.",
    expectedOutput: "Completed: 1/2",
    hint: "Return a new array with .map() instead of mutating in place.",
    code: `interface Todo { id: number; title: string; done: boolean; }

const toggle = (list: Todo[], id: number): Todo[] =>
  list.map((t) => (t.id === id ? { ...t, done: !t.done } : t));

let todos: Todo[] = [
  { id: 1, title: "Revise OS", done: false },
  { id: 2, title: "Practice SQL", done: false },
];
todos = toggle(todos, 1);
console.log(\`Completed: \${todos.filter((t) => t.done).length}/\${todos.length}\`);`,
  },
  {
    id: "ts-async-promise",
    language: "typescript",
    title: "Async / Promise Example",
    category: "Web & API",
    difficulty: "Medium",
    description: "Await a typed Promise cleanly inside an async function.",
    expectedOutput: "Loaded: Operating Systems",
    hint: "Annotate Promise<T> return type so callers get autocomplete.",
    code: `async function fetchSubject(code: string): Promise<string> {
  return Promise.resolve(code === "CS402PC" ? "Operating Systems" : "Unknown");
}

async function main() {
  const title = await fetchSubject("CS402PC");
  console.log("Loaded:", title);
}
main();`,
  },

  // ================= PHP (7) =================
  {
    id: "php-echo-vars",
    language: "php",
    title: "Echo & Variables",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Basic PHP variables, string interpolation, and echo.",
    expectedOutput: "Welcome Ananya (CSE - Year 2)",
    hint: "Double-quoted strings interpolate $variables directly in PHP.",
    code: `<?php
$name = "Ananya";
$branch = "CSE";
$year = 2;
echo "Welcome $name ($branch - Year $year)\\n";`,
  },
  {
    id: "php-grading",
    language: "php",
    title: "Conditional Grading",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Compute grade using if / elseif / else.",
    sampleStdin: "84",
    expectedOutput: "Marks: 84 | Grade: A",
    hint: "Read stdin using trim(fgets(STDIN)).",
    code: `<?php
$marks = (int)trim(fgets(STDIN));
if ($marks >= 90) $grade = "A+";
elseif ($marks >= 80) $grade = "A";
elseif ($marks >= 60) $grade = "B";
else $grade = "C";
echo "Marks: $marks | Grade: $grade\\n";`,
  },
  {
    id: "php-loops-fact-fib",
    language: "php",
    title: "Loops (Factorial & Fibonacci)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Generate factorial and Fibonacci terms with for loops.",
    expectedOutput: "5! = 120\nFib: 0 1 1 2 3 5",
    hint: "Use implode(' ', $arr) to print array elements cleanly.",
    code: `<?php
$n = 5;
$fact = 1;
for ($i = 2; $i <= $n; $i++) $fact *= $i;
echo "$n! = $fact\\n";

$fib = [0, 1];
for ($i = 2; $i < 6; $i++) $fib[] = $fib[$i - 1] + $fib[$i - 2];
echo "Fib: " . implode(" ", $fib) . "\\n";`,
  },
  {
    id: "php-arrays",
    language: "php",
    title: "Indexed & Associative Arrays",
    category: "Web & API",
    difficulty: "Easy",
    description: "Iterate key-value student marks using foreach.",
    expectedOutput: "OS: 92\nCN: 88\nAverage: 90",
    hint: "array_sum($marks) / count($marks) computes the mean.",
    code: `<?php
$marks = ["OS" => 92, "CN" => 88];
foreach ($marks as $sub => $score) {
    echo "$sub: $score\\n";
}
echo "Average: " . (array_sum($marks) / count($marks)) . "\\n";`,
  },
  {
    id: "php-string-pal",
    language: "php",
    title: "String Functions & Palindrome",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Use strlen(), strtolower(), and strrev().",
    expectedOutput: "Length: 5 | Palindrome: Yes",
    hint: "strrev() is built right into PHP.",
    code: `<?php
$word = "Madam";
$lower = strtolower($word);
$isPal = ($lower === strrev($lower)) ? "Yes" : "No";
echo "Length: " . strlen($word) . " | Palindrome: $isPal\\n";`,
  },
  {
    id: "php-calculator",
    language: "php",
    title: "Simple Calculator Function",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Encapsulate arithmetic logic inside a PHP function using match.",
    expectedOutput: "12 * 4 = 48",
    hint: "PHP 8 match expressions return values directly.",
    code: `<?php
function calc($a, $op, $b) {
    return match ($op) {
        '+' => $a + $b,
        '-' => $a - $b,
        '*' => $a * $b,
        '/' => $b != 0 ? $a / $b : "Err",
        default => "Invalid",
    };
}
echo "12 * 4 = " . calc(12, '*', 4) . "\\n";`,
  },
  {
    id: "php-oop",
    language: "php",
    title: "Basic OOP Class",
    category: "OOP",
    difficulty: "Easy",
    description: "Define a Student class with constructor property promotion.",
    expectedOutput: "Karthik - CSE (9.0)",
    hint: "Use $this->property inside PHP class methods.",
    code: `<?php
class Student {
    public function __construct(
        public string $name,
        public string $branch,
        public float $cgpa
    ) {}
    public function summary(): string {
        return "{$this->name} - {$this->branch} ({$this->cgpa})";
    }
}
$s = new Student("Karthik", "CSE", 9.0);
echo $s->summary() . "\\n";`,
  },

  // ================= C# (6) =================
  {
    id: "cs-hello",
    language: "csharp",
    title: "Hello World & Console I/O",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Read a name from Console.ReadLine() and print greeting.",
    sampleStdin: "Ananya",
    expectedOutput: "Hello, Ananya! Welcome to C# Lab.",
    hint: "Use ?? \"Student\" to handle null from ReadLine().",
    code: `using System;

class Program {
    static void Main() {
        string name = Console.ReadLine() ?? "Student";
        Console.WriteLine($"Hello, {name}! Welcome to C# Lab.");
    }
}`,
  },
  {
    id: "cs-loops-cond",
    language: "csharp",
    title: "Loops & Conditions (Even Sum)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Sum all even integers from 1 to n.",
    sampleStdin: "10",
    expectedOutput: "Even Sum = 30",
    hint: "Step i by 2 starting at 2 for cleaner efficiency.",
    code: `using System;

class Program {
    static void Main() {
        int n = int.Parse(Console.ReadLine() ?? "10");
        int sum = 0;
        for (int i = 2; i <= n; i += 2) sum += i;
        Console.WriteLine($"Even Sum = {sum}");
    }
}`,
  },
  {
    id: "cs-oop-props",
    language: "csharp",
    title: "OOP Class & Properties",
    category: "OOP",
    difficulty: "Easy",
    description: "Use C# auto-properties to model a Student record.",
    expectedOutput: "Neha (ECE) - 8.9",
    hint: "Auto-properties use { get; set; } syntax.",
    code: `using System;

class Student {
    public string Name { get; set; } = "";
    public string Branch { get; set; } = "";
    public double Cgpa { get; set; }
    public void Show() => Console.WriteLine($"{Name} ({Branch}) - {Cgpa}");
}

class Program {
    static void Main() {
        var s = new Student { Name = "Neha", Branch = "ECE", Cgpa = 8.9 };
        s.Show();
    }
}`,
  },
  {
    id: "cs-list-dict",
    language: "csharp",
    title: "List & Dictionary Basics",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Store marks in Dictionary<string, int> and compute average.",
    expectedOutput: "OS: 91\nCN: 85\nAvg: 88",
    hint: "Include System.Collections.Generic and System.Linq.",
    code: `using System;
using System.Collections.Generic;
using System.Linq;

class Program {
    static void Main() {
        var marks = new Dictionary<string, int> { ["OS"] = 91, ["CN"] = 85 };
        foreach (var kv in marks) Console.WriteLine($"{kv.Key}: {kv.Value}");
        Console.WriteLine($"Avg: {marks.Values.Average()}");
    }
}`,
  },
  {
    id: "cs-pal-sort",
    language: "csharp",
    title: "Palindrome & Sorting",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Reverse string via char array and sort integers.",
    expectedOutput: "level Palindrome: True\n1, 3, 5, 8",
    hint: "Array.Reverse and Array.Sort mutate arrays in place.",
    code: `using System;

class Program {
    static void Main() {
        string s = "level";
        char[] chars = s.ToCharArray();
        Array.Reverse(chars);
        Console.WriteLine($"{s} Palindrome: {s == new string(chars)}");

        int[] nums = { 8, 1, 5, 3 };
        Array.Sort(nums);
        Console.WriteLine(string.Join(", ", nums));
    }
}`,
  },
  {
    id: "cs-calc",
    language: "csharp",
    title: "Simple Calculator",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Modern C# switch expression calculator.",
    expectedOutput: "Result = 20",
    hint: "Switch expressions require a default _ arm.",
    code: `using System;

class Program {
    static void Main() {
        int a = 15, b = 5;
        char op = '+';
        int res = op switch { '+' => a + b, '-' => a - b, '*' => a * b, '/' => a / b, _ => 0 };
        Console.WriteLine($"Result = {res}");
    }
}`,
  },

  // ================= GO (6) =================
  {
    id: "go-hello-scan",
    language: "go",
    title: "Hello World & fmt.Scan",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Read a name with fmt.Scan and greet using fmt.Printf.",
    sampleStdin: "Ananya",
    expectedOutput: "Hello, Ananya! Welcome to Go Lab.",
    hint: "Pass &name pointer to fmt.Scan so Go writes into the variable.",
    code: `package main

import "fmt"

func main() {
    var name string
    fmt.Scan(&name)
    fmt.Printf("Hello, %s! Welcome to Go Lab.\\n", name)
}`,
  },
  {
    id: "go-loops-funcs",
    language: "go",
    title: "Loops & Functions (Factorial)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Go uses only `for` for all loops; compute factorial in a helper.",
    expectedOutput: "5! = 120",
    hint: "Declare parameter and return types after variable names.",
    code: `package main

import "fmt"

func factorial(n int) int {
    res := 1
    for i := 2; i <= n; i++ {
        res *= i
    }
    return res
}

func main() {
    fmt.Printf("5! = %d\\n", factorial(5))
}`,
  },
  {
    id: "go-word-counter",
    language: "go",
    title: "Slices & Maps (Word Counter)",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Count words in a string using strings.Fields and map[string]int.",
    expectedOutput: "go: 2\nis: 1\nfast: 1",
    hint: "In Go, reading a missing key from map[string]int returns 0 safely.",
    code: `package main

import (
    "fmt"
    "strings"
)

func main() {
    text := "go is fast go"
    counts := make(map[string]int)
    for _, w := range strings.Fields(text) {
        counts[w]++
    }
    for _, w := range []string{"go", "is", "fast"} {
        fmt.Printf("%s: %d\\n", w, counts[w])
    }
}`,
  },
  {
    id: "go-structs-methods",
    language: "go",
    title: "Structs & Methods",
    category: "OOP",
    difficulty: "Easy",
    description: "Attach receiver methods to a Go struct.",
    expectedOutput: "Karthik (CSE) CGPA: 9.1",
    hint: "Receiver `(s Student)` binds the method to the Student type.",
    code: `package main

import "fmt"

type Student struct {
    Name, Branch string
    CGPA         float64
}

func (s Student) Summary() string {
    return fmt.Sprintf("%s (%s) CGPA: %.1f", s.Name, s.Branch, s.CGPA)
}

func main() {
    s := Student{Name: "Karthik", Branch: "CSE", CGPA: 9.1}
    fmt.Println(s.Summary())
}`,
  },
  {
    id: "go-goroutine",
    language: "go",
    title: "Goroutine & Channel Concept",
    category: "OS & Shell",
    difficulty: "Medium",
    description: "Send a computed result concurrently through a Go channel.",
    expectedOutput: "Sum from goroutine: 15",
    hint: "Channels synchronize goroutines cleanly without manual mutexes.",
    code: `package main

import "fmt"

func main() {
    ch := make(chan int)
    go func() {
        sum := 0
        for i := 1; i <= 5; i++ {
            sum += i
        }
        ch <- sum
    }()
    fmt.Println("Sum from goroutine:", <-ch)
}`,
  },
  {
    id: "go-binary-search",
    language: "go",
    title: "Binary Search",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Iterative binary search over a sorted Go slice.",
    expectedOutput: "Found at index 3",
    hint: "Use lo + (hi - lo) / 2 to compute midpoint safely.",
    code: `package main

import "fmt"

func binarySearch(a []int, target int) int {
    lo, hi := 0, len(a)-1
    for lo <= hi {
        mid := lo + (hi-lo)/2
        if a[mid] == target {
            return mid
        } else if a[mid] < target {
            lo = mid + 1
        } else {
            hi = mid - 1
        }
    }
    return -1
}

func main() {
    nums := []int{5, 11, 18, 25, 39}
    fmt.Printf("Found at index %d\\n", binarySearch(nums, 25))
}`,
  },

  // ================= KOTLIN (6) =================
  {
    id: "kt-hello-readln",
    language: "kotlin",
    title: "Hello World & readln()",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Read user input safely using Kotlin readlnOrNull().",
    sampleStdin: "Ananya",
    expectedOutput: "Hello, Ananya! Welcome to Kotlin.",
    hint: "Use Elvis operator ?: for a safe fallback when input is empty.",
    code: `fun main() {
    val name = readlnOrNull() ?: "Student"
    println("Hello, $name! Welcome to Kotlin.")
}`,
  },
  {
    id: "kt-when-calc",
    language: "kotlin",
    title: "when Expression Calculator",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Concise arithmetic calculator using Kotlin when expression.",
    expectedOutput: "Result = 48",
    hint: "when returns a value directly just like an expression.",
    code: `fun main() {
    val a = 12
    val b = 4
    val op = '*'
    val result = when (op) {
        '+' -> a + b
        '-' -> a - b
        '*' -> a * b
        '/' -> a / b
        else -> 0
    }
    println("Result = $result")
}`,
  },
  {
    id: "kt-data-class",
    language: "kotlin",
    title: "Data Class (Student)",
    category: "OOP",
    difficulty: "Easy",
    description: "Automatic equals, hashCode, copy, and toString with data class.",
    expectedOutput: "Student(name=Ananya, branch=CSE, cgpa=9.2)",
    hint: "Use .copy(cgpa = 9.4) for immutable updates.",
    code: `data class Student(val name: String, val branch: String, val cgpa: Double)

fun main() {
    val s = Student("Ananya", "CSE", 9.2)
    println(s)
}`,
  },
  {
    id: "kt-list-lambdas",
    language: "kotlin",
    title: "List Filter / Map Lambdas",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Chain functional collection lambdas cleanly with `it`.",
    expectedOutput: "[92, 88]",
    hint: "Single-parameter lambdas can refer to the element as `it`.",
    code: `fun main() {
    val marks = listOf(92, 45, 88, 63)
    val distinction = marks.filter { it >= 80 }.map { it }
    println(distinction)
}`,
  },
  {
    id: "kt-null-safety",
    language: "kotlin",
    title: "Null Safety (?. / ?:)",
    category: "OOP",
    difficulty: "Easy",
    description: "Avoid NullPointerExceptions using safe calls and Elvis operator.",
    expectedOutput: "Length: 0\nLength: 9",
    hint: "name?.length ?: 0 returns 0 whenever name is null.",
    code: `fun printLen(name: String?) {
    println("Length: \${name?.length ?: 0}")
}

fun main() {
    printLen(null)
    printLen("VidyaSetu")
}`,
  },
  {
    id: "kt-fact-pal",
    language: "kotlin",
    title: "Factorial & Palindrome",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Compute factorial and check palindrome using Kotlin stdlib.",
    expectedOutput: "5! = 120\nradar Palindrome: true",
    hint: "Use fold or a simple range loop for factorial.",
    code: `fun factorial(n: Int): Long = (1..n).fold(1L) { acc, i -> acc * i }

fun main() {
    val word = "radar"
    println("5! = \${factorial(5)}")
    println("$word Palindrome: \${word == word.reversed()}")
}`,
  },

  // ================= R (6 Stats / ML Lab Programs) =================
  {
    id: "r-vectors-stats",
    language: "r",
    title: "Vectors & Basic Stats",
    category: "Stats / ML",
    difficulty: "Easy",
    description: "Compute mean, median, standard deviation, and summary.",
    hint: "Use c(...) to create numeric vectors in R.",
    code: `marks <- c(78, 85, 92, 88, 74, 95)
cat("Mean:", mean(marks), "\\n")
cat("Median:", median(marks), "\\n")
cat("SD:", round(sd(marks), 2), "\\n")
print(summary(marks))`,
  },
  {
    id: "r-dataframe-filter",
    language: "r",
    title: "Data Frame Creation & Filtering",
    category: "Stats / ML",
    difficulty: "Easy",
    description: "Create a student data.frame and filter high scorers.",
    hint: "Use subset(df, condition) for readable filtering.",
    code: `df <- data.frame(
  name = c("Ananya", "Ravi", "Neha", "Karthik"),
  branch = c("CSE", "ECE", "CSE", "CSE"),
  marks = c(92, 74, 88, 81)
)
print(subset(df, branch == "CSE" & marks >= 85))`,
  },
  {
    id: "r-loops-funcs",
    language: "r",
    title: "Loops & Functions (Factorial/Fibonacci)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Define custom functions in R with loops.",
    expectedOutput: "5! = 120\nFib: 0 1 1 2 3 5",
    hint: "R uses 1-based indexing for all vectors.",
    code: `fact <- function(n) {
  res <- 1
  for (i in 2:n) res <- res * i
  res
}
fib <- numeric(6)
fib[1] <- 0; fib[2] <- 1
for (i in 3:6) fib[i] <- fib[i - 1] + fib[i - 2]

cat("5! =", fact(5), "\\n")
cat("Fib:", fib, "\\n")`,
  },
  {
    id: "r-matrix-ops",
    language: "r",
    title: "Matrix Operations",
    category: "Stats / ML",
    difficulty: "Easy",
    description: "Create matrices, transpose with t(), and multiply with %*%.",
    hint: "Use %*% for matrix multiplication (* is element-wise).",
    code: `A <- matrix(c(1, 2, 3, 4), nrow = 2, byrow = TRUE)
B <- matrix(c(5, 6, 7, 8), nrow = 2, byrow = TRUE)
cat("Transpose of A:\\n"); print(t(A))
cat("A %*% B:\\n"); print(A %*% B)`,
  },
  {
    id: "r-freq-table",
    language: "r",
    title: "Frequency Table (table())",
    category: "Stats / ML",
    difficulty: "Easy",
    description: "Count categorical grades using R's built-in table().",
    hint: "table() handles factor and character vectors seamlessly.",
    code: `grades <- c("A", "B", "A", "A+", "B", "A", "C", "A+")
print(table(grades))`,
  },
  {
    id: "r-linear-regression",
    language: "r",
    title: "Simple Linear Regression (lm())",
    category: "Stats / ML",
    difficulty: "Medium",
    description: "Fit an OLS regression model predicting marks from study hours.",
    hint: "Use lm(y ~ x) and coef(model) to inspect intercept and slope.",
    code: `hours <- c(1, 2, 3, 4, 5)
marks <- c(45, 55, 65, 76, 84)
model <- lm(marks ~ hours)
print(coef(model))
pred <- predict(model, data.frame(hours = c(6)))
cat("Predicted marks for 6 hrs:", round(pred, 2), "\\n")`,
  },
];
