import type { PracticeProgram } from "../types";

export const BROWSER_PROGRAMS: PracticeProgram[] = [
  // ================= HTML / CSS / JS (7) =================
  {
    id: "html-profile-card",
    language: "html",
    title: "Responsive Student Profile Card",
    category: "Web & API",
    difficulty: "Easy",
    description: "Clean Flexbox card showing student stream, branch, CGPA, and contact button.",
    hint: "Use max-width and Flexbox wrapping so it adapts nicely on mobile screens.",
    code: `<div class="card">
  <div class="avatar">VS</div>
  <h2>Ananya Reddy</h2>
  <p class="role">B.Tech CSE • JNTUH R25 (II-II)</p>
  <div class="stats">
    <div><strong>9.1</strong><span>CGPA</span></div>
    <div><strong>42</strong><span>Programs</span></div>
    <div><strong>18d</strong><span>Streak</span></div>
  </div>
  <button id="followBtn">Connect</button>
</div>`,
    css: `body { font-family: system-ui, sans-serif; background: #f1f5f9; display: grid; place-items: center; min-height: 92vh; margin: 0; }
.card { background: #fff; padding: 24px; border-radius: 16px; width: 90%; max-width: 300px; text-align: center; box-shadow: 0 10px 25px rgba(15,23,42,.08); }
.avatar { width: 64px; height: 64px; border-radius: 50%; margin: 0 auto 12px; background: #4f46e5; color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 22px; }
h2 { margin: 4px 0; color: #0f172a; }
.role { color: #64748b; font-size: 13px; margin: 0 0 16px; }
.stats { display: flex; justify-content: space-around; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; padding: 12px 0; margin-bottom: 16px; }
.stats strong { display: block; color: #1e293b; font-size: 16px; }
.stats span { color: #64748b; font-size: 11px; }
button { background: #4f46e5; color: #fff; border: 0; padding: 10px 24px; border-radius: 10px; font-weight: 700; cursor: pointer; }
button.connected { background: #059669; }`,
    js: `const btn = document.getElementById('followBtn');
btn.addEventListener('click', () => {
  const joined = btn.classList.toggle('connected');
  btn.textContent = joined ? 'Connected ✓' : 'Connect';
  console.log('Status:', btn.textContent);
});`,
  },
  {
    id: "html-login-validation",
    language: "html",
    title: "Login Form Validation",
    category: "Web & API",
    difficulty: "Easy",
    description: "Client-side email and password strength validation with inline feedback.",
    hint: "Prevent default form submission using e.preventDefault().",
    code: `<form id="loginForm" class="box" novalidate>
  <h3>Student Sign In</h3>
  <label>Email <input id="email" type="email" placeholder="student@vidyasetu.edu" /></label>
  <label>Password <input id="pwd" type="password" placeholder="Min 6 characters" /></label>
  <p id="msg" class="msg"></p>
  <button type="submit">Validate &amp; Login</button>
</form>`,
    css: `body { font-family: system-ui, sans-serif; background: #eef2ff; display: grid; place-items: center; min-height: 92vh; margin: 0; }
.box { background: #fff; padding: 22px; border-radius: 14px; width: 90%; max-width: 310px; box-shadow: 0 8px 20px rgba(0,0,0,.07); display: flex; flex-direction: column; gap: 10px; }
h3 { margin: 0 0 4px; color: #1e293b; }
label { font-size: 12px; font-weight: 600; color: #475569; display: flex; flex-direction: column; gap: 4px; }
input { padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
button { background: #4f46e5; color: #fff; border: 0; padding: 10px; border-radius: 8px; font-weight: 700; cursor: pointer; }
.msg { font-size: 12px; min-height: 16px; margin: 0; font-weight: 600; }`,
    js: `document.getElementById('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const pwd = document.getElementById('pwd').value;
  const msg = document.getElementById('msg');
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    msg.style.color = '#dc2626';
    msg.textContent = 'Enter a valid email address.';
    return;
  }
  if (pwd.length < 6) {
    msg.style.color = '#dc2626';
    msg.textContent = 'Password must be at least 6 characters.';
    return;
  }
  msg.style.color = '#059669';
  msg.textContent = 'Validation passed! Ready to submit.';
  console.log('Validated email:', email);
});`,
  },
  {
    id: "html-todo-list",
    language: "html",
    title: "Interactive To-Do List",
    category: "Web & API",
    difficulty: "Easy",
    description: "Add, complete, and remove study tasks dynamically using DOM APIs.",
    hint: "Use textContent instead of innerHTML to prevent XSS when inserting user text.",
    code: `<div class="app">
  <h3>Study Tasks</h3>
  <div class="row">
    <input id="taskIn" placeholder="Revise DBMS BCNF..." />
    <button id="addBtn">Add</button>
  </div>
  <ul id="list"></ul>
</div>`,
    css: `body { font-family: system-ui, sans-serif; background: #f8fafc; padding: 20px; }
.app { max-width: 360px; margin: 0 auto; background: #fff; padding: 18px; border-radius: 14px; border: 1px solid #e2e8f0; }
.row { display: flex; gap: 8px; }
input { flex: 1; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
button { background: #4f46e5; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-weight: 700; cursor: pointer; }
ul { list-style: none; padding: 0; margin: 14px 0 0; }
li { display: flex; justify-content: space-between; align-items: center; padding: 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; cursor: pointer; }
li.done span { text-decoration: line-through; color: #94a3b8; }`,
    js: `const input = document.getElementById('taskIn');
const list = document.getElementById('list');
function addTask(text) {
  if (!text.trim()) return;
  const li = document.createElement('li');
  const span = document.createElement('span');
  span.textContent = text;
  span.onclick = () => li.classList.toggle('done');
  const del = document.createElement('button');
  del.textContent = '×';
  del.style.cssText = 'background:#ef4444;padding:2px 8px;font-size:12px;';
  del.onclick = () => li.remove();
  li.append(span, del);
  list.appendChild(li);
}
document.getElementById('addBtn').onclick = () => { addTask(input.value); input.value = ''; };
addTask('Revise OS Deadlocks');
addTask('Solve 5 C Pointer Problems');`,
  },
  {
    id: "html-clock-counter",
    language: "html",
    title: "Digital Clock / Counter",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Live digital clock using setInterval plus an interactive revision counter.",
    hint: "Pad hours, minutes, and seconds with String(n).padStart(2, '0').",
    code: `<div class="wrap">
  <div id="clock" class="clock">00:00:00</div>
  <p>Problems Solved Today: <strong id="cnt">0</strong></p>
  <div class="btns">
    <button id="dec">-1</button>
    <button id="inc">+1</button>
    <button id="rst">Reset</button>
  </div>
</div>`,
    css: `body { font-family: system-ui, sans-serif; background: #0f172a; color: #fff; display: grid; place-items: center; min-height: 92vh; margin: 0; }
.wrap { text-align: center; background: #1e293b; padding: 28px 32px; border-radius: 16px; }
.clock { font-family: monospace; font-size: 38px; font-weight: 800; color: #38bdf8; letter-spacing: 2px; }
.btns { display: flex; gap: 8px; justify-content: center; margin-top: 14px; }
button { background: #4f46e5; color: #fff; border: 0; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }`,
    js: `const clock = document.getElementById('clock');
const update = () => {
  const d = new Date();
  clock.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
};
update();
setInterval(update, 1000);
let count = 0;
const cnt = document.getElementById('cnt');
document.getElementById('inc').onclick = () => cnt.textContent = ++count;
document.getElementById('dec').onclick = () => cnt.textContent = count = Math.max(0, count - 1);
document.getElementById('rst').onclick = () => cnt.textContent = count = 0;`,
  },
  {
    id: "html-calculator-ui",
    language: "html",
    title: "Simple Calculator UI",
    category: "Lab Basics",
    difficulty: "Medium",
    description: "Clean CSS Grid arithmetic calculator without using eval().",
    hint: "Compute +, -, *, / safely with a switch statement.",
    code: `<div class="calc">
  <input id="a" type="number" value="12" />
  <select id="op"><option>+</option><option>-</option><option>*</option><option>/</option></select>
  <input id="b" type="number" value="4" />
  <button id="go">=</button>
  <div id="res" class="out">Result: 16</div>
</div>`,
    css: `body { font-family: system-ui, sans-serif; background: #f1f5f9; display: grid; place-items: center; min-height: 92vh; margin: 0; }
.calc { background: #fff; padding: 20px; border-radius: 14px; display: grid; gap: 10px; width: 260px; box-shadow: 0 8px 20px rgba(0,0,0,.08); }
input, select { padding: 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; }
button { background: #4f46e5; color: #fff; border: 0; padding: 10px; border-radius: 8px; font-weight: 800; cursor: pointer; }
.out { text-align: center; font-weight: 800; color: #059669; font-size: 16px; }`,
    js: `document.getElementById('go').onclick = () => {
  const a = Number(document.getElementById('a').value);
  const b = Number(document.getElementById('b').value);
  const op = document.getElementById('op').value;
  let r = 0;
  switch (op) {
    case '+': r = a + b; break;
    case '-': r = a - b; break;
    case '*': r = a * b; break;
    case '/': r = b === 0 ? 'Cannot divide by 0' : (a / b).toFixed(2); break;
  }
  document.getElementById('res').textContent = 'Result: ' + r;
};`,
  },
  {
    id: "html-flashcard",
    language: "html",
    title: "Flashcard Flip Card",
    category: "Web & API",
    difficulty: "Easy",
    description: "Click-to-flip revision flashcard using CSS 3D transform.",
    hint: "Use transform-style: preserve-3d and backface-visibility: hidden.",
    code: `<div id="card" class="scene">
  <div class="inner">
    <div class="face front">Q: What is BCNF? (Click to flip)</div>
    <div class="face back">For every non-trivial FD X → Y, X must be a Superkey!</div>
  </div>
</div>`,
    css: `body { font-family: system-ui, sans-serif; background: #f8fafc; display: grid; place-items: center; min-height: 92vh; margin: 0; }
.scene { width: 300px; height: 150px; perspective: 700px; cursor: pointer; }
.inner { position: relative; width: 100%; height: 100%; transition: transform .5s; transform-style: preserve-3d; }
.scene.flip .inner { transform: rotateY(180deg); }
.face { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; padding: 18px; border-radius: 14px; font-weight: 700; backface-visibility: hidden; }
.front { background: #4f46e5; color: #fff; }
.back { background: #059669; color: #fff; transform: rotateY(180deg); }`,
    js: `document.getElementById('card').addEventListener('click', function () {
  this.classList.toggle('flip');
});`,
  },
  {
    id: "html-responsive-navbar",
    language: "html",
    title: "Responsive Navbar",
    category: "Web & API",
    difficulty: "Easy",
    description: "Modern responsive header with hamburger toggle menu on narrow screens.",
    hint: "Toggle a CSS class with JS when the menu button is clicked.",
    code: `<nav class="nav">
  <div class="brand">VidyaSetu</div>
  <button id="toggle" class="menu">☰</button>
  <div id="links" class="links">
    <a href="#syllabus">Syllabus</a>
    <a href="#coding">Coding Lab</a>
    <a href="#games">Games</a>
  </div>
</nav>`,
    css: `body { font-family: system-ui, sans-serif; margin: 0; background: #f1f5f9; }
.nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; background: #1e293b; color: #fff; padding: 12px 18px; }
.brand { font-weight: 800; font-size: 16px; }
.links { display: flex; gap: 16px; }
.links a { color: #cbd5e1; text-decoration: none; font-size: 13px; font-weight: 600; }
.menu { display: none; background: transparent; color: #fff; border: 1px solid #475569; border-radius: 6px; padding: 4px 8px; }
@media (max-width: 480px) { .menu { display: block; } .links { display: none; width: 100%; flex-direction: column; margin-top: 10px; } .links.open { display: flex; } }`,
    js: `document.getElementById('toggle').onclick = () => {
  document.getElementById('links').classList.toggle('open');
};`,
  },

  // ================= JAVASCRIPT (8) =================
  {
    id: "js-palindrome-anagram",
    language: "javascript",
    title: "Palindrome & Anagram Check",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Normalize strings to check both palindrome and anagram pairs.",
    hint: "Strip spaces/punctuation, lowercase, then compare reversed or sorted characters.",
    expectedOutput: "madam palindrome: true\nlisten & silent anagram: true",
    code: `function isPalindrome(str) {
  const clean = str.toLowerCase().replace(/[^a-z0-9]/g, "");
  return clean === [...clean].reverse().join("");
}

function isAnagram(a, b) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "").split("").sort().join("");
  return norm(a) === norm(b);
}

console.log("madam palindrome:", isPalindrome("madam"));
console.log("listen & silent anagram:", isAnagram("listen", "silent"));`,
  },
  {
    id: "js-array-mfr",
    language: "javascript",
    title: "Array Map / Filter / Reduce Demo",
    category: "Web & API",
    difficulty: "Easy",
    description: "Process student marks with functional array pipelines.",
    hint: "Chain filter() before map() and reduce() for clean data transformations.",
    expectedOutput: "Passed: [\"Asha\",\"Karthik\",\"Neha\"]\nAverage Passed: 86.00",
    code: `const students = [
  { name: "Asha", marks: 88 },
  { name: "Ravi", marks: 32 },
  { name: "Karthik", marks: 92 },
  { name: "Neha", marks: 78 },
];

const passed = students.filter((s) => s.marks >= 40);
const names = passed.map((s) => s.name);
const avg = passed.reduce((acc, s) => acc + s.marks, 0) / passed.length;

console.log("Passed:", JSON.stringify(names));
console.log("Average Passed:", avg.toFixed(2));`,
  },
  {
    id: "js-debounce-concept",
    language: "javascript",
    title: "Debounce / Timer Concept",
    category: "Web & API",
    difficulty: "Medium",
    description: "Classic frontend interview debounce wrapper using closures.",
    hint: "Store timerId in closure scope and call clearTimeout on every trigger.",
    code: `function debounce(fn, delay) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delay);
  };
}

const search = debounce((q) => console.log("API Search Fired:", q), 150);
search("o");
search("os");
search("operating");
search("operating systems");`,
  },
  {
    id: "js-grade-calc",
    language: "javascript",
    title: "Simple Grade Calculator",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Compute percentage and grade letter from subject marks.",
    hint: "Use ordered if/else-if thresholds starting from the highest grade.",
    expectedOutput: "Total: 432 / 500 (86.4%)\nGrade: A",
    code: `const marks = [88, 91, 79, 84, 90];
const total = marks.reduce((sum, m) => sum + m, 0);
const pct = (total / (marks.length * 100)) * 100;
const grade = pct >= 90 ? "A+" : pct >= 80 ? "A" : pct >= 70 ? "B" : pct >= 50 ? "C" : "F";

console.log(\`Total: \${total} / \${marks.length * 100} (\${pct.toFixed(1)}%)\`);
console.log("Grade:", grade);`,
  },
  {
    id: "js-object-sorting",
    language: "javascript",
    title: "Object Sorting (Multi-Key)",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Sort students by CGPA descending, breaking ties alphabetically by name.",
    hint: "Return a negative, zero, or positive number inside Array.prototype.sort().",
    code: `const students = [
  { name: "Zoya", cgpa: 8.6 },
  { name: "Arjun", cgpa: 9.2 },
  { name: "Bhavya", cgpa: 8.6 },
  { name: "Kiran", cgpa: 9.5 },
];

students.sort((a, b) => b.cgpa - a.cgpa || a.name.localeCompare(b.name));
students.forEach((s, i) => console.log(\`\${i + 1}. \${s.name} - \${s.cgpa}\`));`,
  },
  {
    id: "js-fizzbuzz",
    language: "javascript",
    title: "FizzBuzz",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Classic interview loop checking divisibility by 3 and 5.",
    hint: "Always check divisibility by 15 before 3 or 5 individually.",
    code: `const out = [];
for (let i = 1; i <= 15; i++) {
  if (i % 15 === 0) out.push("FizzBuzz");
  else if (i % 3 === 0) out.push("Fizz");
  else if (i % 5 === 0) out.push("Buzz");
  else out.push(String(i));
}
console.log(out.join(", "));`,
    expectedOutput: "1, 2, Fizz, 4, Buzz, Fizz, 7, 8, Fizz, Buzz, 11, Fizz, 13, 14, FizzBuzz",
  },
  {
    id: "js-fibonacci-gen",
    language: "javascript",
    title: "Fibonacci Generator",
    category: "DSA & Algorithms",
    difficulty: "Medium",
    description: "Lazy ES6 generator function producing Fibonacci terms on demand.",
    hint: "Use function* and yield with array destructuring [a, b] = [b, a + b].",
    expectedOutput: "0 1 1 2 3 5 8 13",
    code: `function* fibonacci(limit) {
  let a = 0, b = 1;
  for (let i = 0; i < limit; i++) {
    yield a;
    [a, b] = [b, a + b];
  }
}

console.log([...fibonacci(8)].join(" "));`,
  },
  {
    id: "js-frequency-counter",
    language: "javascript",
    title: "Frequency Counter (Map)",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Count occurrences of every word in a sentence in O(n) time.",
    hint: "Use Map.get(key) ?? 0 to increment frequencies cleanly.",
    code: `const sentence = "data structures and algorithms make data fast and clean";
const freq = new Map();

for (const word of sentence.split(/\\s+/)) {
  freq.set(word, (freq.get(word) ?? 0) + 1);
}

for (const [word, count] of freq) {
  console.log(\`\${word}: \${count}\`);
}`,
  },

  // ================= XML (6) =================
  {
    id: "xml-student-catalog",
    language: "xml",
    title: "Student Catalog XML",
    category: "Web & API",
    difficulty: "Easy",
    description: "Nested student records with attributes and subjects list.",
    hint: "Every opening tag must have a matching closing tag and attributes must be quoted.",
    code: `<?xml version="1.0" encoding="UTF-8"?>
<catalog board="JNTUH-R25" semester="2-2">
  <student id="2501A0501" branch="CSE">
    <name>Ananya Sharma</name>
    <cgpa>9.15</cgpa>
    <subjects>
      <subject code="CS402PC">Operating Systems</subject>
      <subject code="CS404PC">Computer Networks</subject>
    </subjects>
  </student>
  <student id="2501A0502" branch="CSE">
    <name>Karthik Reddy</name>
    <cgpa>8.82</cgpa>
    <subjects>
      <subject code="CS403PC">Algorithm Design</subject>
      <subject code="CS405PC">Machine Learning</subject>
    </subjects>
  </student>
</catalog>`,
  },
  {
    id: "xml-library-books",
    language: "xml",
    title: "Library Books XML",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "Structured catalog of CS textbooks with ISBN and availability.",
    hint: "Validate nesting order: LIFO (last opened tag closes first).",
    code: `<?xml version="1.0" encoding="UTF-8"?>
<library name="VidyaSetu Central Library">
  <book isbn="978-0131103627" available="true">
    <title>The C Programming Language</title>
    <author>Kernighan &amp; Ritchie</author>
    <year>1988</year>
  </book>
  <book isbn="978-1118063330" available="false">
    <title>Operating System Concepts</title>
    <author>Silberschatz</author>
    <year>2018</year>
  </book>
</library>`,
  },
  {
    id: "xml-ecommerce-order",
    language: "xml",
    title: "E-Commerce Order XML",
    category: "Web & API",
    difficulty: "Easy",
    description: "Order payload with customer, line items, and totals.",
    hint: "Escape ampersands as &amp; inside XML text nodes.",
    code: `<?xml version="1.0" encoding="UTF-8"?>
<order id="ORD-2026-991" currency="INR">
  <customer>
    <name>Sai Kiran</name>
    <city>Hyderabad</city>
  </customer>
  <items>
    <item sku="BOOK-101" qty="1" price="499">DSA Handbook</item>
    <item sku="NOTE-204" qty="2" price="120">Lab Record Book</item>
  </items>
  <total>739</total>
</order>`,
  },
  {
    id: "xml-college-timetable",
    language: "xml",
    title: "College Timetable XML",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Weekly class timetable encoded with day and slot nodes.",
    hint: "Root element must wrap all <day> elements.",
    code: `<?xml version="1.0" encoding="UTF-8"?>
<timetable section="CSE-A">
  <day name="Monday">
    <slot time="09:30-10:30" room="B-201">Operating Systems</slot>
    <slot time="10:30-11:30" room="B-201">Computer Networks</slot>
    <slot time="01:30-04:00" room="Lab-3">OS Lab</slot>
  </day>
  <day name="Tuesday">
    <slot time="09:30-10:30" room="B-201">Machine Learning</slot>
    <slot time="10:30-11:30" room="B-201">DAA</slot>
  </day>
</timetable>`,
  },
  {
    id: "xml-rss-feed",
    language: "xml",
    title: "Basic RSS Feed Sample",
    category: "Web & API",
    difficulty: "Medium",
    description: "Standard RSS 2.0 XML feed structure used by news readers.",
    hint: "Verify <rss version='2.0'> wraps <channel> and all <item> tags.",
    code: `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>VidyaSetu Updates</title>
    <description>Latest syllabus notes and lab programs</description>
    <item>
      <title>JNTUH R25 OS Notes Updated</title>
      <category>Operating Systems</category>
    </item>
    <item>
      <title>TS Class 10 SSC Mock Quiz Live</title>
      <category>School</category>
    </item>
  </channel>
</rss>`,
  },
  {
    id: "xml-invalid-practice",
    language: "xml",
    title: "Sample Invalid XML (Fix Me!)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Intentionally broken XML with a mismatched tag — click Validate to debug.",
    hint: "Notice </student> is missing and <name> closes with </title>!",
    code: `<?xml version="1.0" encoding="UTF-8"?>
<students>
  <student id="101">
    <name>Priya</title>
    <branch>ECE</branch>
</students>`,
  },

  // ================= JSON (5) =================
  {
    id: "json-student-profile",
    language: "json",
    title: "Student Profile JSON",
    category: "Web & API",
    difficulty: "Easy",
    description: "Nested JSON object with arrays, numbers, booleans, and null values.",
    hint: "All keys must be in double quotes and trailing commas are forbidden.",
    code: `{
  "userId": "vs_2501a0501",
  "fullName": "Ananya Sharma",
  "stream": "engineering",
  "regulation": "JNTUH-R25",
  "year": 2,
  "semester": 2,
  "cgpa": 9.15,
  "skills": ["C", "Java", "Python", "SQL"],
  "verified": true,
  "mentor": null
}`,
  },
  {
    id: "json-notes-api",
    language: "json",
    title: "REST API Notes Search Response",
    category: "Web & API",
    difficulty: "Easy",
    description: "Sample 3-tier waterfall search JSON response from VidyaSetu.",
    hint: "Try Minify and Pretty Print to inspect the payload structure.",
    code: `{
  "status": "success",
  "tier": "cache",
  "cache_hit": true,
  "total_results": 2,
  "results": [
    {
      "title": "Deadlocks & Banker's Algorithm",
      "subject": "Operating Systems",
      "unit": "Unit 3",
      "source_type": "verified_syllabus"
    },
    {
      "title": "CPU Scheduling Algorithms",
      "subject": "Operating Systems",
      "unit": "Unit 1",
      "source_type": "verified_syllabus"
    }
  ]
}`,
  },
  {
    id: "json-quiz-bank",
    language: "json",
    title: "Quiz Question Bank JSON",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Array of MCQ objects used by interactive quiz apps.",
    hint: "Ensure correctIndex is 0-based within the options array length.",
    code: `{
  "subject": "Data Structures",
  "questions": [
    {
      "id": "q1",
      "question": "Which traversal of a BST yields sorted output?",
      "options": ["Preorder", "Inorder", "Postorder", "Level-order"],
      "correctIndex": 1
    },
    {
      "id": "q2",
      "question": "Time complexity of Binary Search is?",
      "options": ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
      "correctIndex": 1
    }
  ]
}`,
  },
  {
    id: "json-course-structure",
    language: "json",
    title: "College Course Structure JSON",
    category: "DBMS / SQL",
    difficulty: "Easy",
    description: "B.Tech semester credit structure stored as clean JSON.",
    hint: "Check nested objects and array brackets match cleanly.",
    code: `{
  "university": "JNTUH",
  "regulation": "R25",
  "semester": "II-II",
  "branch": "CSE",
  "courses": [
    { "code": "CS402PC", "name": "Operating Systems", "credits": 3 },
    { "code": "CS403PC", "name": "Algorithm Design and Analysis", "credits": 3 },
    { "code": "CS404PC", "name": "Computer Networks", "credits": 3 },
    { "code": "CS405PC", "name": "Machine Learning", "credits": 3 }
  ]
}`,
  },
  {
    id: "json-broken-practice",
    language: "json",
    title: "Sample Broken JSON (Fix Me!)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Common syntax bugs (single quotes + trailing comma) to fix.",
    hint: "Replace single quotes with double quotes and remove the trailing comma after 9.0.",
    code: `{
  'name': "Kiran",
  "branch": "CSE",
  "cgpa": 9.0,
}`,
  },
];
