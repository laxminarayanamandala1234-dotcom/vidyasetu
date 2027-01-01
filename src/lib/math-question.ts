const MATH_KEYWORDS =
  /\b(math(?:ematics)?|numerical|arithmetic|calculate|compute|solve|evaluate|simplify|factor|expand|add|subtract|multiply|divide|sum|difference|product|quotient|differentiate|derivative|integrate|integral|equation|inequality|matrix|matrices|determinant|eigenvalue|probability|permutation|combination|ratio|percentage|percent|average|mean|median|mode|area|perimeter|volume|interest|profit|loss|speed|distance|rate|trigonometry|logarithm|limit|series|sequence)\b/i;

const MATH_SYMBOLS = /\\(?:frac|sqrt|int|sum|prod|lim|begin|pi|theta|alpha|beta)\b|[=<>±×÷√∫∑π%+\-]/i;
const ARITHMETIC_EXPRESSION = /\d\s*(?:[+\-−×*÷/%^=<>]|\/)\s*\d/;
const NUMERICAL_WORD_PROBLEM = /\b(?:how many|how much|find|what is|what will|at what|if .* then)\b.{0,180}\d/i;

export function isLikelyMathQuestion(text: string): boolean {
  return MATH_KEYWORDS.test(text) || MATH_SYMBOLS.test(text) ||
    ARITHMETIC_EXPRESSION.test(text) || NUMERICAL_WORD_PROBLEM.test(text);
}
