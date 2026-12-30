import type { PracticeProgram } from "../types";

export const SYSTEMS_PROGRAMS: PracticeProgram[] = [
  // ================= C (20 Core B.Tech PPS Lab Programs) =================
  {
    id: "c-hello",
    language: "c",
    title: "Hello World",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Minimal C program demonstrating stdio.h and main().",
    expectedOutput: "Hello, VidyaSetu!",
    hint: "Every C program begins execution in main() and returns 0 on success.",
    code: `#include <stdio.h>

int main() {
    printf("Hello, VidyaSetu!\\n");
    return 0;
}`,
  },
  {
    id: "c-even-odd-leap",
    language: "c",
    title: "Even/Odd & Leap Year",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Check parity of a number and whether a year is a leap year.",
    sampleStdin: "7 2024",
    expectedOutput: "7 is Odd\n2024 is a Leap Year",
    hint: "Leap year: divisible by 400 OR (divisible by 4 and not by 100).",
    code: `#include <stdio.h>

int main() {
    int n, year;
    scanf("%d %d", &n, &year);
    printf("%d is %s\\n", n, (n % 2 == 0) ? "Even" : "Odd");
    if ((year % 400 == 0) || (year % 4 == 0 && year % 100 != 0))
        printf("%d is a Leap Year\\n", year);
    else
        printf("%d is Not a Leap Year\\n", year);
    return 0;
}`,
  },
  {
    id: "c-factorial",
    language: "c",
    title: "Factorial (Loop + Recursion)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Compute n! both iteratively and recursively.",
    sampleStdin: "5",
    expectedOutput: "Loop Factorial: 120\nRecursive Factorial: 120",
    hint: "Base case for recursion is n <= 1 returning 1.",
    code: `#include <stdio.h>

long long factRec(int n) {
    if (n <= 1) return 1;
    return n * factRec(n - 1);
}

int main() {
    int n;
    scanf("%d", &n);
    long long factLoop = 1;
    for (int i = 2; i <= n; i++) factLoop *= i;
    printf("Loop Factorial: %lld\\n", factLoop);
    printf("Recursive Factorial: %lld\\n", factRec(n));
    return 0;
}`,
  },
  {
    id: "c-fibonacci",
    language: "c",
    title: "Fibonacci Series",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Print the first n Fibonacci terms.",
    sampleStdin: "7",
    expectedOutput: "0 1 1 2 3 5 8",
    hint: "Track previous two values a and b and shift forward each iteration.",
    code: `#include <stdio.h>

int main() {
    int n, a = 0, b = 1;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        printf("%d%s", a, (i == n - 1) ? "\\n" : " ");
        int next = a + b;
        a = b;
        b = next;
    }
    return 0;
}`,
  },
  {
    id: "c-prime",
    language: "c",
    title: "Prime Number Check",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Check primality in O(sqrt(n)) time.",
    sampleStdin: "29",
    expectedOutput: "29 is Prime",
    hint: "Loop divisors only up to i * i <= n.",
    code: `#include <stdio.h>

int main() {
    int n, isPrime = 1;
    scanf("%d", &n);
    if (n <= 1) isPrime = 0;
    for (int i = 2; i * i <= n; i++) {
        if (n % i == 0) { isPrime = 0; break; }
    }
    printf("%d is %s\\n", n, isPrime ? "Prime" : "Not Prime");
    return 0;
}`,
  },
  {
    id: "c-armstrong",
    language: "c",
    title: "Armstrong Number",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Verify whether an integer equals the sum of digits raised to digit count.",
    sampleStdin: "153",
    expectedOutput: "153 is Armstrong",
    hint: "Count digits first, then accumulate power of each digit.",
    code: `#include <stdio.h>
#include <math.h>

int main() {
    int n, temp, digits = 0;
    scanf("%d", &n);
    for (temp = n; temp > 0; temp /= 10) digits++;
    int sum = 0;
    for (temp = n; temp > 0; temp /= 10) {
        int d = temp % 10, p = 1;
        for (int i = 0; i < digits; i++) p *= d;
        sum += p;
    }
    printf("%d is %s\\n", n, (sum == n) ? "Armstrong" : "Not Armstrong");
    return 0;
}`,
  },
  {
    id: "c-palindrome",
    language: "c",
    title: "Palindrome Number & String",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Reverse an integer and compare characters from both ends of a string.",
    sampleStdin: "121 madam",
    expectedOutput: "121: Palindrome\nmadam: Palindrome",
    hint: "Use two pointers (l, r) for strings.",
    code: `#include <stdio.h>
#include <string.h>

int main() {
    int n, orig, rev = 0;
    char s[100];
    scanf("%d %99s", &n, s);
    orig = n;
    while (n > 0) { rev = rev * 10 + n % 10; n /= 10; }
    printf("%d: %s\\n", orig, (orig == rev) ? "Palindrome" : "Not Palindrome");

    int l = 0, r = (int)strlen(s) - 1, ok = 1;
    while (l < r) { if (s[l++] != s[r--]) { ok = 0; break; } }
    printf("%s: %s\\n", s, ok ? "Palindrome" : "Not Palindrome");
    return 0;
}`,
  },
  {
    id: "c-swap-pointers",
    language: "c",
    title: "Swap Two Numbers (Temp & Pointers)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Call-by-reference swap mutating caller variables via pointers.",
    sampleStdin: "10 25",
    expectedOutput: "Before: a=10 b=25\nAfter:  a=25 b=10",
    hint: "Pass &a and &b into swap(int *x, int *y).",
    code: `#include <stdio.h>

void swap(int *x, int *y) {
    int temp = *x;
    *x = *y;
    *y = temp;
}

int main() {
    int a, b;
    scanf("%d %d", &a, &b);
    printf("Before: a=%d b=%d\\n", a, b);
    swap(&a, &b);
    printf("After:  a=%d b=%d\\n", a, b);
    return 0;
}`,
  },
  {
    id: "c-largest-array",
    language: "c",
    title: "Largest in Array",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Find maximum element in a single O(n) pass.",
    sampleStdin: "5\n12 45 7 89 23",
    expectedOutput: "Largest = 89",
    hint: "Initialize max = arr[0] rather than 0 so negative arrays also work.",
    code: `#include <stdio.h>

int main() {
    int n;
    scanf("%d", &n);
    int arr[100];
    for (int i = 0; i < n; i++) scanf("%d", &arr[i]);
    int maxVal = arr[0];
    for (int i = 1; i < n; i++) if (arr[i] > maxVal) maxVal = arr[i];
    printf("Largest = %d\\n", maxVal);
    return 0;
}`,
  },
  {
    id: "c-linear-search",
    language: "c",
    title: "Linear Search",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Sequential scan returning 0-based index or -1 if absent.",
    sampleStdin: "5\n10 22 35 47 50\n35",
    expectedOutput: "Found at index 2",
    hint: "Break early as soon as arr[i] == key.",
    code: `#include <stdio.h>

int main() {
    int n, key, arr[100], found = -1;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) scanf("%d", &arr[i]);
    scanf("%d", &key);
    for (int i = 0; i < n; i++) {
        if (arr[i] == key) { found = i; break; }
    }
    if (found >= 0) printf("Found at index %d\\n", found);
    else printf("Not found\\n");
    return 0;
}`,
  },
  {
    id: "c-binary-search",
    language: "c",
    title: "Binary Search",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "O(log n) search on a sorted array.",
    sampleStdin: "6\n5 12 18 24 31 45\n24",
    expectedOutput: "Found at index 3",
    hint: "Use mid = low + (high - low) / 2 to avoid integer overflow.",
    code: `#include <stdio.h>

int main() {
    int n, key, arr[100];
    scanf("%d", &n);
    for (int i = 0; i < n; i++) scanf("%d", &arr[i]);
    scanf("%d", &key);
    int low = 0, high = n - 1, ans = -1;
    while (low <= high) {
        int mid = low + (high - low) / 2;
        if (arr[mid] == key) { ans = mid; break; }
        else if (arr[mid] < key) low = mid + 1;
        else high = mid - 1;
    }
    if (ans >= 0) printf("Found at index %d\\n", ans);
    else printf("Not found\\n");
    return 0;
}`,
  },
  {
    id: "c-bubble-sort",
    language: "c",
    title: "Bubble Sort",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Sort integers in ascending order using early-exit bubble sort.",
    sampleStdin: "5\n64 34 25 12 22",
    expectedOutput: "12 22 25 34 64",
    hint: "Track a swapped flag to stop early when already sorted.",
    code: `#include <stdio.h>

int main() {
    int n, arr[100];
    scanf("%d", &n);
    for (int i = 0; i < n; i++) scanf("%d", &arr[i]);
    for (int i = 0; i < n - 1; i++) {
        int swapped = 0;
        for (int j = 0; j < n - i - 1; j++) {
            if (arr[j] > arr[j + 1]) {
                int t = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = t;
                swapped = 1;
            }
        }
        if (!swapped) break;
    }
    for (int i = 0; i < n; i++) printf("%d%s", arr[i], i == n - 1 ? "\\n" : " ");
    return 0;
}`,
  },
  {
    id: "c-selection-sort",
    language: "c",
    title: "Selection Sort",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Repeatedly select minimum element and swap into sorted prefix.",
    sampleStdin: "5\n29 10 14 37 13",
    expectedOutput: "10 13 14 29 37",
    hint: "Selection sort performs at most n - 1 swaps.",
    code: `#include <stdio.h>

int main() {
    int n, arr[100];
    scanf("%d", &n);
    for (int i = 0; i < n; i++) scanf("%d", &arr[i]);
    for (int i = 0; i < n - 1; i++) {
        int minIdx = i;
        for (int j = i + 1; j < n; j++)
            if (arr[j] < arr[minIdx]) minIdx = j;
        int t = arr[i]; arr[i] = arr[minIdx]; arr[minIdx] = t;
    }
    for (int i = 0; i < n; i++) printf("%d%s", arr[i], i == n - 1 ? "\\n" : " ");
    return 0;
}`,
  },
  {
    id: "c-matrix-add",
    language: "c",
    title: "Matrix Addition",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Add two 2×2 matrices element-wise.",
    sampleStdin: "1 2 3 4\n5 6 7 8",
    expectedOutput: "6 8\n10 12",
    hint: "C[i][j] = A[i][j] + B[i][j].",
    code: `#include <stdio.h>

int main() {
    int A[2][2], B[2][2];
    for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) scanf("%d", &A[i][j]);
    for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) scanf("%d", &B[i][j]);
    for (int i = 0; i < 2; i++) {
        for (int j = 0; j < 2; j++) printf("%d%s", A[i][j] + B[i][j], j == 1 ? "\\n" : " ");
    }
    return 0;
}`,
  },
  {
    id: "c-matrix-mul",
    language: "c",
    title: "Matrix Multiplication",
    category: "Lab Basics",
    difficulty: "Medium",
    description: "Multiply two 2×2 matrices using the classic triple nested loop.",
    sampleStdin: "1 2 3 4\n5 6 7 8",
    expectedOutput: "19 22\n43 50",
    hint: "Initialize C[i][j] = 0 before accumulating A[i][k] * B[k][j].",
    code: `#include <stdio.h>

int main() {
    int A[2][2], B[2][2], C[2][2] = {0};
    for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) scanf("%d", &A[i][j]);
    for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) scanf("%d", &B[i][j]);
    for (int i = 0; i < 2; i++)
        for (int j = 0; j < 2; j++)
            for (int k = 0; k < 2; k++)
                C[i][j] += A[i][k] * B[k][j];
    for (int i = 0; i < 2; i++)
        printf("%d %d\\n", C[i][0], C[i][1]);
    return 0;
}`,
  },
  {
    id: "c-matrix-transpose",
    language: "c",
    title: "Matrix Transpose",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Swap rows and columns of an r×c matrix.",
    sampleStdin: "2 3\n1 2 3\n4 5 6",
    expectedOutput: "1 4\n2 5\n3 6",
    hint: "Print A[j][i] with outer loop j over columns.",
    code: `#include <stdio.h>

int main() {
    int r, c, A[10][10];
    scanf("%d %d", &r, &c);
    for (int i = 0; i < r; i++) for (int j = 0; j < c; j++) scanf("%d", &A[i][j]);
    for (int j = 0; j < c; j++) {
        for (int i = 0; i < r; i++) printf("%d%s", A[i][j], i == r - 1 ? "\\n" : " ");
    }
    return 0;
}`,
  },
  {
    id: "c-string-reverse",
    language: "c",
    title: "String Reverse (without strrev)",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "In-place string reversal without non-standard strrev().",
    sampleStdin: "VidyaSetu",
    expectedOutput: "uteSaydiV",
    hint: "Swap s[i] and s[len - 1 - i] for i < len / 2.",
    code: `#include <stdio.h>
#include <string.h>

int main() {
    char s[200];
    scanf("%199s", s);
    int len = (int)strlen(s);
    for (int i = 0; i < len / 2; i++) {
        char t = s[i]; s[i] = s[len - 1 - i]; s[len - 1 - i] = t;
    }
    printf("%s\\n", s);
    return 0;
}`,
  },
  {
    id: "c-vowels-consonants",
    language: "c",
    title: "Vowel & Consonant Counter",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Count English vowels and consonants in a string.",
    sampleStdin: "VidyaSetu",
    expectedOutput: "Vowels: 4, Consonants: 5",
    hint: "Convert each letter with tolower() before checking a/e/i/o/u.",
    code: `#include <stdio.h>
#include <ctype.h>

int main() {
    char s[200];
    scanf("%199s", s);
    int v = 0, c = 0;
    for (int i = 0; s[i]; i++) {
        char ch = (char)tolower((unsigned char)s[i]);
        if (ch >= 'a' && ch <= 'z') {
            if (ch=='a'||ch=='e'||ch=='i'||ch=='o'||ch=='u') v++;
            else c++;
        }
    }
    printf("Vowels: %d, Consonants: %d\\n", v, c);
    return 0;
}`,
  },
  {
    id: "c-struct-student",
    language: "c",
    title: "Student Structure Record (struct)",
    category: "OOP",
    difficulty: "Easy",
    description: "Store and print a student record using C struct.",
    sampleStdin: "101 Ananya 9.1",
    expectedOutput: "Roll: 101 | Name: Ananya | CGPA: 9.10",
    hint: "Define struct Student with roll, name[], and cgpa.",
    code: `#include <stdio.h>

struct Student {
    int roll;
    char name[50];
    float cgpa;
};

int main() {
    struct Student s;
    scanf("%d %49s %f", &s.roll, s.name, &s.cgpa);
    printf("Roll: %d | Name: %s | CGPA: %.2f\\n", s.roll, s.name, s.cgpa);
    return 0;
}`,
  },
  {
    id: "c-pointer-arithmetic",
    language: "c",
    title: "Pointer Arithmetic Demo",
    category: "Lab Basics",
    difficulty: "Medium",
    description: "Traverse an array using pointer increment *(p + i).",
    expectedOutput: "Sum = 150",
    hint: "p + i advances by i * sizeof(int) bytes automatically.",
    code: `#include <stdio.h>

int main() {
    int arr[] = {10, 20, 30, 40, 50};
    int *p = arr, sum = 0;
    for (int i = 0; i < 5; i++) {
        sum += *(p + i);
    }
    printf("Sum = %d\\n", sum);
    return 0;
}`,
  },
  {
    id: "c-switch-calculator",
    language: "c",
    title: "Menu-Driven Calculator (switch)",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Perform +, -, *, / selected by an operator character.",
    sampleStdin: "15 * 4",
    expectedOutput: "Result = 60.00",
    hint: "Use a space before %c in scanf(\"%lf %c %lf\") to skip whitespace.",
    code: `#include <stdio.h>

int main() {
    double a, b;
    char op;
    scanf("%lf %c %lf", &a, &op, &b);
    switch (op) {
        case '+': printf("Result = %.2f\\n", a + b); break;
        case '-': printf("Result = %.2f\\n", a - b); break;
        case '*': printf("Result = %.2f\\n", a * b); break;
        case '/':
            if (b == 0) printf("Division by zero error\\n");
            else printf("Result = %.2f\\n", a / b);
            break;
        default: printf("Invalid operator\\n");
    }
    return 0;
}`,
  },

  // ================= C++ (12) =================
  {
    id: "cpp-class-student",
    language: "cpp",
    title: "Basic Class & Object (Student)",
    category: "OOP",
    difficulty: "Easy",
    description: "Encapsulate student fields and display method in a C++ class.",
    expectedOutput: "Ananya (CSE) - CGPA: 9.2",
    hint: "Keep data members private and expose public methods.",
    code: `#include <iostream>
using namespace std;

class Student {
    string name, branch;
    double cgpa;
public:
    Student(string n, string b, double c) : name(n), branch(b), cgpa(c) {}
    void display() const {
        cout << name << " (" << branch << ") - CGPA: " << cgpa << "\\n";
    }
};

int main() {
    Student s("Ananya", "CSE", 9.2);
    s.display();
    return 0;
}`,
  },
  {
    id: "cpp-overloading",
    language: "cpp",
    title: "Constructor & Function Overloading",
    category: "OOP",
    difficulty: "Easy",
    description: "Compile-time polymorphism with overloaded add() functions.",
    expectedOutput: "5\n5.5",
    hint: "Overloaded functions differ in parameter count or types.",
    code: `#include <iostream>
using namespace std;

int add(int a, int b) { return a + b; }
double add(double a, double b) { return a + b; }

int main() {
    cout << add(2, 3) << "\\n";
    cout << add(2.2, 3.3) << "\\n";
    return 0;
}`,
  },
  {
    id: "cpp-inheritance",
    language: "cpp",
    title: "Single / Multilevel Inheritance",
    category: "OOP",
    difficulty: "Easy",
    description: "Person -> Student -> Scholar multilevel inheritance chain.",
    expectedOutput: "Person: Kiran | Roll: 42 | Track: GATE",
    hint: "Public inheritance preserves base public methods in derived classes.",
    code: `#include <iostream>
using namespace std;

class Person { public: string name = "Kiran"; };
class Student : public Person { public: int roll = 42; };
class Scholar : public Student { public: string track = "GATE"; };

int main() {
    Scholar s;
    cout << "Person: " << s.name << " | Roll: " << s.roll << " | Track: " << s.track << "\\n";
    return 0;
}`,
  },
  {
    id: "cpp-virtual-poly",
    language: "cpp",
    title: "Virtual Functions / Polymorphism",
    category: "OOP",
    difficulty: "Medium",
    description: "Runtime dispatch through base class pointer using virtual keyword.",
    expectedOutput: "Drawing Circle",
    hint: "Always add a virtual destructor to polymorphic base classes.",
    code: `#include <iostream>
using namespace std;

class Shape {
public:
    virtual void draw() const { cout << "Drawing Shape\\n"; }
    virtual ~Shape() = default;
};

class Circle : public Shape {
public:
    void draw() const override { cout << "Drawing Circle\\n"; }
};

int main() {
    Circle c;
    Shape* ptr = &c;
    ptr->draw();
    return 0;
}`,
  },
  {
    id: "cpp-stl-vector-map",
    language: "cpp",
    title: "Vector & Map Basics (STL)",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Count frequency of integers using std::map and std::vector.",
    expectedOutput: "1: 2\n2: 3\n3: 1",
    hint: "Map keys stay automatically sorted in ascending order.",
    code: `#include <iostream>
#include <vector>
#include <map>
using namespace std;

int main() {
    vector<int> nums = {2, 1, 2, 3, 1, 2};
    map<int, int> freq;
    for (int x : nums) freq[x]++;
    for (auto &kv : freq) cout << kv.first << ": " << kv.second << "\\n";
    return 0;
}`,
  },
  {
    id: "cpp-stack-array",
    language: "cpp",
    title: "Stack Using Array",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Fixed-capacity LIFO stack supporting push, pop, and top.",
    expectedOutput: "Top: 30\nPopped: 30\nTop: 20",
    hint: "Check top == MAX - 1 for overflow and top == -1 for underflow.",
    code: `#include <iostream>
using namespace std;

class Stack {
    int arr[10], top = -1;
public:
    void push(int x) { if (top < 9) arr[++top] = x; }
    int pop() { return top >= 0 ? arr[top--] : -1; }
    int peek() const { return top >= 0 ? arr[top] : -1; }
};

int main() {
    Stack st;
    st.push(10); st.push(20); st.push(30);
    cout << "Top: " << st.peek() << "\\n";
    cout << "Popped: " << st.pop() << "\\n";
    cout << "Top: " << st.peek() << "\\n";
    return 0;
}`,
  },
  {
    id: "cpp-queue-array",
    language: "cpp",
    title: "Queue Using Array",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Circular FIFO queue supporting enqueue and dequeue.",
    expectedOutput: "Front: 10\nFront after dequeue: 20",
    hint: "Use modulo arithmetic (idx + 1) % CAP to reuse freed slots.",
    code: `#include <iostream>
using namespace std;

class Queue {
    int arr[5], f = 0, r = 0, sz = 0;
public:
    void push(int x) { if (sz < 5) { arr[r] = x; r = (r + 1) % 5; sz++; } }
    void pop() { if (sz > 0) { f = (f + 1) % 5; sz--; } }
    int front() const { return sz > 0 ? arr[f] : -1; }
};

int main() {
    Queue q;
    q.push(10); q.push(20); q.push(30);
    cout << "Front: " << q.front() << "\\n";
    q.pop();
    cout << "Front after dequeue: " << q.front() << "\\n";
    return 0;
}`,
  },
  {
    id: "cpp-linked-list",
    language: "cpp",
    title: "Linked List Insertion & Traversal",
    category: "DSA & Algorithms",
    difficulty: "Medium",
    description: "Build a singly linked list and print all node values.",
    expectedOutput: "10 -> 20 -> 30 -> NULL",
    hint: "Insert at head in O(1) or walk to tail for append.",
    code: `#include <iostream>
using namespace std;

struct Node {
    int data;
    Node* next;
    Node(int v, Node* n = nullptr) : data(v), next(n) {}
};

int main() {
    Node* head = new Node(30);
    head = new Node(20, head);
    head = new Node(10, head);
    for (Node* cur = head; cur; cur = cur->next)
        cout << cur->data << " -> ";
    cout << "NULL\\n";
    return 0;
}`,
  },
  {
    id: "cpp-two-sum",
    language: "cpp",
    title: "Two Sum (Hash Map O(n))",
    category: "Placement Prep",
    difficulty: "Easy",
    description: "Find indices of two numbers summing to target using unordered_map.",
    expectedOutput: "0 1",
    hint: "Check if (target - nums[i]) already exists in the map.",
    code: `#include <iostream>
#include <vector>
#include <unordered_map>
using namespace std;

int main() {
    vector<int> nums = {2, 7, 11, 15};
    int target = 9;
    unordered_map<int, int> seen;
    for (int i = 0; i < (int)nums.size(); i++) {
        int need = target - nums[i];
        if (seen.count(need)) {
            cout << seen[need] << " " << i << "\\n";
            return 0;
        }
        seen[nums[i]] = i;
    }
    return 0;
}`,
  },
  {
    id: "cpp-valid-parens",
    language: "cpp",
    title: "Valid Parentheses",
    category: "Placement Prep",
    difficulty: "Medium",
    description: "Validate balanced (), {}, [] brackets using a stack.",
    sampleStdin: "{[()]}",
    expectedOutput: "Valid",
    hint: "Push openers; on closer check stack non-empty and top matches.",
    code: `#include <iostream>
#include <stack>
using namespace std;

int main() {
    string s;
    cin >> s;
    stack<char> st;
    bool ok = true;
    for (char c : s) {
        if (c == '(' || c == '{' || c == '[') st.push(c);
        else {
            if (st.empty()) { ok = false; break; }
            char t = st.top(); st.pop();
            if ((c == ')' && t != '(') || (c == '}' && t != '{') || (c == ']' && t != '[')) { ok = false; break; }
        }
    }
    cout << (ok && st.empty() ? "Valid" : "Invalid") << "\\n";
    return 0;
}`,
  },
  {
    id: "cpp-binary-search",
    language: "cpp",
    title: "Binary Search (Recursive)",
    category: "DSA & Algorithms",
    difficulty: "Easy",
    description: "Recursive O(log n) binary search on sorted std::vector.",
    expectedOutput: "Index: 3",
    hint: "Base case: return -1 when low > high.",
    code: `#include <iostream>
#include <vector>
using namespace std;

int bs(const vector<int>& a, int l, int r, int key) {
    if (l > r) return -1;
    int m = l + (r - l) / 2;
    if (a[m] == key) return m;
    return a[m] < key ? bs(a, m + 1, r, key) : bs(a, l, m - 1, key);
}

int main() {
    vector<int> a = {3, 9, 15, 22, 30, 48};
    cout << "Index: " << bs(a, 0, (int)a.size() - 1, 22) << "\\n";
    return 0;
}`,
  },
  {
    id: "cpp-star-diamond",
    language: "cpp",
    title: "Star Pyramid & Diamond Pattern",
    category: "Lab Basics",
    difficulty: "Easy",
    description: "Symmetric star diamond using nested loops.",
    sampleStdin: "3",
    expectedOutput: "  *\n ***\n*****\n ***\n  *",
    hint: "Print (n - row) spaces followed by (2 * row - 1) stars.",
    code: `#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++) cout << string(n - i, ' ') << string(2 * i - 1, '*') << "\\n";
    for (int i = n - 1; i >= 1; i--) cout << string(n - i, ' ') << string(2 * i - 1, '*') << "\\n";
    return 0;
}`,
  },

  // ================= BASH / SHELL SCRIPT (8) =================
  {
    id: "sh-hello-input",
    language: "bash",
    title: "Hello & Read User Input",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Read a student name from stdin and greet them.",
    sampleStdin: "Ananya",
    expectedOutput: "Hello, Ananya! Welcome to Linux Shell Lab.",
    hint: "Use read -r name to safely read input without backslash escaping.",
    code: `#!/usr/bin/env bash
read -r name
echo "Hello, $name! Welcome to Linux Shell Lab."`,
  },
  {
    id: "sh-even-odd-max",
    language: "bash",
    title: "Even/Odd & Greatest of 3 Numbers",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Arithmetic comparisons using $(( )) and [ ] tests.",
    sampleStdin: "12 29 7",
    expectedOutput: "12 is Even\nGreatest = 29",
    hint: "Use -gt / -eq for numeric comparisons in Bash.",
    code: `#!/usr/bin/env bash
read -r a b c
if (( a % 2 == 0 )); then echo "$a is Even"; else echo "$a is Odd"; fi
max=$a
(( b > max )) && max=$b
(( c > max )) && max=$c
echo "Greatest = $max"`,
  },
  {
    id: "sh-factorial-fib",
    language: "bash",
    title: "Factorial & Fibonacci in Shell",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Loop-based factorial and Fibonacci series in Bash.",
    sampleStdin: "5",
    expectedOutput: "Factorial: 120\nFibonacci: 0 1 1 2 3",
    hint: "Use arithmetic expansion $(( ... )).",
    code: `#!/usr/bin/env bash
read -r n
f=1
for ((i=2; i<=n; i++)); do f=$((f * i)); done
echo "Factorial: $f"
a=0; b=1; out=""
for ((i=0; i<n; i++)); do
  out="$out $a"
  next=$((a + b)); a=$b; b=$next
done
echo "Fibonacci:${"${out}"}"`,
  },
  {
    id: "sh-calc-case",
    language: "bash",
    title: "Menu-Driven Calculator (case)",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Switch on arithmetic operator using Bash case statement.",
    sampleStdin: "20 / 4",
    expectedOutput: "Result = 5",
    hint: "Remember to escape '*' or quote it inside case patterns.",
    code: `#!/usr/bin/env bash
read -r a op b
case "$op" in
  +) echo "Result = $((a + b))" ;;
  -) echo "Result = $((a - b))" ;;
  '*') echo "Result = $((a * b))" ;;
  /) if (( b == 0 )); then echo "Division by zero"; else echo "Result = $((a / b))"; fi ;;
  *) echo "Invalid operator" ;;
esac`,
  },
  {
    id: "sh-table-pattern",
    language: "bash",
    title: "Multiplication Table",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Print multiplication table 1..5 for a given number.",
    sampleStdin: "7",
    expectedOutput: "7 x 1 = 7\n7 x 2 = 14\n7 x 3 = 21\n7 x 4 = 28\n7 x 5 = 35",
    hint: "Use seq 1 5 or a C-style for loop.",
    code: `#!/usr/bin/env bash
read -r n
for i in {1..5}; do
  echo "$n x $i = $((n * i))"
done`,
  },
  {
    id: "sh-str-palindrome",
    language: "bash",
    title: "String Length & Palindrome Check",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Compute length with ${#s} and reverse using rev.",
    sampleStdin: "level",
    expectedOutput: "Length: 5\nlevel is Palindrome",
    hint: "Use rev if available or build reversed string with substring slicing.",
    code: `#!/usr/bin/env bash
read -r s
echo "Length: ${"${#s}"}"
rev_s=""
for ((i=${"${#s}"}-1; i>=0; i--)); do rev_s+="${"${s:i:1}"}"; done
if [[ "$s" == "$rev_s" ]]; then echo "$s is Palindrome"; else echo "$s is Not Palindrome"; fi`,
  },
  {
    id: "sh-prime",
    language: "bash",
    title: "Check Prime Number",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Test primality with Bash arithmetic loops.",
    sampleStdin: "17",
    expectedOutput: "17 is Prime",
    hint: "Handle n <= 1 explicitly before looping divisors.",
    code: `#!/usr/bin/env bash
read -r n
prime=1
(( n <= 1 )) && prime=0
for ((i=2; i*i<=n; i++)); do
  if (( n % i == 0 )); then prime=0; break; fi
done
(( prime == 1 )) && echo "$n is Prime" || echo "$n is Not Prime"`,
  },
  {
    id: "sh-file-check",
    language: "bash",
    title: "Backup / File-Check Template",
    category: "OS & Shell",
    difficulty: "Easy",
    description: "Safe shell template verifying file existence before backup.",
    sampleStdin: "notes.txt",
    hint: "Always quote variables \"$file\" to handle spaces in paths.",
    code: `#!/usr/bin/env bash
read -r file
if [[ -f "$file" ]]; then
  echo "File exists: $file (ready to back up)"
else
  echo "File not found in sandbox: $file"
fi`,
  },
];
