import { LESSONS_A } from "./lessons-a";
import { LESSONS_B } from "./lessons-b";
import type { CodingLanguageMeta } from "./types";

const ALL_LESSONS = { ...LESSONS_A, ...LESSONS_B };

export const CODING_LANGUAGES: CodingLanguageMeta[] = [
  // ================= 4 Browser-Direct Modes =================
  {
    id: "html",
    label: "HTML / CSS / JS",
    shortLabel: "HTML/CSS/JS",
    extension: ".html",
    filename: "index.html",
    monacoId: "html",
    mode: "browser",
    badge: "Browser Live",
    description: "Build web interfaces with instant sandboxed preview and captured console logs.",
    stdinPlaceholder: "Not needed for HTML/CSS/JS live preview.",
    defaultStdin: "",
    starterCode: `<div class="card">
  <h2>VidyaSetu Playground</h2>
  <p>Edit HTML, CSS, and JS tabs and press Run!</p>
  <button id="ping">Click Me</button>
</div>`,
    starterCss: `body { font-family: system-ui, sans-serif; background: #f1f5f9; display: grid; place-items: center; min-height: 88vh; margin: 0; }
.card { background: #fff; padding: 24px; border-radius: 14px; text-align: center; box-shadow: 0 8px 22px rgba(15,23,42,.08); max-width: 320px; }
button { background: #4f46e5; color: #fff; border: 0; padding: 10px 20px; border-radius: 8px; font-weight: 700; cursor: pointer; }`,
    starterJs: `let count = 0;
document.getElementById('ping').addEventListener('click', () => {
  count++;
  console.log('Button clicked:', count);
  document.getElementById('ping').textContent = 'Clicked ' + count + 'x';
});`,
    lessons: ALL_LESSONS.html || [],
  },
  {
    id: "javascript",
    label: "JavaScript",
    shortLabel: "JS",
    extension: ".js",
    filename: "script.js",
    monacoId: "javascript",
    mode: "server",
    badge: "Server Sandbox",
    description: "Runs locally with Node.js, with remote sandbox fallback if Node.js is unavailable.",
    stdinPlaceholder: "Optional input (available if you read stdinLines array).",
    defaultStdin: "",
    starterCode: `const greet = (name) => \`Hello, \${name}! Ready for VidyaSetu Coding Lab.\`;
console.log(greet("Student"));

const nums = [1, 2, 3, 4, 5];
console.log("Squares:", nums.map((n) => n * n));`,
    lessons: ALL_LESSONS.javascript || [],
    pistonName: "javascript",
    judge0MatchHints: ["javascript", "node"],
    judge0EnvOverride: "JUDGE0_LANG_JAVASCRIPT",
  },
  {
    id: "xml",
    label: "XML Validator",
    shortLabel: "XML",
    extension: ".xml",
    filename: "data.xml",
    monacoId: "xml",
    mode: "browser",
    badge: "Browser DOMParser",
    description: "Validate XML well-formedness, pretty-print or minify, and inspect an interactive tree.",
    stdinPlaceholder: "Not needed for XML validation.",
    defaultStdin: "",
    starterCode: `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <course code="CS402PC" credits="3">
    <title>Operating Systems</title>
    <unit number="1">Introduction &amp; Processes</unit>
    <unit number="2">CPU Scheduling &amp; Sync</unit>
  </course>
</catalog>`,
    lessons: ALL_LESSONS.xml || [],
  },
  {
    id: "json",
    label: "JSON Validator",
    shortLabel: "JSON",
    extension: ".json",
    filename: "data.json",
    monacoId: "json",
    mode: "browser",
    badge: "Browser Native",
    description: "Validate JSON syntax, count keys, pretty-print (2/4 spaces), minify, and browse tree.",
    stdinPlaceholder: "Not needed for JSON validation.",
    defaultStdin: "",
    starterCode: `{
  "platform": "VidyaSetu",
  "stream": "JNTUH R25",
  "semester": "2-2",
  "subjects": ["OS", "DBMS", "CN", "Discrete Maths"],
  "active": true
}`,
    lessons: ALL_LESSONS.json || [],
  },

  // ================= 12 Sandboxed Server Languages =================
  {
    id: "c",
    label: "C (GCC)",
    shortLabel: "C",
    extension: ".c",
    filename: "main.c",
    monacoId: "c",
    mode: "server",
    badge: "Server Sandbox",
    description: "Runs locally with GCC when installed; includes pointers, arrays, structs, and recursion.",
    stdinPlaceholder: "Enter values for scanf(), e.g.\n5",
    defaultStdin: "",
    starterCode: `#include <stdio.h>

int main(void) {
    printf("Hello from VidyaSetu C Lab!\\n");
    return 0;
}`,
    lessons: ALL_LESSONS.c || [],
    pistonName: "c",
    judge0MatchHints: ["c (gcc", "c (clang"],
    judge0EnvOverride: "JUDGE0_LANG_C",
  },
  {
    id: "cpp",
    label: "C++ (G++)",
    shortLabel: "C++",
    extension: ".cpp",
    filename: "main.cpp",
    monacoId: "cpp",
    mode: "server",
    badge: "Server Sandbox",
    description: "Runs locally with G++ when installed; practice DSA, OOP, and STL containers.",
    stdinPlaceholder: "Enter values for cin, e.g.\n5 10",
    defaultStdin: "",
    starterCode: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> v = {1, 2, 3, 4, 5};
    cout << "Hello from VidyaSetu C++ Lab!\\n";
    for (int x : v) cout << x * x << " ";
    cout << "\\n";
    return 0;
}`,
    lessons: ALL_LESSONS.cpp || [],
    pistonName: "c++",
    judge0MatchHints: ["c++ (gcc", "c++ (clang"],
    judge0EnvOverride: "JUDGE0_LANG_CPP",
  },
  {
    id: "python",
    label: "Python 3",
    shortLabel: "Python",
    extension: ".py",
    filename: "main.py",
    monacoId: "python",
    mode: "server",
    badge: "Server Sandbox",
    description: "Runs locally with Python 3 when installed; practice scripting, algorithms, and OOP.",
    stdinPlaceholder: "Enter values for input(), one per line.",
    defaultStdin: "",
    starterCode: `def main():
    nums = [2, 4, 6, 8, 10]
    print("Hello from VidyaSetu Python Lab!")
    print("Sum:", sum(nums))

if __name__ == "__main__":
    main()`,
    lessons: ALL_LESSONS.python || [],
    pistonName: "python",
    judge0MatchHints: ["python (3"],
    judge0EnvOverride: "JUDGE0_LANG_PYTHON",
  },
  {
    id: "java",
    label: "Java",
    shortLabel: "Java",
    extension: ".java",
    filename: "Main.java",
    monacoId: "java",
    mode: "server",
    badge: "Server Sandbox",
    description: "Runs locally with javac/java when installed; practice Java, OOP, and Collections.",
    stdinPlaceholder: "Enter values for Scanner input.",
    defaultStdin: "",
    starterCode: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from VidyaSetu Java Lab!");
    }
}`,
    lessons: ALL_LESSONS.java || [],
    pistonName: "java",
    judge0MatchHints: ["java (openjdk", "java ("],
    judge0EnvOverride: "JUDGE0_LANG_JAVA",
  },
  {
    id: "sql",
    label: "SQL (SQLite)",
    shortLabel: "SQL",
    extension: ".sql",
    filename: "query.sql",
    monacoId: "sql",
    mode: "server",
    badge: "Server Sandbox",
    description: "Practice DBMS schemas, JOINs, aggregates, subqueries, and CASE statements.",
    stdinPlaceholder: "SQL uses CREATE/INSERT statements in the script.",
    defaultStdin: "",
    starterCode: `CREATE TABLE students (
    id INT PRIMARY KEY,
    name VARCHAR(50),
    branch VARCHAR(10),
    marks INT
);

INSERT INTO students VALUES
    (1, 'Asha', 'CSE', 92),
    (2, 'Ravi', 'ECE', 78),
    (3, 'Neha', 'CSE', 86);

SELECT name, branch, marks
FROM students
ORDER BY marks DESC;`,
    lessons: ALL_LESSONS.sql || [],
    pistonName: "sqlite3",
    judge0MatchHints: ["sql (sqlite"],
    judge0EnvOverride: "JUDGE0_LANG_SQL",
  },
  {
    id: "typescript",
    label: "TypeScript",
    shortLabel: "TS",
    extension: ".ts",
    filename: "index.ts",
    monacoId: "typescript",
    mode: "server",
    badge: "Server Sandbox",
    description: "Modern strongly-typed JavaScript with interfaces, generics, and type guards.",
    stdinPlaceholder: "Optional stdin lines.",
    defaultStdin: "",
    starterCode: `interface Course {
  code: string;
  title: string;
}

const course: Course = { code: "CS402PC", title: "Operating Systems" };
console.log(\`Hello TS: \${course.code} - \${course.title}\`);`,
    lessons: ALL_LESSONS.typescript || [],
    pistonName: "typescript",
    judge0MatchHints: ["typescript ("],
    judge0EnvOverride: "JUDGE0_LANG_TYPESCRIPT",
  },
  {
    id: "php",
    label: "PHP",
    shortLabel: "PHP",
    extension: ".php",
    filename: "index.php",
    monacoId: "php",
    mode: "server",
    badge: "Server Sandbox",
    description: "Server-side web scripting, arrays, string functions, and OOP in PHP.",
    stdinPlaceholder: "Optional stdin input.",
    defaultStdin: "",
    starterCode: `<?php
$name = "Student";
echo "Hello, $name! Welcome to VidyaSetu PHP Lab.\\n";`,
    lessons: ALL_LESSONS.php || [],
    pistonName: "php",
    judge0MatchHints: ["php ("],
    judge0EnvOverride: "JUDGE0_LANG_PHP",
  },
  {
    id: "bash",
    label: "Bash / Shell",
    shortLabel: "Bash",
    extension: ".sh",
    filename: "script.sh",
    monacoId: "shell",
    mode: "server",
    badge: "Server Sandbox",
    description: "OS & Linux lab scripts: loops, conditionals, menus, and string utilities.",
    stdinPlaceholder: "Enter values for read commands.",
    defaultStdin: "",
    starterCode: `#!/usr/bin/env bash
echo "Hello from VidyaSetu Linux / Bash Lab!"
for i in 1 2 3 4 5; do
  echo "Line $i"
done`,
    lessons: ALL_LESSONS.bash || [],
    pistonName: "bash",
    judge0MatchHints: ["bash ("],
    judge0EnvOverride: "JUDGE0_LANG_BASH",
  },
  {
    id: "csharp",
    label: "C# (.NET)",
    shortLabel: "C#",
    extension: ".cs",
    filename: "Program.cs",
    monacoId: "csharp",
    mode: "server",
    badge: "Server Sandbox",
    description: "Object-oriented C#, properties, generic collections, and LINQ fundamentals.",
    stdinPlaceholder: "Enter values for Console.ReadLine().",
    defaultStdin: "",
    starterCode: `using System;

class Program {
    static void Main() {
        Console.WriteLine("Hello from VidyaSetu C# Lab!");
    }
}`,
    lessons: ALL_LESSONS.csharp || [],
    pistonName: "csharp",
    judge0MatchHints: ["c# (mono", "c# ("],
    judge0EnvOverride: "JUDGE0_LANG_CSHARP",
  },
  {
    id: "go",
    label: "Go",
    shortLabel: "Go",
    extension: ".go",
    filename: "main.go",
    monacoId: "go",
    mode: "server",
    badge: "Server Sandbox",
    description: "Fast backend programming with structs, slices, maps, and goroutines.",
    stdinPlaceholder: "Enter values for fmt.Scan().",
    defaultStdin: "",
    starterCode: `package main

import "fmt"

func main() {
    fmt.Println("Hello from VidyaSetu Go Lab!")
}`,
    lessons: ALL_LESSONS.go || [],
    pistonName: "go",
    judge0MatchHints: ["go ("],
    judge0EnvOverride: "JUDGE0_LANG_GO",
  },
  {
    id: "kotlin",
    label: "Kotlin",
    shortLabel: "Kotlin",
    extension: ".kt",
    filename: "Main.kt",
    monacoId: "kotlin",
    mode: "server",
    badge: "Server Sandbox",
    description: "Modern Android & JVM language with null safety, data classes, and lambdas.",
    stdinPlaceholder: "Enter values for readln().",
    defaultStdin: "",
    starterCode: `fun main() {
    println("Hello from VidyaSetu Kotlin Lab!")
}`,
    lessons: ALL_LESSONS.kotlin || [],
    pistonName: "kotlin",
    judge0MatchHints: ["kotlin ("],
    judge0EnvOverride: "JUDGE0_LANG_KOTLIN",
  },
  {
    id: "r",
    label: "R (Stats)",
    shortLabel: "R",
    extension: ".r",
    filename: "script.r",
    monacoId: "r",
    mode: "server",
    badge: "Server Sandbox",
    description: "Statistical computing, vectors, data frames, and linear regression.",
    stdinPlaceholder: "Optional stdin input.",
    defaultStdin: "",
    starterCode: `marks <- c(78, 84, 91, 88, 95)
cat("Mean:", mean(marks), "\\n")
cat("Median:", median(marks), "\\n")
cat("SD:", round(sd(marks), 2), "\\n")`,
    lessons: ALL_LESSONS.r || [],
    pistonName: "r",
    judge0MatchHints: ["r ("],
    judge0EnvOverride: "JUDGE0_LANG_R",
  },
];
