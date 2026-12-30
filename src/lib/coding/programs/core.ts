import type { PracticeProgram } from "../types";

export const CORE_PROGRAMS: PracticeProgram[] = [
  // ================= PYTHON (11) =================
  {
    id: "py-calculator",
    language: "python",
    title: "Calculator",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Read two numbers and an operator from stdin and compute the result.",
    sampleStdin: "18 * 5",
    expectedOutput: "Result = 90.0",
    hint: "Split stdin line on spaces: a, op, b = input().split().",
    code: `a, op, b = input().split()
a, b = float(a), float(b)

if op == "+":
    print("Result =", a + b)
elif op == "-":
    print("Result =", a - b)
elif op == "*":
    print("Result =", a * b)
elif op == "/":
    print("Division by zero" if b == 0 else f"Result = {a / b:.2f}")
else:
    print("Invalid operator")`,
  },
  {
    id: "py-even-odd-grade",
    language: "python",
    title: "Even/Odd & Grade System",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Determine parity and letter grade using Python conditionals.",
    sampleStdin: "84",
    expectedOutput: "84 is Even\nGrade: A",
    hint: "Use chained comparisons or descending if/elif checks.",
    code: `marks = int(input())
print(f"{marks} is {'Even' if marks % 2 == 0 else 'Odd'}")
if marks >= 90:
    grade = "A+"
elif marks >= 80:
    grade = "A"
elif marks >= 70:
    grade = "B"
elif marks >= 50:
    grade = "C"
else:
    grade = "F"
print("Grade:", grade)`,
  },
  {
    id: "py-number-checks",
    language: "python",
    title: "Prime / Factorial / Fibonacci / Armstrong",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Four classic lab number utilities in one clean Python script.",
    sampleStdin: "153",
    expectedOutput: "Prime: False\nArmstrong: True\n5! = 120\nFib(6) = [0, 1, 1, 2, 3, 5]",
    hint: "Use list comprehension [int(d)**len(s) for d in s] for Armstrong numbers.",
    code: `import math

n = int(input())
is_prime = n > 1 and all(n % d != 0 for d in range(2, int(n**0.5) + 1))
digits = str(n)
is_arm = sum(int(d) ** len(digits) for d in digits) == n
fib = [0, 1]
for _ in range(4):
    fib.append(fib[-1] + fib[-2])

print("Prime:", is_prime)
print("Armstrong:", is_arm)
print("5! =", math.factorial(5))
print("Fib(6) =", fib)`,
  },
  {
    id: "py-palindrome-anagram",
    language: "python",
    title: "Palindrome & Anagram",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Check palindrome and anagram using slicing and sorted().",
    sampleStdin: "madam\nlisten silent",
    expectedOutput: "Palindrome: True\nAnagram: True",
    hint: "s[::-1] reverses a string in Python.",
    code: `word = input().strip().lower()
a, b = input().strip().lower().split()
print("Palindrome:", word == word[::-1])
print("Anagram:", sorted(a) == sorted(b))`,
  },
  {
    id: "py-word-freq",
    language: "python",
    title: "Word Frequency Counter (dict)",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Count words in a sentence using collections.Counter.",
    sampleStdin: "python makes coding fun and python is clean",
    hint: "Counter(text.split()) counts frequencies in O(n) time.",
    code: `from collections import Counter

words = input().lower().split()
counts = Counter(words)
for word, freq in counts.items():
    print(f"{word}: {freq}")`,
  },
  {
    id: "py-list-comp",
    language: "python",
    title: "List Comprehensions",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Filter even numbers and compute their squares in one expression.",
    expectedOutput: "Even squares: [4, 16, 36, 64, 100]",
    hint: "Syntax: [expr for x in iterable if condition].",
    code: `nums = list(range(1, 11))
even_squares = [x * x for x in nums if x % 2 == 0]
print("Even squares:", even_squares)`,
  },
  {
    id: "py-sort-binary-search",
    language: "python",
    title: "Quick Sort & Binary Search",
    category: "DSA & Algorithms",
    difficulty: "Medium",
    description: "Recursive Quick Sort followed by O(log n) Binary Search.",
    expectedOutput: "Sorted: [11, 12, 22, 25, 34, 64]\nIndex of 25: 3",
    hint: "Partition around middle pivot to avoid worst case on sorted input.",
    code: `def quick_sort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    mid = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quick_sort(left) + mid + quick_sort(right)

def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target: return mid
        if arr[mid] < target: lo = mid + 1
        else: hi = mid - 1
    return -1

data = quick_sort([64, 34, 25, 12, 22, 11])
print("Sorted:", data)
print("Index of 25:", binary_search(data, 25))`,
  },
  {
    id: "py-oop-student",
    language: "python",
    title: "Basic OOP (class Student)",
    category: "OOP",
    difficulty: "Easy",
    description: "Create a Student class with average calculation method.",
    expectedOutput: "Asha (CSE) - Avg: 89.00",
    hint: "Initialize instance attributes inside __init__(self, ...).",
    code: `class Student:
    def __init__(self, name, branch, marks):
        self.name = name
        self.branch = branch
        self.marks = marks

    def average(self):
        return sum(self.marks) / len(self.marks)

s = Student("Asha", "CSE", [88, 92, 87])
print(f"{s.name} ({s.branch}) - Avg: {s.average():.2f}")`,
  },
  {
    id: "py-cli-quiz",
    language: "python",
    title: "Simple CLI Quiz Loop",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Run a 3-question quiz loop scoring answers against stdin.",
    sampleStdin: "b\na\nc",
    expectedOutput: "Score: 3/3",
    hint: "Store (question, answer) pairs in a list of tuples.",
    code: `quiz = [
    ("BST sorted traversal? (a) Pre (b) In (c) Post", "b"),
    ("HTTP default port? (a) 80 (b) 21 (c) 22", "a"),
    ("Keyword for function in Python? (a) fn (b) func (c) def", "c"),
]
score = 0
for _, ans in quiz:
    if input().strip().lower() == ans:
        score += 1
print(f"Score: {score}/{len(quiz)}")`,
  },
  {
    id: "py-pattern",
    language: "python",
    title: "Pattern Printing (Pyramid)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Print a centered star pyramid using string multiplication.",
    sampleStdin: "4",
    expectedOutput: "   *\n  ***\n *****\n*******",
    hint: "Row i has (n - i) leading spaces and (2 * i - 1) stars.",
    code: `n = int(input())
for i in range(1, n + 1):
    print(" " * (n - i) + "*" * (2 * i - 1))`,
  },
  {
    id: "py-matrix-transpose",
    language: "python",
    title: "Matrix Transpose",
    category: "Stats / ML",
    difficulty: "Easy",
    description: "Transpose a 2D list cleanly using zip(*matrix).",
    expectedOutput: "[[1, 4], [2, 5], [3, 6]]",
    hint: "[list(row) for row in zip(*m)] transposes any rectangular matrix.",
    code: `matrix = [[1, 2, 3], [4, 5, 6]]
transposed = [list(row) for row in zip(*matrix)]
print(transposed)`,
  },

  // ================= JAVA (13) =================
  {
    id: "java-hello",
    language: "java",
    title: "Hello World (class Main)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Standard Java entry point using class Main.",
    expectedOutput: "Hello from VidyaSetu Java Lab!",
    hint: "Online runners expect the public class to be named Main.",
    code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from VidyaSetu Java Lab!");
    }
}`,
  },
  {
    id: "java-scanner",
    language: "java",
    title: "Scanner Input Basics",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Read name and two integers using java.util.Scanner.",
    sampleStdin: "Sai 10 20",
    expectedOutput: "Hi Sai, Sum = 30",
    hint: "Close Scanner or use try-with-resources.",
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        try (Scanner sc = new Scanner(System.in)) {
            String name = sc.next();
            int a = sc.nextInt(), b = sc.nextInt();
            System.out.println("Hi " + name + ", Sum = " + (a + b));
        }
    }
}`,
  },
  {
    id: "java-fact-fib",
    language: "java",
    title: "Factorial & Fibonacci",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Compute factorial and first n Fibonacci numbers.",
    sampleStdin: "6",
    expectedOutput: "6! = 720\n0 1 1 2 3 5",
    hint: "Use long for factorial to prevent int overflow.",
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        long fact = 1;
        for (int i = 2; i <= n; i++) fact *= i;
        System.out.println(n + "! = " + fact);
        int a = 0, b = 1;
        for (int i = 0; i < n; i++) {
            System.out.print(a + (i == n - 1 ? "\\n" : " "));
            int next = a + b; a = b; b = next;
        }
    }
}`,
  },
  {
    id: "java-prime-armstrong",
    language: "java",
    title: "Prime & Armstrong Check",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Check primality and Armstrong property in Java.",
    sampleStdin: "153",
    expectedOutput: "Prime: false\nArmstrong: true",
    hint: "Use Math.pow(d, len) to accumulate digit powers.",
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        int n = new Scanner(System.in).nextInt();
        boolean prime = n > 1;
        for (int i = 2; i * i <= n; i++) if (n % i == 0) { prime = false; break; }
        int len = String.valueOf(n).length(), sum = 0, t = n;
        while (t > 0) { sum += (int) Math.pow(t % 10, len); t /= 10; }
        System.out.println("Prime: " + prime);
        System.out.println("Armstrong: " + (sum == n));
    }
}`,
  },
  {
    id: "java-palindrome",
    language: "java",
    title: "Palindrome String",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Reverse with StringBuilder and compare ignoring case.",
    sampleStdin: "Madam",
    expectedOutput: "Madam is Palindrome",
    hint: "Use .equalsIgnoreCase() instead of == for String content comparison.",
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        String s = new Scanner(System.in).next();
        String rev = new StringBuilder(s).reverse().toString();
        System.out.println(s + (s.equalsIgnoreCase(rev) ? " is Palindrome" : " is Not Palindrome"));
    }
}`,
  },
  {
    id: "java-class-ctor",
    language: "java",
    title: "Class & Constructors",
    category: "OOP",
    difficulty: "Easy",
    description: "Demonstrate parameterized constructor and encapsulation.",
    expectedOutput: "Student: Neha | CGPA: 9.1",
    hint: "Use this.field = field to disambiguate parameters.",
    code: `class Student {
    private final String name;
    private final double cgpa;
    Student(String name, double cgpa) {
        this.name = name;
        this.cgpa = cgpa;
    }
    void show() {
        System.out.println("Student: " + name + " | CGPA: " + cgpa);
    }
}

public class Main {
    public static void main(String[] args) {
        new Student("Neha", 9.1).show();
    }
}`,
  },
  {
    id: "java-inheritance",
    language: "java",
    title: "Inheritance & Method Overriding",
    category: "OOP",
    difficulty: "Easy",
    description: "Runtime polymorphism via superclass reference.",
    expectedOutput: "Dog barks",
    hint: "Add @Override so the compiler catches signature typos.",
    code: `class Animal { void sound() { System.out.println("Animal makes sound"); } }
class Dog extends Animal { @Override void sound() { System.out.println("Dog barks"); } }

public class Main {
    public static void main(String[] args) {
        Animal a = new Dog();
        a.sound();
    }
}`,
  },
  {
    id: "java-interface-abstract",
    language: "java",
    title: "Interface & Abstract Class",
    category: "OOP",
    difficulty: "Medium",
    description: "Combine abstract base class with interface contract.",
    expectedOutput: "Rectangle Area: 24",
    hint: "A class can extend one class and implement multiple interfaces.",
    code: `interface Drawable { int area(); }
abstract class Shape implements Drawable { String name = "Rectangle"; }
class Rect extends Shape {
    int w = 6, h = 4;
    public int area() { return w * h; }
}

public class Main {
    public static void main(String[] args) {
        Shape s = new Rect();
        System.out.println(s.name + " Area: " + s.area());
    }
}`,
  },
  {
    id: "java-exceptions",
    language: "java",
    title: "Exception Handling (try/catch/finally)",
    category: "OOP",
    difficulty: "Easy",
    description: "Handle ArithmeticException safely with cleanup in finally.",
    expectedOutput: "Caught: / by zero\nFinally block executed",
    hint: "finally runs whether or not an exception was thrown.",
    code: `public class Main {
    public static void main(String[] args) {
        try {
            int x = 10 / 0;
            System.out.println(x);
        } catch (ArithmeticException e) {
            System.out.println("Caught: " + e.getMessage());
        } finally {
            System.out.println("Finally block executed");
        }
    }
}`,
  },
  {
    id: "java-collections",
    language: "java",
    title: "ArrayList & HashMap Demo",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Store marks in HashMap and list keys in ArrayList.",
    expectedOutput: "OS: 92\nCN: 88\nCount: 2",
    hint: "Use LinkedHashMap to preserve insertion order when printing.",
    code: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> marks = new LinkedHashMap<>();
        marks.put("OS", 92);
        marks.put("CN", 88);
        List<String> keys = new ArrayList<>(marks.keySet());
        for (String k : keys) System.out.println(k + ": " + marks.get(k));
        System.out.println("Count: " + keys.size());
    }
}`,
  },
  {
    id: "java-search",
    language: "java",
    title: "Linear & Binary Search",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Compare linear and binary search on sorted int array.",
    expectedOutput: "Linear index: 3 | Binary index: 3",
    hint: "Binary search requires the array to be sorted ascending.",
    code: `public class Main {
    static int binarySearch(int[] a, int key) {
        int l = 0, r = a.length - 1;
        while (l <= r) {
            int m = l + (r - l) / 2;
            if (a[m] == key) return m;
            if (a[m] < key) l = m + 1; else r = m - 1;
        }
        return -1;
    }
    public static void main(String[] args) {
        int[] a = {4, 10, 18, 25, 42};
        int lin = -1;
        for (int i = 0; i < a.length; i++) if (a[i] == 25) { lin = i; break; }
        System.out.println("Linear index: " + lin + " | Binary index: " + binarySearch(a, 25));
    }
}`,
  },
  {
    id: "java-bubble-sort",
    language: "java",
    title: "Bubble Sort",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Classic bubble sort with Arrays.toString() output.",
    expectedOutput: "[11, 12, 22, 25, 34]",
    hint: "Import java.util.Arrays for readable printing.",
    code: `import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] a = {34, 12, 25, 11, 22};
        for (int i = 0; i < a.length - 1; i++)
            for (int j = 0; j < a.length - i - 1; j++)
                if (a[j] > a[j + 1]) {
                    int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
                }
        System.out.println(Arrays.toString(a));
    }
}`,
  },
  {
    id: "java-pattern",
    language: "java",
    title: "Pattern Printing",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Number triangle pattern using nested loops.",
    sampleStdin: "4",
    expectedOutput: "1\n1 2\n1 2 3\n1 2 3 4",
    hint: "Inner loop prints 1..row for each row.",
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        int n = new Scanner(System.in).nextInt();
        for (int i = 1; i <= n; i++) {
            for (int j = 1; j <= i; j++)
                System.out.print(j + (j == i ? "\\n" : " "));
        }
    }
}`,
  },

  // ================= SQL (8 DBMS Lab Programs) =================
  {
    id: "sql-create-insert",
    language: "sql",
    title: "CREATE TABLE + INSERT",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "Create a students table and insert sample rows.",
    hint: "Use PRIMARY KEY to enforce unique student IDs.",
    code: `CREATE TABLE students (
  id INT PRIMARY KEY,
  name VARCHAR(50),
  branch VARCHAR(10),
  marks INT
);

INSERT INTO students VALUES (1, 'Ananya', 'CSE', 92);
INSERT INTO students VALUES (2, 'Karthik', 'CSE', 85);
INSERT INTO students VALUES (3, 'Meghna', 'ECE', 90);

SELECT * FROM students;`,
  },
  {
    id: "sql-select-where",
    language: "sql",
    title: "SELECT with WHERE / ORDER BY / LIMIT",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "Filter CSE students ordered by highest marks.",
    hint: "Order of execution: FROM -> WHERE -> ORDER BY -> LIMIT.",
    code: `CREATE TABLE students (id INT PRIMARY KEY, name TEXT, branch TEXT, marks INT);
INSERT INTO students VALUES (1,'Ananya','CSE',92),(2,'Ravi','CSE',74),(3,'Neha','CSE',88),(4,'Kiran','ECE',95);

SELECT name, marks
FROM students
WHERE branch = 'CSE'
ORDER BY marks DESC
LIMIT 2;`,
  },
  {
    id: "sql-aggregates",
    language: "sql",
    title: "Aggregate Functions (COUNT/SUM/AVG/MAX/MIN)",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "Compute class summary statistics in one query.",
    hint: "ROUND(AVG(marks), 2) formats averages neatly.",
    code: `CREATE TABLE students (id INT PRIMARY KEY, name TEXT, marks INT);
INSERT INTO students VALUES (1,'Ananya',92),(2,'Ravi',74),(3,'Neha',88),(4,'Kiran',95);

SELECT
  COUNT(*) AS total_students,
  SUM(marks) AS total_marks,
  ROUND(AVG(marks), 2) AS avg_marks,
  MAX(marks) AS highest,
  MIN(marks) AS lowest
FROM students;`,
  },
  {
    id: "sql-group-having",
    language: "sql",
    title: "GROUP BY & HAVING",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "Filter branch averages strictly above 80 using HAVING.",
    hint: "Use WHERE before grouping and HAVING after grouping.",
    code: `CREATE TABLE students (id INT PRIMARY KEY, name TEXT, branch TEXT, marks INT);
INSERT INTO students VALUES (1,'Asha','CSE',90),(2,'Raj','CSE',84),(3,'Dev','ECE',70),(4,'Uma','ECE',76);

SELECT branch, COUNT(*) AS cnt, ROUND(AVG(marks), 1) AS avg_marks
FROM students
GROUP BY branch
HAVING AVG(marks) > 80;`,
  },
  {
    id: "sql-joins",
    language: "sql",
    title: "INNER JOIN & LEFT JOIN",
    category: "DBMS / SQL",
    difficulty: "Medium",
    description: "Join students with marks using INNER and LEFT joins.",
    hint: "LEFT JOIN preserves students even if they have no marks row yet.",
    code: `CREATE TABLE students (id INT PRIMARY KEY, name TEXT);
CREATE TABLE marks (sid INT, subject TEXT, score INT);
INSERT INTO students VALUES (1,'Ananya'),(2,'Karthik'),(3,'Priya');
INSERT INTO marks VALUES (1,'OS',92),(2,'CN',84);

SELECT s.name, COALESCE(m.subject, 'Pending') AS subject, COALESCE(m.score, 0) AS score
FROM students s
LEFT JOIN marks m ON s.id = m.sid
ORDER BY s.id;`,
  },
  {
    id: "sql-subquery-2nd",
    language: "sql",
    title: "Subquery (2nd Highest Salary/Marks)",
    category: "Placement Prep",
    difficulty: "Medium",
    description: "Classic SQL interview query finding the second highest mark.",
    hint: "Find MAX(marks) strictly less than the overall MAX(marks).",
    code: `CREATE TABLE students (id INT PRIMARY KEY, name TEXT, marks INT);
INSERT INTO students VALUES (1,'Ananya',96),(2,'Karthik',91),(3,'Neha',96),(4,'Sai',85);

SELECT MAX(marks) AS second_highest_marks
FROM students
WHERE marks < (SELECT MAX(marks) FROM students);`,
  },
  {
    id: "sql-update-delete",
    language: "sql",
    title: "UPDATE & DELETE Practice",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "Safely update marks and delete records using WHERE.",
    hint: "Always test with SELECT using the same WHERE clause first.",
    code: `CREATE TABLE students (id INT PRIMARY KEY, name TEXT, marks INT);
INSERT INTO students VALUES (1,'Ananya',90),(2,'Ravi',35),(3,'Neha',78);

UPDATE students SET marks = marks + 5 WHERE id = 1;
DELETE FROM students WHERE marks < 40;

SELECT * FROM students ORDER BY id;`,
  },
  {
    id: "sql-case-grades",
    language: "sql",
    title: "CASE WHEN Grade Buckets",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "Assign letter grades inside SQL using CASE expressions.",
    hint: "Check descending thresholds from highest grade to lowest.",
    code: `CREATE TABLE students (id INT PRIMARY KEY, name TEXT, marks INT);
INSERT INTO students VALUES (1,'Ananya',93),(2,'Karthik',82),(3,'Ravi',64),(4,'Kiran',41);

SELECT name, marks,
  CASE
    WHEN marks >= 90 THEN 'O'
    WHEN marks >= 80 THEN 'A+'
    WHEN marks >= 60 THEN 'A'
    ELSE 'P'
  END AS grade
FROM students;`,
  },
];
