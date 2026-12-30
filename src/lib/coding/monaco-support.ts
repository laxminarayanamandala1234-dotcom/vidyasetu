import type { CodingLanguageId } from "./types";
import type { LanguagePackId } from "./extensions";

interface SnippetDef {
  label: string;
  insertText: string;
  detail: string;
}

const SNIPPETS_BY_LANG: Record<string, { pack: LanguagePackId; items: SnippetDef[] }> = {
  c: {
    pack: "ccpp",
    items: [
      {
        label: "cmain",
        detail: "C stdio main() boilerplate",
        insertText: "#include <stdio.h>\n\nint main(void) {\n    ${1:// code}\n    return 0;\n}",
      },
      {
        label: "fori",
        detail: "For loop (int i = 0; i < n; i++)",
        insertText: "for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n    ${3}\n}",
      },
      {
        label: "scanfint",
        detail: "Read integer with scanf",
        insertText: 'scanf("%d", &${1:n});',
      },
      {
        label: "structdef",
        detail: "Define a C struct",
        insertText: "struct ${1:Student} {\n    int ${2:id};\n    char ${3:name}[50];\n};",
      },
    ],
  },
  cpp: {
    pack: "ccpp",
    items: [
      {
        label: "cppmain",
        detail: "Modern C++ fast I/O main()",
        insertText:
          "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    ${1}\n    return 0;\n}",
      },
      {
        label: "vec",
        detail: "STL vector declaration",
        insertText: "vector<${1:int}> ${2:arr};",
      },
      {
        label: "cls",
        detail: "C++ class with constructor",
        insertText:
          "class ${1:MyClass} {\npublic:\n    ${1:MyClass}() {}\n    ${2}\n};",
      },
    ],
  },
  python: {
    pack: "python",
    items: [
      {
        label: "ifmain",
        detail: "Python __main__ guard",
        insertText: 'def main():\n    ${1:pass}\n\nif __name__ == "__main__":\n    main()',
      },
      {
        label: "def",
        detail: "Define function with type hints",
        insertText: "def ${1:func}(${2:args}):\n    ${3:return None}",
      },
      {
        label: "cls",
        detail: "Python class with __init__",
        insertText:
          "class ${1:Student}:\n    def __init__(self, ${2:name}):\n        self.${2:name} = ${2:name}",
      },
      {
        label: "listcomp",
        detail: "List comprehension",
        insertText: "[${1:x} for ${1:x} in ${2:items} if ${3:True}]",
      },
    ],
  },
  java: {
    pack: "java",
    items: [
      {
        label: "psvm",
        detail: "public static void main",
        insertText: "public static void main(String[] args) {\n    ${1}\n}",
      },
      {
        label: "sout",
        detail: "System.out.println",
        insertText: "System.out.println(${1});",
      },
      {
        label: "scanner",
        detail: "Java Scanner stdin reader",
        insertText: "Scanner sc = new Scanner(System.in);\nint ${1:n} = sc.nextInt();",
      },
      {
        label: "jmain",
        detail: "Java Main class boilerplate",
        insertText:
          "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        ${1}\n    }\n}",
      },
    ],
  },
  javascript: {
    pack: "web",
    items: [
      {
        label: "clg",
        detail: "console.log()",
        insertText: "console.log(${1});",
      },
      {
        label: "afn",
        detail: "Arrow function",
        insertText: "const ${1:fn} = (${2:args}) => {\n  ${3}\n};",
      },
      {
        label: "tryc",
        detail: "try / catch block",
        insertText: "try {\n  ${1}\n} catch (err) {\n  console.error(err);\n}",
      },
      {
        label: "fetchjson",
        detail: "Async fetch JSON helper",
        insertText:
          "async function ${1:loadData}(url) {\n  const res = await fetch(url);\n  return await res.json();\n}",
      },
    ],
  },
  typescript: {
    pack: "web",
    items: [
      {
        label: "iface",
        detail: "TypeScript interface",
        insertText: "interface ${1:Student} {\n  id: number;\n  name: string;\n}",
      },
      {
        label: "afn",
        detail: "Typed arrow function",
        insertText: "const ${1:fn} = (${2:x}: number): number => {\n  return ${2:x};\n};",
      },
    ],
  },
  html: {
    pack: "web",
    items: [
      {
        label: "card",
        detail: "Responsive card markup",
        insertText:
          '<div class="card">\n  <h3>${1:Title}</h3>\n  <p>${2:Description}</p>\n  <button>${3:Action}</button>\n</div>',
      },
      {
        label: "form",
        detail: "Labeled form block",
        insertText:
          '<form id="${1:myForm}">\n  <label>${2:Name} <input type="text" required /></label>\n  <button type="submit">Submit</button>\n</form>',
      },
    ],
  },
  sql: {
    pack: "data",
    items: [
      {
        label: "sel",
        detail: "SELECT ... FROM ... WHERE ...",
        insertText: "SELECT ${1:*}\nFROM ${2:table_name}\nWHERE ${3:condition};",
      },
      {
        label: "join",
        detail: "INNER JOIN query",
        insertText:
          "SELECT a.${1:name}, b.${2:score}\nFROM ${3:students} a\nINNER JOIN ${4:marks} b ON a.id = b.student_id;",
      },
      {
        label: "group",
        detail: "GROUP BY with HAVING",
        insertText:
          "SELECT ${1:branch}, AVG(${2:marks}) AS avg_marks\nFROM ${3:students}\nGROUP BY ${1:branch}\nHAVING AVG(${2:marks}) >= ${4:75};",
      },
    ],
  },
  shell: {
    pack: "shellCloud",
    items: [
      {
        label: "shebang",
        detail: "Bash script header",
        insertText: "#!/usr/bin/env bash\nset -euo pipefail\n${1}",
      },
      {
        label: "ifnum",
        detail: "Numeric if condition",
        insertText: 'if (( ${1:n} % 2 == 0 )); then\n  echo "Even"\nelse\n  echo "Odd"\nfi',
      },
      {
        label: "forn",
        detail: "C-style bash for loop",
        insertText: "for ((i=1; i<=${1:5}; i++)); do\n  echo \"$i\"\ndone",
      },
    ],
  },
  go: {
    pack: "shellCloud",
    items: [
      {
        label: "gomain",
        detail: "Go package main template",
        insertText: 'package main\n\nimport "fmt"\n\nfunc main() {\n\t${1:fmt.Println("Hello")}\n}',
      },
    ],
  },
  kotlin: {
    pack: "shellCloud",
    items: [
      {
        label: "ktmain",
        detail: "Kotlin fun main()",
        insertText: 'fun main() {\n    ${1:println("Hello")}\n}',
      },
      {
        label: "dclass",
        detail: "Kotlin data class",
        insertText: "data class ${1:Student}(val id: Int, val name: String)",
      },
    ],
  },
  php: {
    pack: "shellCloud",
    items: [
      {
        label: "phpopen",
        detail: "PHP tag boilerplate",
        insertText: '<?php\n${1:echo "Hello\\n";}',
      },
    ],
  },
  csharp: {
    pack: "shellCloud",
    items: [
      {
        label: "csmain",
        detail: "C# Program.Main template",
        insertText:
          'using System;\n\nclass Program {\n    static void Main() {\n        ${1:Console.WriteLine("Hello");}\n    }\n}',
      },
    ],
  },
  r: {
    pack: "shellCloud",
    items: [
      {
        label: "rstats",
        detail: "Quick vector summary stats",
        insertText: 'x <- c(${1:10, 20, 30})\ncat("Mean:", mean(x), "SD:", sd(x), "\\n")',
      },
    ],
  },
};

// Track disposable per active Monaco instance so providers are NEVER registered twice
interface Disposable {
  dispose: () => void;
}

type MonacoLike = {
  languages: {
    CompletionItemKind: { Snippet: number };
    CompletionItemInsertTextRule: { InsertAsSnippet: number };
    registerCompletionItemProvider: (
      languageId: string,
      provider: {
        provideCompletionItems: (
          model: { getWordUntilPosition: (pos: unknown) => { startColumn: number; endColumn: number } },
          position: { lineNumber: number }
        ) => { suggestions: unknown[] };
      }
    ) => Disposable;
  };
  MarkerSeverity: { Error: number };
  editor: {
    setModelMarkers: (model: unknown, owner: string, markers: unknown[]) => void;
  };
};

const REGISTERED_MONACO_INSTANCES = new WeakMap<object, Disposable[]>();

export function registerVidyaSnippetProviders(
  monaco: unknown,
  getEnabledPacks: () => Record<LanguagePackId, boolean>
): () => void {
  const m = monaco as MonacoLike;
  if (!m || !m.languages) return () => {};

  // Always avoid duplicate registrations for the same live Monaco instance
  const existing = REGISTERED_MONACO_INSTANCES.get(m as object);
  if (existing && existing.length > 0) {
    return () => {};
  }

  const disposables: Disposable[] = [];
  for (const [monacoLang, group] of Object.entries(SNIPPETS_BY_LANG)) {
    const disp = m.languages.registerCompletionItemProvider(monacoLang, {
      provideCompletionItems: (model, position) => {
        const packs = getEnabledPacks();
        if (!packs[group.pack]) return { suggestions: [] };

        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };
        return {
          suggestions: group.items.map((item) => ({
            label: item.label,
            kind: m.languages.CompletionItemKind.Snippet,
            insertText: item.insertText,
            insertTextRules: m.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: `[VidyaSetu] ${item.detail}`,
            range,
          })),
        };
      },
    });
    disposables.push(disp);
  }

  REGISTERED_MONACO_INSTANCES.set(m as object, disposables);

  return () => {
    const list = REGISTERED_MONACO_INSTANCES.get(m as object);
    if (list) {
      for (const d of list) d.dispose();
      REGISTERED_MONACO_INSTANCES.delete(m as object);
    }
  };
}

export interface ParsedErrorMarker {
  line: number;
  column: number;
  message: string;
}

/**
 * Safely parses line numbers from GCC/G++, Python, javac, TypeScript, JS, JSON, XML, Go, Bash, PHP, etc.
 */
export function parseErrorMarkers(
  lang: CodingLanguageId,
  compileOutput: string,
  stderr: string
): ParsedErrorMarker[] {
  const combined = [compileOutput, stderr].filter(Boolean).join("\n");
  if (!combined.trim()) return [];

  const markers: ParsedErrorMarker[] = [];
  const seen = new Set<string>();

  const push = (line: number, col: number, msg: string) => {
    if (!Number.isFinite(line) || line < 1 || line > 100000) return;
    const key = `${line}:${msg.slice(0, 60)}`;
    if (seen.has(key)) return;
    seen.add(key);
    markers.push({ line, column: Math.max(1, col || 1), message: msg.slice(0, 220) });
  };

  const lines = combined.split(/\r?\n/);

  for (const raw of lines) {
    const text = raw.trim();
    if (!text) continue;

    // GCC / G++ / Go / Kotlin / TypeScript: file.ext:12:5: error: message
    let m = text.match(/[^\s:()]+:(\d+):(\d+):\s*(?:error|fatal error|warning)?[:\s]*(.+)/i);
    if (m) {
      push(Number(m[1]), Number(m[2]), m[3].trim());
      continue;
    }

    // JavaScript / javac: file.java:12: error: ...
    m = text.match(/[^\s:()]+:(\d+):\s*(?:error|SyntaxError|ReferenceError|TypeError)[:\s]*(.+)/i);
    if (m) {
      push(Number(m[1]), 1, m[2].trim());
      continue;
    }

    // Python traceback: File "...", line 12
    m = text.match(/line\s+(\d+)/i);
    if (m && (lang === "python" || lang === "bash" || lang === "php" || lang === "xml")) {
      push(Number(m[1]), 1, text);
      continue;
    }

    // C# compiler: (12,5): error CS1002: ...
    m = text.match(/\((\d+),(\d+)\):\s*(.+)/);
    if (m && (lang === "csharp" || lang === "typescript")) {
      push(Number(m[1]), Number(m[2]), m[3].trim());
    }
  }

  // Fallback for JSON.parse position/line messages
  if (markers.length === 0 && (lang === "json" || lang === "xml" || lang === "javascript")) {
    const lineMatch = combined.match(/line\s*(\d+)/i);
    if (lineMatch) {
      const colMatch = combined.match(/col(?:umn)?\s*(\d+)/i);
      push(Number(lineMatch[1]), colMatch ? Number(colMatch[1]) : 1, lines[0] || combined);
    }
  }

  return markers.slice(0, 10);
}
