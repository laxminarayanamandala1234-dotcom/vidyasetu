import type { DiagramEdge, DiagramNode, TopicProgram } from "@/lib/types";

export interface TopicKnowledgeEntry {
  domainTag: string;
  definition: string;
  formulaOrSyntax: string;
  keyPoints: string[];
  sections: { heading: string; points: string[] }[];
  workedExample: string;
  commonMistakes: string[];
  examTip: string;
  diagramNodes?: DiagramNode[];
  diagramEdges?: DiagramEdge[];
  program?: TopicProgram;
}

interface KnowledgeRule {
  pattern: RegExp;
  subtopics: (title: string) => string[];
  build: (title: string, subjectName: string, subtopics: string[]) => TopicKnowledgeEntry;
}

const RULES: KnowledgeRule[] = [
  // ================= MATHEMATICS =================
  {
    pattern: /matric|determinant|eigen|cayley|rank|echelon|linear equation|system of linear/i,
    subtopics: (t) => [
      `Matrix Operations, Determinant & Rank in ${t}`,
      "Row-Echelon Form, Consistency (Ax = b) & Cramer's / Gauss-Jordan Method",
      "Characteristic Equation |A - λI| = 0, Eigenvalues & Applications",
    ],
    build: (title, subjectName, subtopics) => ({
      domainTag: "Linear Algebra & Matrices",
      definition: `${title} deals with rectangular arrays of numbers, linear transformations, system consistency (rank(A) = rank([A|B])), and spectral properties (eigenvalues λ and eigenvectors X satisfying AX = λX).`,
      formulaOrSyntax: "|A - λI| = 0;  Sum of eigenvalues = trace(A);  Product of eigenvalues = |A|",
      keyPoints: [
        "Elementary row operations preserve matrix rank and solution sets of linear systems Ax = b.",
        "System Ax = b is consistent iff rank(A) = rank([A|B]); unique solution when rank = n (number of unknowns).",
        "Cayley-Hamilton Theorem: Every square matrix satisfies its own characteristic equation, enabling A⁻¹ and Aⁿ computation.",
        "For symmetric matrices, eigenvalues are real and eigenvectors corresponding to distinct eigenvalues are orthogonal.",
      ],
      sections: [
        {
          heading: `1. Core Concepts in ${subtopics[0] || title}`,
          points: [
            "Row-echelon reduction uses pivot scaling and elimination below pivots to determine rank directly from non-zero rows.",
            "Homogeneous system Ax = 0 always has the trivial solution x = 0; non-trivial solutions exist iff rank(A) < n.",
          ],
        },
        {
          heading: "2. Eigenvalues, Diagonalization & Exam Techniques",
          points: [
            "Form |A - λI| = 0, solve for characteristic roots λ₁, λ₂, λ₃, then solve (A - λI)X = 0 for each eigenvector.",
            "Diagonalization: P⁻¹AP = D where columns of modal matrix P are linearly independent eigenvectors.",
          ],
        },
      ],
      workedExample:
        "For A = [[2, 1], [1, 2]], |A - λI| = (2 - λ)² - 1 = 0 gives eigenvalues λ = 3, 1. Check: trace(A) = 2 + 2 = 3 + 1 and |A| = 3 × 1 = 3.",
      commonMistakes: [
        "Using column operations alongside row operations while solving Ax = b (column swaps change variable ordering).",
        "Forgetting to include the identity matrix I on the constant term when substituting A into its characteristic polynomial.",
      ],
      examTip: `Always verify computed eigenvalues in ${subjectName} using trace(A) = Σλᵢ and det(A) = Πλᵢ before moving to eigenvectors.`,
    }),
  },
  {
    pattern: /trigon|height|distance|hyperbolic|inverse trig/i,
    subtopics: () => [
      "Fundamental Trigonometric Ratios, Standard Angles & Identities",
      "Compound, Multiple & Sub-Multiple Angle Transformations",
      "Heights & Distances / Trigonometric Equations & General Solutions",
    ],
    build: (title, _subjectName, subtopics) => ({
      domainTag: "Trigonometry & Identities",
      definition: `${title} relates angles and side ratios of right triangles and unit-circle functions (sin, cos, tan, cosec, sec, cot) along with their inverse and periodic properties.`,
      formulaOrSyntax: "sin²θ + cos²θ = 1;  1 + tan²θ = sec²θ;  sin(A ± B) = sinA cosB ± cosA sinB",
      keyPoints: [
        "Pythagorean identities: sin²θ + cos²θ = 1, sec²θ - tan²θ = 1, cosec²θ - cot²θ = 1.",
        "General solutions: sin θ = sin α ⇒ θ = nπ + (-1)ⁿα; cos θ = cos α ⇒ θ = 2nπ ± α; tan θ = tan α ⇒ θ = nπ + α.",
        "In heights & distances, angle of elevation (looking up) equals angle of depression (looking down) by alternate interior angles.",
        "Principal value branches restrict domain of inverse trig functions so sin⁻¹x ∈ [-π/2, π/2] and cos⁻¹x ∈ [0, π].",
      ],
      sections: [
        {
          heading: `1. ${subtopics[0]}`,
          points: [
            "ASTC Quadrant Rule: All positive in Q1, Sin/Cosec in Q2, Tan/Cot in Q3, Cos/Sec in Q4.",
            "Standard values at 0°, 30°, 45°, 60°, 90° anchor both algebraic simplification and height/distance numericals.",
          ],
        },
        {
          heading: `2. ${subtopics[1]} & ${subtopics[2]}`,
          points: [
            "Product-to-sum and sum-to-product rules convert products like 2 sinA cosB into sin(A+B) + sin(A-B).",
            "Draw a neat right-triangle diagram first for elevation/depression problems before substituting tan θ = Opposite / Adjacent.",
          ],
        },
      ],
      workedExample:
        "From a point 20 m away from a tower base, if angle of elevation is 60°, height h = 20 × tan 60° = 20√3 ≈ 34.64 m.",
      commonMistakes: [
        "Confusing angle of elevation with angle from the vertical.",
        "Dropping ± signs or principal range checks when solving inverse trigonometric equations.",
      ],
      examTip: "Convert sec/cosec/tan/cot expressions into sin θ and cos θ whenever an identity proof gets stuck.",
    }),
  },
  {
    pattern: /quadratic|polynomial|algebra|linear equation|progression|binomial|partial fraction|complex number|de moivre|theory of equations|permutation|combination/i,
    subtopics: (t) => [
      `Standard Form, Definitions & Core Theorems in ${t}`,
      "Roots, Coefficients & Algebraic Identities / Expansions",
      "Word Problems, Discriminant Analysis & Exam Applications",
    ],
    build: (title, _subjectName, subtopics) => ({
      domainTag: "Algebra & Equations",
      definition: `${title} studies algebraic expressions, roots of polynomial equations, complex/combinatorial structures, and closed-form summation or expansion formulas.`,
      formulaOrSyntax: "x = (-b ± √(b² - 4ac)) / 2a;  α + β = -b/a,  αβ = c/a;  Tₙ = a + (n-1)d",
      keyPoints: [
        "Discriminant Δ = b² - 4ac determines root nature: Δ > 0 (real & distinct), Δ = 0 (real & equal), Δ < 0 (complex conjugates).",
        "Vieta's relations link roots to coefficients without solving explicitly: sum = -b/a, product = c/a.",
        "Arithmetic Progression (AP): Tₙ = a + (n-1)d and Sₙ = (n/2)[2a + (n-1)d]; Geometric Progression (GP): Tₙ = arⁿ⁻¹.",
        "De Moivre's Theorem: (cos θ + i sin θ)ⁿ = cos nθ + i sin nθ; Binomial general term: Tᵣ₊₁ = ⁿCᵣ xⁿ⁻ʳ yʳ.",
      ],
      sections: [
        {
          heading: `1. ${subtopics[0]}`,
          points: [
            "Factor Theorem: (x - a) is a factor of polynomial P(x) iff P(a) = 0.",
            "For complex numbers z = x + iy, modulus |z| = √(x² + y²) and conjugate z̄ = x - iy satisfy z·z̄ = |z|².",
          ],
        },
        {
          heading: `2. ${subtopics[1]} & ${subtopics[2]}`,
          points: [
            "Combinatorics: Permutations ⁿPᵣ = n!/(n-r)! count ordered arrangements; Combinations ⁿCᵣ = n!/[r!(n-r)!] count selections.",
            "Always check domain restrictions (denominator ≠ 0, real root constraints) after solving rational or radical equations.",
          ],
        },
      ],
      workedExample:
        "For x² - 5x + 6 = 0: Δ = (-5)² - 4(1)(6) = 1 > 0. Roots are (5 ± 1)/2 = 3 and 2. Sum = 5 = -(-5)/1 and Product = 6 = 6/1.",
      commonMistakes: [
        "Forgetting the sign flip in α + β = -b/a.",
        "Counting order twice in combination problems instead of dividing by r!.",
      ],
      examTip: "Write Vieta's relations (α+β, αβ) or discriminant Δ clearly at the top of algebra proofs to secure step marks.",
    }),
  },
  {
    pattern: /calculus|limit|continuity|differenti|integr|taylor|rolle|lagrange|jacobian|mean value|maxima|minima|beta|gamma/i,
    subtopics: () => [
      "Limits, Continuity & Indeterminate Forms (0/0, ∞/∞)",
      "Differentiation Rules, Mean Value Theorems & Extrema",
      "Integration Techniques, Definite Integrals & Applications",
    ],
    build: (title) => ({
      domainTag: "Differential & Integral Calculus",
      definition: `${title} analyzes rates of change (derivatives), local extrema, series approximations (Taylor/Maclaurin), and accumulation (definite and multiple integrals).`,
      formulaOrSyntax: "f'(x) = lim(h→0) [f(x+h)-f(x)]/h;  ∫[a..b] f(x)dx = ∫[a..b] f(a+b-x)dx (King's Rule)",
      keyPoints: [
        "Continuity at x = c requires lim(x→c⁻) f(x) = lim(x→c⁺) f(x) = f(c).",
        "First/Second Derivative Test: f'(c) = 0 gives critical points; f''(c) < 0 implies local maximum, f''(c) > 0 implies local minimum.",
        "Mean Value Theorems (Rolle's & Lagrange's) guarantee a point c ∈ (a,b) where f'(c) = [f(b)-f(a)]/(b-a).",
        "King's Rule for definite integrals: I = ∫[a..b] f(x)dx = ∫[a..b] f(a+b-x)dx often cancels denominators when added to I.",
      ],
      sections: [
        {
          heading: "1. Limits, Continuity & Derivatives",
          points: [
            "L'Hôpital's Rule applies strictly to 0/0 or ∞/∞ indeterminate forms by differentiating numerator and denominator separately.",
            "Jacobian J = ∂(u,v)/∂(x,y) checks functional dependence (J = 0) and scales area/volume elements in polar/spherical integrals.",
          ],
        },
        {
          heading: "2. Integration & Boundary Applications",
          points: [
            "Standard methods: substitution, integration by parts (ILATE rule), and partial fractions.",
            "In double integrals, sketch the region R carefully before reversing the order of integration (dx dy ↔ dy dx).",
          ],
        },
      ],
      workedExample:
        "Evaluate I = ∫[0..π/2] sin²x / (sin²x + cos²x) dx: By King's Rule, replacing x with π/2 - x swaps sin x and cos x, so 2I = ∫[0..π/2] 1 dx = π/2 ⇒ I = π/4.",
      commonMistakes: [
        "Applying L'Hôpital's Rule without verifying 0/0 or ∞/∞ first.",
        "Forgetting to update integration limits when performing u-substitution or coordinate transformation.",
      ],
      examTip: "For definite integrals on symmetric intervals [-a, a], check even/odd parity first to eliminate odd terms instantly.",
    }),
  },
  {
    pattern: /circle|parabola|ellipse|hyperbola|straight line|locus|coordinate|plane|vector|3d|geometry|triangle|quadrilateral|mensuration|area|volume|perimeter/i,
    subtopics: (t) => [
      `Standard Equations, Theorems & Properties in ${t}`,
      "Slope, Distance, Tangents, Normals & Angle Relations",
      "Surface Area, Volume & Coordinate Proof Problems",
    ],
    build: (title) => ({
      domainTag: "Geometry, Mensuration & Vector Coordinate Systems",
      definition: `${title} establishes spatial and algebraic relations for lines, curves (conics), triangles, 3D planes, vectors, and geometric measurements.`,
      formulaOrSyntax: "d = √[(x₂-x₁)² + (y₂-y₁)²];  Circle: (x-h)² + (y-k)² = r²;  a·b = |a||b|cosθ",
      keyPoints: [
        "Distance from point (x₁, y₁) to line Ax + By + C = 0 is |Ax₁ + By₁ + C| / √(A² + B²).",
        "Conic eccentricity e: e = 0 (Circle), e = 1 (Parabola), 0 < e < 1 (Ellipse), e > 1 (Hyperbola).",
        "Dot product a·b = 0 tests perpendicularity; Cross product |a × b| gives parallelogram area and normal vector.",
        "Triangle similarity (AA, SAS, SSS) preserves angles and keeps corresponding side ratios equal; Pythagoras: c² = a² + b².",
      ],
      sections: [
        {
          heading: "1. Coordinate & Conic Formulations",
          points: [
            "Slope-intercept y = mx + c and point-slope y - y₁ = m(x - x₁); perpendicular lines satisfy m₁·m₂ = -1.",
            "Tangent to standard conic at (x₁, y₁) uses T = 0 substitution (x² → xx₁, y² → yy₁, 2x → x + x₁).",
          ],
        },
        {
          heading: "2. Mensuration & Vector Geometry",
          points: [
            "Right circular cylinder V = πr²h, Cone V = (1/3)πr²h, Sphere V = (4/3)πr³ and TSA = 4πr².",
            "Scalar triple product [a b c] = a·(b × c) equals 0 iff vectors a, b, c are coplanar.",
          ],
        },
      ],
      workedExample:
        "Find the center and radius of x² + y² - 6x + 4y - 12 = 0: Center (-g, -f) = (3, -2), Radius r = √(3² + (-2)² - (-12)) = √25 = 5 units.",
      commonMistakes: [
        "Forgetting to divide by the coefficient of x² and y² before reading g, f, c of a circle.",
        "Mixing up slant height l = √(r² + h²) with vertical height h in cone Curved Surface Area (πrl).",
      ],
      examTip: "Always sketch a neat labeled coordinate diagram or solid figure showing radius, height, and perpendicular distances.",
    }),
  },
  {
    pattern: /probab|statist|random variable|dispersion|mean|median|mode|bayes|fraction|decimal|ratio|proportion|integer|number|exponent|percent|set|relation|function|induction/i,
    subtopics: (t) => [
      `Core Definitions, Laws & Representations in ${t}`,
      "Step-by-Step Computational Formulas & Properties",
      "Applied Word Problems & Data Interpretation",
    ],
    build: (title) => ({
      domainTag: "Number Systems, Statistics & Probability",
      definition: `${title} covers quantitative number properties, set-theoretic relations, descriptive statistics (central tendency & dispersion), and probability distributions.`,
      formulaOrSyntax: "P(A|B) = P(A∩B)/P(B);  Mean x̄ = Σfᵢxᵢ / Σfᵢ;  Variance σ² = E(X²) - [E(X)]²",
      keyPoints: [
        "Fundamental probability axioms: 0 ≤ P(E) ≤ 1, P(S) = 1, and P(A ∪ B) = P(A) + P(B) - P(A ∩ B).",
        "Bayes' Theorem updates prior probability P(Aᵢ) given evidence B: P(Aᵢ|B) = P(Aᵢ)P(B|Aᵢ) / ΣP(Aⱼ)P(B|Aⱼ).",
        "Empirical relation in skewed data: Mode ≈ 3 Median - 2 Mean.",
        "Euclid's Division Lemma: a = bq + r (0 ≤ r < b); HCF(a,b) × LCM(a,b) = a × b for two integers.",
      ],
      sections: [
        {
          heading: "1. Core Rules & Theorems",
          points: [
            "For independent events A and B, P(A ∩ B) = P(A)·P(B); for mutually exclusive events, P(A ∩ B) = 0.",
            "Fractions/Ratios: a/b + c/d = (ad + bc)/bd; a:b :: c:d implies product of extremes (ad) = product of means (bc).",
          ],
        },
        {
          heading: "2. Tabular Computations & Distributions",
          points: [
            "Binomial distribution B(n, p): P(X = k) = ⁿCₖ pᵏ (1-p)ⁿ⁻ᵏ with Mean = np and Variance = npq.",
            "Always organize frequency tables with class midpoints xᵢ, fᵢ, and cumulative frequencies before computing median/mode.",
          ],
        },
      ],
      workedExample:
        "If two fair dice are thrown, sample space n(S) = 36. Sum = 7 occurs in {(1,6),(2,5),(3,4),(4,3),(5,2),(6,1)} = 6 ways ⇒ P(sum=7) = 6/36 = 1/6.",
      commonMistakes: [
        "Confusing mutually exclusive events (cannot happen together) with independent events.",
        "Forgetting to arrange data in ascending order before finding the median.",
      ],
      examTip: "Double-check that all probabilities in a distribution sum to 1 (ΣP(X=xᵢ) = 1).",
    }),
  },

  // ================= PHYSICS & PHYSICAL SCIENCE =================
  {
    pattern: /motion|kinematic|newton|force|law|momentum|work|energy|power|gravitation|rotation|oscillation|wave|sound|floating|machine|lever/i,
    subtopics: (t) => [
      `Physical Laws, Definitions & Vector Formulation in ${t}`,
      "Derivations, Free-Body Diagrams & Conservation Principles",
      "SI Units, Numericals & Graph Interpretation",
    ],
    build: (title) => ({
      domainTag: "Classical Mechanics, Gravitation & Waves",
      definition: `${title} describes motion, forces, momentum/energy conservation, rotational dynamics, and periodic wave propagation with strict SI units.`,
      formulaOrSyntax: "v = u + at;  s = ut + ½at²;  v² - u² = 2as;  F = dp/dt = ma;  KE = ½mv²",
      keyPoints: [
        "Newton's Second Law: Net external force F = dp/dt; when F_ext = 0, total linear momentum Σp is conserved.",
        "Projectile motion: Range R = u² sin(2θ)/g, Max Height H = u² sin²θ/(2g), Time of Flight T = 2u sinθ/g.",
        "Work-Energy Theorem: Net work done W_net = ΔKE = ½mv² - ½mu²; mechanical energy (KE + PE) is conserved for conservative forces.",
        "Wave relation v = fλ; gravitational escape velocity vₑ = √(2GM/R) = √(2gR) ≈ 11.2 km/s on Earth.",
      ],
      sections: [
        {
          heading: "1. Fundamental Equations & Free-Body Analysis",
          points: [
            "Resolve forces along mutually perpendicular axes (e.g., along and perpendicular to an inclined plane: mg sinθ and mg cosθ).",
            "Rotational analogues: τ = Iα, L = Iω, KE_rot = ½Iω²; Parallel Axis Theorem: I = I_cm + Md².",
          ],
        },
        {
          heading: "2. Oscillations, Waves & Numerical Strategy",
          points: [
            "Simple Harmonic Motion (SHM): restoring force F = -kx ⇒ acceleration a = -ω²x and time period T = 2π√(m/k).",
            "Convert all values to SI units (m, kg, s) before substituting into kinematic or gravitation formulas.",
          ],
        },
      ],
      workedExample:
        "A ball thrown at u = 20 m/s at θ = 30° (g = 10 m/s²): Time of flight T = 2(20)sin30°/10 = 2 s; Max height H = (400 × 0.25)/20 = 5 m.",
      commonMistakes: [
        "Forgetting to take components of velocity/acceleration along x and y axes independently in 2D projectile motion.",
        "Mixing up mass (kg, scalar) and weight (mg in Newtons, vector).",
      ],
      examTip: "Draw a clean Free-Body Diagram (FBD) with arrow directions and units before writing F = ma.",
    }),
  },
  {
    pattern: /optic|light|reflection|refraction|mirror|lens|eye|prism|ydse|interference|diffraction|polarization/i,
    subtopics: () => [
      "Laws of Reflection/Refraction & Snell's Law (n₁ sin i = n₂ sin r)",
      "Mirror/Lens Formula, Magnification & Ray Diagrams",
      "Wave Optics (Interference, Diffraction) & Optical Instruments",
    ],
    build: (title) => ({
      domainTag: "Ray & Wave Optics",
      definition: `${title} explains image formation by mirrors and lenses using Cartesian sign conventions, refraction across media, and wave interference/diffraction patterns.`,
      formulaOrSyntax: "1/f = 1/v - 1/u (Lens);  1/f = 1/v + 1/u (Mirror);  n₁ sin i = n₂ sin r;  β = λD/d",
      keyPoints: [
        "Cartesian Sign Convention: Distances measured opposite to incident light are negative; along incident light are positive.",
        "Power of a lens P = 1/f(m) in Diopters (D); convex lens has +f and +P, concave lens has -f and -P.",
        "Total Internal Reflection (TIR) occurs when light travels denser → rarer medium with angle of incidence i > critical angle θ_c = sin⁻¹(1/n).",
        "Young's Double Slit (YDSE) fringe width β = λD/d; constructive interference at path difference Δx = nλ.",
      ],
      sections: [
        {
          heading: "1. Ray Diagrams & Lens Maker's Formula",
          points: [
            "Lens Maker's Formula: 1/f = (n - 1)(1/R₁ - 1/R₂); relates refractive index and radii of curvature to focal length.",
            "Human eye defects: Myopia (near-sightedness) corrected by concave lens; Hypermetropia (far-sightedness) corrected by convex lens.",
          ],
        },
        {
          heading: "2. Wave Optics & Dispersion",
          points: [
            "Snell's Law n = sin i / sin r = c / v; higher refractive index bends light more toward the normal.",
            "Prism minimum deviation δ_m gives refractive index n = sin((A + δ_m)/2) / sin(A/2).",
          ],
        },
      ],
      workedExample:
        "An object is placed 30 cm in front of a convex lens of focal length f = +20 cm (u = -30 cm): 1/v = 1/20 + 1/(-30) = 1/60 ⇒ v = +60 cm (real, inverted, m = v/u = -2).",
      commonMistakes: [
        "Confusing the sign between Mirror Formula (1/v + 1/u = 1/f) and Lens Formula (1/v - 1/u = 1/f).",
        "Using u as positive instead of negative in Cartesian sign convention.",
      ],
      examTip: "Always state the Cartesian sign convention and draw at least 2 principal rays in ray-diagram answers.",
    }),
  },
  {
    pattern: /electric|current|ohm|magnet|circuit|resistor|capacitor|induction|emi|alternating|semiconductor|diode|bjt|fet|mosfet|transistor|amplifier|logic|electronic/i,
    subtopics: (t) => [
      `Fundamental Laws & Circuit Elements in ${t}`,
      "Series/Parallel Networks, Kirchhoff's Rules & Characteristics",
      "Practical Circuits, Efficiency & Numerical Problem Solving",
    ],
    build: (title) => ({
      domainTag: "Electricity, Magnetism & Electronics",
      definition: `${title} governs electric fields, potential, Ohm's & Kirchhoff's circuit laws, magnetic induction, AC impedance, and semiconductor/transistor junctions.`,
      formulaOrSyntax: "V = IR;  P = VI = I²R;  R_series = ΣRᵢ;  1/R_par = Σ(1/Rᵢ);  ε = -N dΦ/dt",
      keyPoints: [
        "Ohm's Law: Current I ∝ V at constant temperature (V = I·R); Resistivity ρ = RA/L depends only on material & temperature.",
        "Kirchhoff's Laws: KCL (ΣI = 0 at a junction — charge conservation) and KVL (ΣV = 0 in a closed loop — energy conservation).",
        "Wheatstone Bridge balance condition: P/Q = R/S gives zero galvanometer current.",
        "Semiconductors: PN diode conducts in forward bias (Si knee ~0.7 V); BJT current gains satisfy β = α/(1-α) and I_E = I_B + I_C.",
      ],
      sections: [
        {
          heading: "1. DC/AC Circuits & Electromagnetism",
          points: [
            "Series RLC resonance occurs at X_L = X_C (ω₀ = 1/√(LC)), giving minimum impedance Z = R and unity power factor.",
            "Faraday's & Lenz's Law: Induced EMF opposes the change in magnetic flux causing it (ε = -dΦ_B/dt).",
          ],
        },
        {
          heading: "2. Electronic Devices & Characteristics",
          points: [
            "Half-wave rectifier efficiency max 40.6% (ripple 1.21); Full-wave bridge rectifier efficiency max 81.2% (ripple 0.482).",
            "Zener diode operates in reverse breakdown to maintain constant regulated output voltage across load.",
          ],
        },
      ],
      workedExample:
        "Two resistors 6 Ω and 3 Ω in parallel across a 12 V battery: R_eq = (6×3)/(6+3) = 2 Ω, Total current I = 12/2 = 6 A, Power P = 12×6 = 72 W.",
      commonMistakes: [
        "Adding parallel resistances directly instead of taking reciprocals (1/R_eq = 1/R₁ + 1/R₂).",
        "Forgetting to convert mA to A or μF to F in RC/LC time constant calculations.",
      ],
      examTip: "Label loop current directions and polarity (+/-) on every circuit schematic before writing KVL equations.",
    }),
  },
  {
    pattern: /heat|thermo|quantum|atom|nuclei|dual nature|photoelectric|laser|fiber|communication|matter|solid/i,
    subtopics: (t) => [
      `Core Principles, Constants & Models in ${t}`,
      "Mathematical Relations, Energy Levels & Transfer Laws",
      "Experimental Evidence & Modern Engineering Applications",
    ],
    build: (title) => ({
      domainTag: "Thermal, Atomic & Quantum Physics",
      definition: `${title} covers thermal energy transfer, thermodynamic laws, wave-particle duality, atomic/nuclear spectra, and quantum/photonic engineering devices.`,
      formulaOrSyntax: "ΔQ = ΔU + ΔW;  η_Carnot = 1 - T₂/T₁;  E = hν = hc/λ;  Eₙ = -13.6 Z²/n² eV",
      keyPoints: [
        "First Law of Thermodynamics: ΔQ = ΔU + PΔV (energy conservation); Second Law forbids 100% heat-to-work conversion.",
        "Heat transfer modes: Conduction (solids), Convection (fluids/sea-land breeze), and Radiation (vacuum/electromagnetic).",
        "Einstein's Photoelectric Equation: hν = φ₀ + K_max = hν₀ + eV_s (proves particle nature of light photons).",
        "de Broglie wavelength λ = h / p = h / √(2m·qV); Heisenberg Uncertainty: Δx · Δp ≥ ℏ/2.",
      ],
      sections: [
        {
          heading: "1. Thermal & Statistical Laws",
          points: [
            "Specific heat capacity Q = mcΔT; Latent heat Q = mL changes phase at constant temperature.",
            "Always convert Celsius temperatures to Kelvin (T(K) = T(°C) + 273.15) in Carnot and gas law problems.",
          ],
        },
        {
          heading: "2. Quantum & Nuclear Structure",
          points: [
            "Bohr's quantization of angular momentum: mvr = nh/(2π) gives quantized radii rₙ ∝ n²/Z and energies Eₙ ∝ -Z²/n².",
            "Radioactive decay law: N = N₀ e^(-λt) with half-life t₁/₂ = 0.693 / λ.",
          ],
        },
      ],
      workedExample:
        "Calculate the energy of a photon of wavelength λ = 400 nm: E = hc/λ ≈ 1240 eV·nm / 400 nm = 3.10 eV.",
      commonMistakes: [
        "Using °C instead of Kelvin in Carnot efficiency η = 1 - T₂/T₁.",
        "Confusing kinetic energy in Joules vs electron-volts (1 eV = 1.6 × 10⁻¹⁹ J).",
      ],
      examTip: "Remember the shortcut hc ≈ 1240 eV·nm for rapid photoelectric and Bohr-transition numericals.",
    }),
  },

  // ================= CHEMISTRY =================
  {
    pattern: /chem|acid|base|salt|ph|electrochem|nernst|kinetics|bonding|mot|periodic|metallurgy|polymer|water|hardness|corrosion|carbon|organic|hydrocarbon|alkane|alcohol|aldehyde|amine|biomolecule|solution|equilibrium|redox/i,
    subtopics: (t) => [
      `Fundamental Concepts, Definitions & Structural Theory in ${t}`,
      "Balanced Chemical Equations, Reaction Mechanisms & Laws",
      "Stoichiometric / Electrochemical Numericals & Applications",
    ],
    build: (title) => ({
      domainTag: "Chemical Principles, Bonding & Reactions",
      definition: `${title} covers molecular structure, chemical reactivity, balanced equations, equilibrium/electrochemical thermodynamics, and industrial/biological applications.`,
      formulaOrSyntax: "pH = -log₁₀[H⁺];  E_cell = E°_cell - (0.0591/n) log Q;  k = (2.303/t) log(a/(a-x))",
      keyPoints: [
        "Mass conservation requires balanced stoichiometry on both reactant and product sides with physical states (s, l, g, aq).",
        "Neutralization: Acid + Base → Salt + Water; pH < 7 is acidic, pH = 7 is neutral, pH > 7 is basic at 298 K.",
        "Thermodynamics & Electrochemistry: ΔG° = -nFE°_cell = -2.303 RT log K; spontaneous when ΔG < 0 (E_cell > 0).",
        "Covalent bonding & hybridization: sp (180° linear), sp² (120° trigonal planar), sp³ (109.5° tetrahedral).",
      ],
      sections: [
        {
          heading: "1. Governing Principles & Equations",
          points: [
            "VSEPR theory minimizes lone-pair–lone-pair > lone-pair–bond-pair > bond-pair–bond-pair repulsions.",
            "Le Chatelier's Principle: A system at equilibrium shifts to counteract any imposed change in concentration, pressure, or temperature.",
          ],
        },
        {
          heading: "2. Organic, Analytical & Applied Chemistry",
          points: [
            "Organic reaction stability: Tertiary carbocations (3° > 2° > 1°) favor S_N1 via resonance/hyperconjugation; sterically unhindered substrates (1°) favor backside S_N2.",
            "Water hardness (Ca²⁺/Mg²⁺) is expressed in mg/L (ppm) of CaCO₃ equivalents and removed via Ion-Exchange or Reverse Osmosis.",
          ],
        },
      ],
      workedExample:
        "Find pH of 0.001 M HCl (strong monoprotic acid): [H⁺] = 10⁻³ M ⇒ pH = -log₁₀(10⁻³) = 3.",
      commonMistakes: [
        "Writing unbalanced chemical equations or omitting catalysts/temperature conditions above the reaction arrow.",
        "Using wrong number of electrons transferred (n) in the Nernst equation.",
      ],
      examTip: "Always show the balanced chemical equation and specify conditions (Δ, conc. H₂SO₄, catalyst) to earn full marks.",
    }),
  },

  // ================= BIOLOGY =================
  {
    pattern: /bio|botany|zoology|cell|tissue|nutrition|respir|circul|excret|reproduc|heredity|genetic|dna|mendel|ecology|environment|plant|animal|photosynth|nervous|hormone|evolution|microbe|biotech/i,
    subtopics: (t) => [
      `Structural Organization & Key Definitions in ${t}`,
      "Physiological / Molecular Mechanism & Stepwise Flow",
      "Labeled Diagrams, NCERT/Board Examples & Health/Ecological Impact",
    ],
    build: (title) => ({
      domainTag: "Biological Sciences (Botany & Zoology)",
      definition: `${title} explores cellular structures, physiological life processes, genetic inheritance, biotechnology tools, and ecological interactions.`,
      formulaOrSyntax: "Photosynthesis: 6CO₂ + 12H₂O → C₆H₁₂O₆ + 6O₂ + 6H₂O;  Central Dogma: DNA → mRNA → Protein",
      keyPoints: [
        "Cell Theory: All living organisms are composed of cells; mitochondria generate ATP, chloroplasts perform photosynthesis.",
        "Mendelian Genetics: Monohybrid phenotypic ratio = 3:1 (genotypic 1:2:1); Dihybrid phenotypic ratio = 9:3:3:1.",
        "Human Heart uses double circulation (pulmonary + systemic); Nephron is the functional filtration unit of the kidney.",
        "Ecosystem Energy Flow: Lindeman's 10% Law states only ~10% of energy transfers from one trophic level to the next.",
      ],
      sections: [
        {
          heading: "1. Cellular & Physiological Process",
          points: [
            "Aerobic respiration (C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + 36–38 ATP) proceeds via Glycolysis (cytoplasm) → Krebs Cycle → Electron Transport Chain (mitochondria).",
            "Mitosis produces two identical diploid (2n) daughter cells for growth; Meiosis produces four haploid (n) gametes with pachytene crossing-over.",
          ],
        },
        {
          heading: "2. Molecular Biology & Applications",
          points: [
            "PCR amplifies specific DNA segments in 3 repeating steps: Denaturation (94°C) → Annealing (55°C) → Extension (72°C, Taq polymerase).",
            "Maintain accurate biological terminology, enzyme names, and anatomical labels in every board/NEET answer.",
          ],
        },
      ],
      workedExample:
        "In a cross between heterozygous tall pea plants (Tt × Tt), gametes are T and t, yielding genotypes TT (25%), Tt (50%), tt (25%) → 3 Tall : 1 Dwarf.",
      commonMistakes: [
        "Confusing xylem (unidirectional water/mineral transport) with phloem (bidirectional food translocation).",
        "Mixing up mitosis (equational division) and meiosis (reductional division).",
      ],
      examTip: "In Biology exams, a neat pencil-labeled diagram alongside bulleted steps guarantees higher marks even for short answers.",
    }),
  },

  // ================= COMPUTER SCIENCE & ENGINEERING =================
  {
    pattern: /pointer|array|string|struct|loop|recursion|c programming|problem solving|python|file handling/i,
    subtopics: (t) => [
      `Syntax, Memory Model & Core Constructs in ${t}`,
      "Control Flow, Functions & Pointer/Memory Tracing",
      "Complete Program, Sample I/O & Time/Space Complexity",
    ],
    build: (title, subjectName) => ({
      domainTag: "Procedural Programming & Problem Solving",
      definition: `${title} covers algorithmic problem breakdown, control structures, modular functions, and memory-safe data manipulation in ${subjectName}.`,
      formulaOrSyntax: "Time Complexity: O(n) single pass;  Base Case + Recursive Step;  free(ptr); ptr = NULL;",
      keyPoints: [
        "Every iterative/recursive solution requires well-defined loop invariants or termination base cases to avoid infinite loops.",
        "Arrays store homogeneous elements in contiguous memory locations: address(A[i]) = base + i × sizeof(element).",
        "Functions improve modularity; pass-by-value copies arguments while pass-by-reference/pointers mutate caller state directly.",
        "Validate edge cases: empty input, n = 0, negative values, and boundary indices (0 to n - 1).",
      ],
      sections: [
        {
          heading: "1. Program Design & Memory Semantics",
          points: [
            "Break problems into Input → Validation → Processing Loop/Recursion → Formatted Output.",
            "Avoid off-by-one errors (`i < n` vs `i <= n`) and uninitialized variables.",
          ],
        },
        {
          heading: "2. Tracing & Complexity Analysis",
          points: [
            "Trace variable states iteration-by-iteration using a dry-run table to verify correctness.",
            "Measure both Time Complexity (operations vs n) and Auxiliary Space Complexity (stack + heap).",
          ],
        },
      ],
      workedExample:
        "For array [4, 7, 2, 9], a linear scan initializes max = 4, compares each element, and updates max → 7 → 9 in O(n) time and O(1) space.",
      commonMistakes: [
        "Accessing index `arr[n]` out of bounds (valid indices are `0` to `n-1`).",
        "Missing base case in recursion leading to stack overflow.",
      ],
      examTip: "Write a 3-row dry-run trace table next to your code in university exams to prove correctness clearly.",
      program: {
        language: subjectName.toLowerCase().includes("python") ? "Python" : "C",
        title: `${title} — Worked Reference Program`,
        filename: subjectName.toLowerCase().includes("python") ? "solution.py" : "solution.c",
        code: subjectName.toLowerCase().includes("python")
          ? `def solve_sequence(nums):
    best = nums[0]
    total = 0
    for val in nums:
        total += val
        if val > best:
            best = val
    return total, best

data = [12, 25, 7, 19]
s, m = solve_sequence(data)
print(f"Sum={s}, Max={m}")`
          : `#include <stdio.h>

int main() {
    int arr[] = {12, 25, 7, 19};
    int n = 4, sum = 0, maxVal = arr[0];
    for (int i = 0; i < n; i++) {
        sum += arr[i];
        if (arr[i] > maxVal) maxVal = arr[i];
    }
    printf("Sum=%d, Max=%d\\n", sum, maxVal);
    return 0;
}`,
        sampleInput: "arr = [12, 25, 7, 19]",
        sampleOutput: "Sum=63, Max=25",
        timeComplexity: "O(n)",
        spaceComplexity: "O(1) auxiliary",
        steps: [
          { step: 1, lineRef: "Init", action: "Initialize sum=0 and maxVal=12", variables: "sum=0, maxVal=12", memoryOrState: "Array [12,25,7,19]" },
          { step: 2, lineRef: "i=1 (25)", action: "25 > 12 updates maxVal to 25; sum becomes 37", variables: "sum=37, maxVal=25", memoryOrState: "Peak updated" },
          { step: 3, lineRef: "i=2,3", action: "Adds 7 and 19; prints Sum=63, Max=25", variables: "sum=63, maxVal=25", memoryOrState: "Program exits 0" },
        ],
      },
    }),
  },
  {
    pattern: /data structure|linked list|stack|queue|tree|avl|bst|red-black|b-tree|trie|segment|heap|hash|graph|sort|search|algorithm|dijkstra|kruskal|prim|dynamic programming|backtrack|greedy|divide and conquer|complexity|asymptotic/i,
    subtopics: (t) => [
      `ADT Specification, Invariants & Complexity of ${t}`,
      "Step-by-Step Operations, Edge Cases & Pseudocode",
      "Comparison with Alternatives & GATE/University Problems",
    ],
    build: (title) => ({
      domainTag: "Data Structures & Algorithm Design",
      definition: `${title} defines structured data organization or algorithmic paradigms (Divide & Conquer, Greedy, Dynamic Programming, Backtracking) to optimize time and space complexity.`,
      formulaOrSyntax: "Master Theorem: T(n) = aT(n/b) + f(n);  Binary Search: O(log n);  Merge/Quick Avg: O(n log n)",
      keyPoints: [
        "Asymptotic Notations: O (upper bound), Ω (lower bound), Θ (tight bound) describe growth rate as n → ∞.",
        "Stacks follow LIFO (function call stack, postfix eval); Queues follow FIFO (BFS, CPU scheduling).",
        "Balanced search trees (AVL, Red-Black, B-Trees) guarantee O(log n) search, insert, and delete in worst case.",
        "Dynamic Programming applies when Optimal Substructure and Overlapping Subproblems both hold; Greedy works with greedy-choice property.",
      ],
      sections: [
        {
          heading: "1. Core Data Structure / Paradigm Mechanics",
          points: [
            "Maintain structural invariants after every mutation (e.g., heap property parent ≥ children, AVL |BF| ≤ 1).",
            "Graph traversals: BFS uses a Queue for unweighted shortest paths O(V+E); DFS uses a Stack/Recursion for cycles and topological sort.",
          ],
        },
        {
          heading: "2. Complexity Tradeoffs & Exam Proofs",
          points: [
            "Hash tables offer O(1) expected lookup using open addressing or separate chaining when load factor α < 0.75.",
            "Compare time/space bounds clearly in tabular form for 10-mark JNTUH/GATE questions.",
          ],
        },
      ],
      workedExample:
        "Binary Search on sorted array [5, 12, 18, 24, 31, 45] for key 24: mid=2 (18 < 24) → search right half [24, 31, 45] → mid=4 (31 > 24) → mid=3 (24 found in 3 comparisons).",
      commonMistakes: [
        "Applying Binary Search on an unsorted array.",
        "Applying Greedy algorithms to 0/1 Knapsack where Dynamic Programming is required.",
      ],
      examTip: "Always state Best, Average, and Worst-case Time + Space complexity alongside your algorithm pseudocode.",
      program: {
        language: "Python",
        title: `${title} — Core Algorithmic Trace`,
        filename: "algorithm_trace.py",
        code: `def binary_search(arr, target):
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

nums = [5, 12, 18, 24, 31, 45]
print("Index of 24:", binary_search(nums, 24))`,
        sampleInput: "nums=[5, 12, 18, 24, 31, 45], target=24",
        sampleOutput: "Index of 24: 3",
        timeComplexity: "O(log n)",
        spaceComplexity: "O(1)",
        steps: [
          { step: 1, lineRef: "Iter 1", action: "low=0, high=5 -> mid=2 (arr[2]=18 < 24)", variables: "low=3, high=5", memoryOrState: "Right half chosen" },
          { step: 2, lineRef: "Iter 2", action: "low=3, high=5 -> mid=4 (arr[4]=31 > 24)", variables: "low=3, high=3", memoryOrState: "Left half chosen" },
          { step: 3, lineRef: "Iter 3", action: "mid=3 -> arr[3]==24 found", variables: "return 3", memoryOrState: "O(log n) complete" },
        ],
      },
    }),
  },
  {
    pattern: /java|oop|object oriented|inheritance|polymorphism|interface|abstract|exception|thread|collection|swing|jdbc/i,
    subtopics: (t) => [
      `OOP Principles & JVM Semantics in ${t}`,
      "Class Hierarchy, Dynamic Dispatch & Error/Concurrency Handling",
      "Runnable Java Code Example & Interview Questions",
    ],
    build: (title) => ({
      domainTag: "Object-Oriented Programming (Java)",
      definition: `${title} leverages Java's OOP pillars—Encapsulation, Inheritance, Polymorphism, and Abstraction—alongside strong typing, JVM bytecode portability, and safe concurrency.`,
      formulaOrSyntax: "class Sub extends Super implements Contract { @Override public void run() { ... } }",
      keyPoints: [
        "Encapsulation hides internal fields (`private`) behind validated getters/setters.",
        "Runtime Polymorphism (Dynamic Method Dispatch) resolves overridden methods based on actual heap object type, not reference type.",
        "Interfaces allow 100% abstraction + multiple inheritance of type without the C++ diamond problem.",
        "Checked exceptions (IOException, SQLException) must be caught (`try-catch-finally`) or declared (`throws`).",
      ],
      sections: [
        {
          heading: "1. Design & Dispatch Rules",
          points: [
            "`super(...)` invokes parent constructor and `super.method()` accesses overridden parent behavior.",
            "Method overloading is compile-time polymorphism (same name, different parameter list); overriding is runtime polymorphism.",
          ],
        },
        {
          heading: "2. Concurrency & Collections",
          points: [
            "Threads implement `Runnable` or extend `Thread`; `synchronized` blocks prevent race conditions on shared state.",
            "Collections: `ArrayList` (O(1) index access), `HashMap` (O(1) avg key lookup), `HashSet` (unique elements).",
          ],
        },
      ],
      workedExample:
        "If `Animal a = new Dog(); a.sound();`, the JVM dispatches `Dog.sound()` at runtime even though the reference type is `Animal`.",
      commonMistakes: [
        "Trying to override a `static`, `final`, or `private` method (static methods are hidden, not dynamically dispatched).",
        "Confusing `==` (reference identity) with `.equals()` (value equality) for Strings/Objects.",
      ],
      examTip: "Highlight the difference between compile-time reference type and runtime object type in polymorphism questions.",
      program: {
        language: "Java",
        title: `${title} — Dynamic Dispatch Demo`,
        filename: "OopDemo.java",
        code: `interface Evaluable {
    int score();
}

class StudentWork implements Evaluable {
    private final int marks;
    StudentWork(int marks) { this.marks = marks; }
    @Override public int score() { return marks; }
}

public class OopDemo {
    public static void main(String[] args) {
        Evaluable item = new StudentWork(94);
        System.out.println("Score: " + item.score());
    }
}`,
        sampleInput: "marks = 94",
        sampleOutput: "Score: 94",
        timeComplexity: "O(1)",
        spaceComplexity: "O(1)",
        steps: [
          { step: 1, lineRef: "Line 13", action: "Allocate StudentWork(94) on heap behind Evaluable reference", variables: "item -> StudentWork@heap", memoryOrState: "marks=94 encapsulated" },
          { step: 2, lineRef: "Line 14", action: "JVM dynamically dispatches item.score() to StudentWork", variables: "returns 94", memoryOrState: "Prints Score: 94" },
        ],
      },
    }),
  },
  {
    pattern: /dbms|database|sql|er model|relational|normal|bcnf|transaction|acid|2pl|concurrenc|b\+ tree|index|nosql/i,
    subtopics: (t) => [
      `Relational Schema, Keys & Integrity Constraints in ${t}`,
      "Normal Forms (1NF–BCNF), Relational Algebra & SQL Queries",
      "Transactions (ACID), Serializability & Concurrency Control",
    ],
    build: (title) => ({
      domainTag: "Database Management Systems (DBMS)",
      definition: `${title} ensures structured, redundancy-free relational storage, declarative SQL querying, B+ tree indexing, and ACID-compliant concurrent transaction execution.`,
      formulaOrSyntax: "BCNF: For every non-trivial FD X → Y, X must be a Superkey;  ACID = Atomicity, Consistency, Isolation, Durability",
      keyPoints: [
        "Candidate Key is a minimal superkey; Primary Key cannot contain NULL or duplicate values.",
        "Normalization eliminates anomalies: 1NF (atomic values), 2NF (no partial dependency), 3NF (no transitive dependency), BCNF (every determinant is a superkey).",
        "Precedence Graph test for Conflict Serializability: schedule is conflict-serializable iff the graph has NO cycles.",
        "Strict Two-Phase Locking (Strict 2PL) holds all exclusive (X) locks until commit/abort to guarantee serializability and prevent cascading rollbacks.",
      ],
      sections: [
        {
          heading: "1. Schema Design & Normalization",
          points: [
            "Compute Attribute Closure X⁺ to find all candidate keys before checking 2NF/3NF/BCNF.",
            "Lossless-join decomposition: R₁ ∩ R₂ must be a superkey of either R₁ or R₂.",
          ],
        },
        {
          heading: "2. Querying, Indexing & Transactions",
          points: [
            "SQL execution order: FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY.",
            "B+ Trees keep all data pointers at leaf nodes linked sequentially for fast equality and range queries.",
          ],
        },
      ],
      workedExample:
        "Given R(A,B,C) with A→B and B→C: A⁺ = {A,B,C} so A is the candidate key. B→C is a transitive dependency (non-prime → non-prime), so R violates 3NF. Decompose into R₁(A,B) and R₂(B,C).",
      commonMistakes: [
        "Filtering aggregate conditions with WHERE instead of HAVING.",
        "Forgetting to check both dependency preservation and lossless-join properties.",
      ],
      examTip: "Always compute attribute closures X⁺ explicitly when justifying candidate keys and normal form violations.",
    }),
  },
  {
    pattern: /operating system|process|thread|scheduling|semaphore|mutex|deadlock|paging|virtual memory|page replacement|file system|disk|shell|linux/i,
    subtopics: (t) => [
      `Kernel Abstractions, States & Metrics in ${t}`,
      "Scheduling / Synchronization / Memory Allocation Algorithms",
      "Numerical Problems (Turnaround, Waiting Time, Page Faults)",
    ],
    build: (title) => ({
      domainTag: "Operating Systems & Concurrency",
      definition: `${title} manages CPU multiplexing, process synchronization without race conditions, deadlock handling, and virtual memory paging between RAM and disk.`,
      formulaOrSyntax: "TAT = CT - AT;  WT = TAT - BT;  EMAT = (1-p)·ma + p·page_fault_time",
      keyPoints: [
        "CPU Scheduling metrics: Turnaround Time = Completion - Arrival; Waiting Time = Turnaround - Burst.",
        "Critical Section solutions require Mutual Exclusion, Progress, and Bounded Waiting (e.g., Semaphores wait(S)/signal(S)).",
        "Paging eliminates external fragmentation; Virtual Address = (Page Number p, Offset d) translated via TLB + Page Table.",
        "Belady's Anomaly: FIFO page replacement can increase page faults when more frames are allocated; LRU & Optimal do not suffer from it.",
      ],
      sections: [
        {
          heading: "1. Scheduling & Synchronization",
          points: [
            "SJF / SRTF minimizes average waiting time; Round Robin guarantees fair response time using time quantum q.",
            "Binary Semaphore (mutex = 1) controls mutual exclusion; Counting Semaphore tracks available resource instances.",
          ],
        },
        {
          heading: "2. Memory Management & Paging",
          points: [
            "If logical address space is 2ᵐ and page size is 2ⁿ, page number uses (m - n) bits and offset uses n bits.",
            "Thrashing occurs when processes spend more time paging than executing; mitigated by Working-Set allocation.",
          ],
        },
      ],
      workedExample:
        "Processes P1(BT=6), P2(BT=2), P3(BT=4) all arriving at t=0 under SJF: Order P2(0..2), P3(2..6), P1(6..12). Avg WT = (0 + 2 + 6)/3 = 2.67 ms.",
      commonMistakes: [
        "Forgetting to subtract Arrival Time when computing Turnaround Time (`CT - AT`).",
        "Confusing internal fragmentation (inside fixed pages/blocks) with external fragmentation (unusable gaps between segments).",
      ],
      examTip: "Draw a clean Gantt chart with exact timestamps for every CPU scheduling or disk-arm question.",
    }),
  },
  {
    pattern: /automata|dfa|nfa|regular|cfg|grammar|ll\(1\)|lr\(|parser|pda|turing|decidab|compiler|lexical|syntax|semantic|code gen/i,
    subtopics: (t) => [
      `Formal Language Hierarchy, Definitions & Transitions in ${t}`,
      "Construction, Minimization & Parsing Table Algorithms",
      "Closure Properties, Pumping Lemma & Decidability Results",
    ],
    build: (title) => ({
      domainTag: "Theory of Computation & Compilers",
      definition: `${title} formalizes computation via Finite Automata, Context-Free Grammars, Pushdown Automata, Turing Machines, and multi-phase compiler translation.`,
      formulaOrSyntax: "Chomsky: Regular (DFA) ⊂ Context-Free (PDA) ⊂ Context-Sensitive ⊂ Recursively Enumerable (TM)",
      keyPoints: [
        "DFA has exactly one transition per (state, symbol); every NFA has an equivalent DFA via subset construction.",
        "Eliminate left recursion (`A → Aα | β` becomes `A → βA'`, `A' → αA' | ε`) and perform left factoring before LL(1) parsing.",
        "Pumping Lemma proves languages like {aⁿbⁿ} are non-regular and {aⁿbⁿcⁿ} are non-context-free.",
        "Compiler phases: Lexical Analysis (Tokens) → Syntax Analysis (Parse Tree) → Semantic Analysis (Type Check) → IR → Optimization → Target Code.",
      ],
      sections: [
        {
          heading: "1. Automata & Grammar Transformations",
          points: [
            "LL(1) uses FIRST and FOLLOW sets to fill predictive parsing table with at most one entry per cell.",
            "Bottom-up LR(0)/SLR/LALR parsers shift tokens and reduce handles using stack states.",
          ],
        },
        {
          heading: "2. Decidability & Rice's Theorem",
          points: [
            "Halting problem for Turing Machines is Recursively Enumerable (semi-decidable) but NOT decidable.",
            "Rice's Theorem: Any non-trivial semantic property of the language recognized by a TM is undecidable.",
          ],
        },
      ],
      workedExample:
        "Eliminate left recursion from E → E + T | T: Rewrite as E → T E' and E' → + T E' | ε.",
      commonMistakes: [
        "Forgetting ε-closure when converting NFA-ε to DFA.",
        "Including ε in FOLLOW(A) — ε can appear in FIRST(A) but NEVER in FOLLOW(A).",
      ],
      examTip: "Draw complete state transition diagrams with clearly marked start arrow (`→`) and double-circled accept states.",
    }),
  },
  {
    pattern: /network|osi|tcp|ip|ipv4|cidr|subnet|routing|mac|csma|http|dns|socket|congestion|crypto|cipher|aes|rsa|diffie|sha|security|owasp|sql injection|xss|firewall/i,
    subtopics: (t) => [
      `Protocol Architecture, Layers & Security Goals in ${t}`,
      "Packet Framing, Addressing / Cryptographic Steps & Algorithms",
      "Numerical Calculations (Subnetting, Throughput, Modular Math)",
    ],
    build: (title) => ({
      domainTag: "Computer Networks & Cyber Security",
      definition: `${title} governs layered network communication (OSI/TCP-IP), reliable transport, IPv4 CIDR routing, and cryptographic/application security defenses.`,
      formulaOrSyntax: "Usable Hosts = 2^(32 - prefix) - 2;  RSA: c = m^e mod n,  m = c^d mod n (ed ≡ 1 mod φ(n))",
      keyPoints: [
        "TCP/IP 5 layers: Physical, Data Link (MAC/CRC), Network (IP/Routing), Transport (TCP/UDP), Application (HTTP/DNS/TLS).",
        "TCP provides reliable, ordered byte streams via 3-way handshake (SYN, SYN-ACK, ACK) and AIMD congestion control.",
        "Symmetric encryption (AES) uses a shared key for fast bulk data; Asymmetric encryption (RSA/ECC) enables key exchange & digital signatures.",
        "Web Security (OWASP): Prevent SQL Injection with parameterized queries; prevent XSS with output encoding & CSP.",
      ],
      sections: [
        {
          heading: "1. Addressing, Routing & Transport",
          points: [
            "CIDR `/26` has 32 - 26 = 6 host bits → 64 addresses, 62 usable hosts, subnet mask 255.255.255.192.",
            "Distance Vector (Bellman-Ford/RIP) shares neighbor vectors; Link State (Dijkstra/OSPF) floods LSA topology.",
          ],
        },
        {
          heading: "2. Cryptography & Threat Defense",
          points: [
            "CIA Triad: Confidentiality (Encryption), Integrity (SHA-256 HMAC), Availability (DDoS protection).",
            "Diffie-Hellman exchanges gᵃ mod p and gᵇ mod p to derive shared secret gᵃᵇ mod p over insecure channels.",
          ],
        },
      ],
      workedExample:
        "RSA with p=3, q=11: n=33, φ(n)=20. Choose e=3 (gcd(3,20)=1) ⇒ d=7 (3×7=21≡1 mod 20). Encrypt m=4: c = 4³ mod 33 = 64 mod 33 = 31.",
      commonMistakes: [
        "Forgetting to subtract 2 (network + broadcast addresses) when counting usable IPv4 hosts in a subnet.",
        "Using φ(n) = pq instead of (p-1)(q-1) in RSA.",
      ],
      examTip: "Always show intermediate modular arithmetic steps (`mod n`) and subnet bit splits clearly.",
    }),
  },
  {
    pattern: /ai|artificial intelligence|machine learning|deep learning|neural|cnn|lstm|rnn|transformer|bert|nlp|token|prompt|rag|software engineering|sdlc|agile|uml|testing|cloud|digital|boolean|k-map|flip-flop|pipelin|cache|coa|project|elective/i,
    subtopics: (t) => [
      `Architecture, Models & Core Theory in ${t}`,
      "Algorithms, Equations / Design Tradeoffs & Evaluation Metrics",
      "Real-World Engineering Workflow & Case Study",
    ],
    build: (title, subjectName) => ({
      domainTag: "AI, Systems Architecture & Software Engineering",
      definition: `${title} (${subjectName}) addresses modern intelligent systems, hardware/digital design, or software lifecycle engineering with measurable evaluation metrics.`,
      formulaOrSyntax: "Attention(Q,K,V) = softmax(QKᵀ/√d_k)V;  Gradient Descent: θ := θ - α∇J(θ);  F1 = 2PR/(P+R)",
      keyPoints: [
        "AI Search: A* uses f(n) = g(n) + h(n) and is optimal when heuristic h(n) is admissible (never overestimates).",
        "ML Generalization: Balance Bias-Variance tradeoff using regularization (L1/L2), cross-validation, and Confusion Matrix metrics (Precision, Recall, F1).",
        "Deep Learning & NLP: CNNs capture spatial locality via convolutions; Transformers use self-attention for parallel sequence context.",
        "Hardware/Software Engineering: Pipelining overlaps instruction fetch/decode/execute for ideal S = k speedup; Agile delivers working software in iterative sprints.",
      ],
      sections: [
        {
          heading: "1. Core Technical Mechanism",
          points: [
            "Backpropagation applies the chain rule layer-by-layer; ReLU + BatchNorm + Residual connections prevent vanishing gradients.",
            "Cache mapping (Direct, Associative, Set-Associative) splits addresses into Tag, Index, and Block Offset bits.",
          ],
        },
        {
          heading: "2. Evaluation, Safety & Best Practices",
          points: [
            "In RAG & Prompt Engineering, ground LLM outputs on retrieved context and enforce structured JSON schema validation.",
            "Software Testing: Unit → Integration → System → Acceptance testing using Equivalence Partitioning and Boundary Value Analysis.",
          ],
        },
      ],
      workedExample:
        "If a classifier has TP=40, FP=10, FN=10: Precision = 40/(40+10) = 0.80, Recall = 40/(40+10) = 0.80, F1 = 0.80.",
      commonMistakes: [
        "Evaluating imbalanced datasets purely with Accuracy instead of Precision/Recall/F1-Score.",
        "Data leakage: fitting scalers or tokenizers on test data before splitting.",
      ],
      examTip: "Include architecture block diagrams and exact metric formulas (Precision, Recall, Speedup, Hit Ratio) in exam answers.",
    }),
  },

  // ================= HUMANITIES, LANGUAGES, COMMERCE, ECONOMICS =================
  {
    pattern: /commerce|account|business|partnership|company|trial balance|bank reconciliation|financial|stock|economics|demand|supply|national income|gdp|banking|tax|management|taylor|fayol|maslow/i,
    subtopics: (t) => [
      `Definitions, Classifications & Principles in ${t}`,
      "Accounting Formats / Economic Curves / Schedules",
      "Worked Numerical / Ledger Example & Policy Implications",
    ],
    build: (title) => ({
      domainTag: "Commerce, Accountancy, Economics & Management",
      definition: `${title} covers financial accounting rules, business organization, micro/macroeconomic equilibrium, and organizational management principles.`,
      formulaOrSyntax: "Assets = Liabilities + Capital;  GDP_MP = C + I + G + (X - M);  e_d = (%ΔQ) / (%ΔP)",
      keyPoints: [
        "Golden Rules of Accounting: Personal (Debit receiver, Credit giver), Real (Debit what comes in, Credit what goes out), Nominal (Debit expenses/losses, Credit incomes/gains).",
        "Law of Demand: Inverse relationship between price and quantity demanded (ceteris paribus); Supply shows direct relationship.",
        "Bank Reconciliation Statement (BRS) reconciles Cash Book bank column with Bank Pass Book balances.",
        "Management Functions (POSDC): Planning, Organizing, Staffing, Directing, Controlling (Fayol's 14 principles).",
      ],
      sections: [
        {
          heading: "1. Core Concepts & Analytical Framework",
          points: [
            "Market Structures: Perfect Competition (P = MC = MR), Monopoly (price maker), Monopolistic Competition, Oligopoly.",
            "Partnership & Company Accounts regulate profit-sharing ratios, goodwill valuation, share issue/forfeiture, and Balance Sheet schedules.",
          ],
        },
        {
          heading: "2. Practical Format & Verification",
          points: [
            "Trial Balance verifies arithmetical accuracy (Total Debits = Total Credits) before preparing Trading, P&L Account, and Balance Sheet.",
            "Sketch cleanly labeled Demand-Supply curves showing equilibrium price P* and quantity Q*.",
          ],
        },
      ],
      workedExample:
        "If Cash Book balance is ₹25,000, cheques issued not yet presented = ₹4,000 (+), and bank charges = ₹500 (-), Pass Book balance = 25,000 + 4,000 - 500 = ₹28,500.",
      commonMistakes: [
        "Reversing Debit and Credit entries for expenses vs liabilities.",
        "Confusing a movement along the demand curve (price change) with a shift of the demand curve (income/taste change).",
      ],
      examTip: "Draw neat ledger T-accounts or labeled X/Y economic diagrams with units to maximize board marks.",
    }),
  },
  {
    pattern: /english|prose|poetry|poem|story|grammar|tense|noun|letter|report|precis|comprehension|essay|vocabulary|dialogue|beehive|first flight|blossoms|telugu|hindi|తెలుగు|పాఠ|पद्य|गद्य|उपवाचक|व्याकरण/i,
    subtopics: (t) => [
      `Theme, Summary & Author/Poet Context of ${t}`,
      "Character Sketch, Central Message & Poetic/Literary Devices",
      "Grammar Rules, Vocabulary & Exam Comprehension Practice",
    ],
    build: (title, subjectName) => ({
      domainTag: "Language, Literature & Grammar",
      definition: `${title} (${subjectName}) develops reading comprehension, literary appreciation (theme, characterization, moral message), and accurate grammatical expression.`,
      formulaOrSyntax: "Answer Structure: Context/Author → Core Summary → Key Evidence/Quote → Moral/Grammar Rule",
      keyPoints: [
        "Prose & Short Stories: Identify the protagonist, central conflict, turning point, and universal message/values.",
        "Poetry Appreciation: Note tone, imagery, rhyme scheme, and figures of speech (Simile, Metaphor, Personification, Alliteration / అలంకారాలు).",
        "Grammar Accuracy: Maintain consistent tense, subject-verb concord, active/passive transformation, and punctuation (సంధులు, సమాసాలు / संधि, समास).",
        "Writing Skills: Formal letters require Sender, Date, Receiver, Subject, Salutation, Body, and Subscription.",
      ],
      sections: [
        {
          heading: "1. Textual Theme & Character Analysis",
          points: [
            "Open long answers with the lesson title and author/poet name, followed by 3–4 crisp thematic paragraphs.",
            "Support every character trait with a specific incident or dialogue from the prescribed lesson.",
          ],
        },
        {
          heading: "2. Grammar, Vocabulary & Composition Checklist",
          points: [
            "Check tense agreement when converting Direct ↔ Indirect speech (`said to` → `told`, present → past backshift).",
            "For Telugu/Hindi literature, include key vocabulary meanings (ప్రతిపదార్థం / शब्दार्थ) and poetic meter/grammar notes where applicable.",
          ],
        },
      ],
      workedExample:
        "Voice Conversion: Active 'The teacher praised the student.' → Passive 'The student was praised by the teacher.' (Object becomes subject; tense 'was + V3' preserved).",
      commonMistakes: [
        "Writing a retelling without addressing the specific question asked (e.g., character trait vs summary).",
        "Changing the tense incorrectly during Active-Passive or Direct-Indirect transformation.",
      ],
      examTip: "Always mention the lesson title and author/poet in the opening sentence of any comprehension or annotation answer.",
    }),
  },
  {
    pattern: /history|civics|constitution|democracy|parliament|government|freedom|movement|nationalism|geography|earth|river|climate|monsoon|map|resource|agriculture|globali|human rights|telangana|andhra|social|secular/i,
    subtopics: (t) => [
      `Historical / Geographical / Constitutional Background of ${t}`,
      "Key Causes, Events, Articles or Physical Factors",
      "Impact, Map/Timeline Points & Board Exam Questions",
    ],
    build: (title) => ({
      domainTag: "Social Studies, History, Civics & Geography",
      definition: `${title} examines geographical processes, historical turning points, constitutional rights & governance structures, and socio-economic development.`,
      formulaOrSyntax: "Framework: What/Where → Causes/Factors → Key Dates/Articles → Impact & Contemporary Relevance",
      keyPoints: [
        "Geography: Relate latitude, relief features, monsoon winds, soil types, and river basins to agriculture and human settlements.",
        "History: Organize events chronologically with exact years, leaders, causes, and outcomes (e.g., 1857, 1919–1947, regional movements).",
        "Civics & Constitution: Fundamental Rights (Articles 14–32), Federal division of powers (Union, State, Concurrent Lists), and Parliamentary accountability.",
        "Map & Data Skills: Practice locating rivers, mountain ranges, states, and historical centers accurately on India/World maps.",
      ],
      sections: [
        {
          heading: "1. Core Concepts & Causes/Structure",
          points: [
            "Distinguish clearly between physical/structural causes and immediate triggers in historical or economic events.",
            "Compare democratic institutions (Legislature makes laws, Executive implements, Judiciary interprets & protects Constitution).",
          ],
        },
        {
          heading: "2. Impact, Examples & Board Presentation",
          points: [
            "Present answers in numbered points with underlined keywords, dates, or constitutional articles.",
            "Connect textbook concepts to local TS/AP examples (rivers Krishna/Godavari, state formation, regional economy) where relevant.",
          ],
        },
      ],
      workedExample:
        "Right to Constitutional Remedies (Article 32), called the 'heart and soul of the Constitution' by Dr. B.R. Ambedkar, empowers citizens to move the Supreme Court via writs (Habeas Corpus, Mandamus, etc.) if Fundamental Rights are violated.",
      commonMistakes: [
        "Writing vague dates or mixing up Fundamental Rights (enforceable) with Directive Principles (non-justiciable guidelines).",
        "Omitting map/location examples in geography answers.",
      ],
      examTip: "Structure 4/8-mark Social Studies answers with a brief intro, 4–6 bulleted points with dates/keywords, and a 1-line conclusion.",
    }),
  },
];

const DEFAULT_RULE: KnowledgeRule = {
  pattern: /.*/,
  subtopics: (t) => [
    `Core Concepts & Definitions in ${t}`,
    `Governing Rules, Methods & Examples in ${t}`,
    `Exam Applications & Revision Checklist for ${t}`,
  ],
  build: (title, subjectName, subtopics) => ({
    domainTag: "Structured Subject Knowledge",
    definition: `${title} is a core prescribed unit in ${subjectName} covering ${subtopics.join(", ")}.`,
    formulaOrSyntax: `Core Principle: Define ${title} → Apply governing law/method → Verify result & edge cases`,
    keyPoints: subtopics.map(
      (s, i) => `${i + 1}. ${s}: Master the foundational definition, standard rule/formula, and one textbook example.`
    ),
    sections: subtopics.map((sub, idx) => ({
      heading: `${idx + 1}. ${sub}`,
      points: [
        `Key definitions, classifications, and conceptual scope of ${sub} within ${title}.`,
        `Step-by-step problem-solving method, diagram/table cues, and exam-ready explanation.`,
      ],
    })),
    workedExample: `To solve an exam question on ${title}, identify the given data/context, apply the core rule from ${subtopics[0] || title}, and write the conclusion with proper units/terminology.`,
    commonMistakes: [
      `Skipping definitions or mixing terms across different chapters of ${subjectName}.`,
      "Omitting labeled diagrams, units, or step justifications in descriptive answers.",
    ],
    examTip: `Open your answer on ${title} with a crisp 2-line definition, followed by bulleted points and an example.`,
  }),
};

function matchRule(title: string, subjectName: string): KnowledgeRule {
  const combined = `${subjectName} ${title}`;
  for (const rule of RULES) {
    if (rule.pattern.test(combined)) {
      return rule;
    }
  }
  return DEFAULT_RULE;
}

export function deriveTopicSubtopics(title: string, subjectName: string, extraCue?: string): string[] {
  const rule = matchRule(title, subjectName);
  const base = rule.subtopics(title);
  if (extraCue && !base.some((b) => b.toLowerCase().includes(extraCue.toLowerCase()))) {
    return [...base.slice(0, 2), `${base[2] || "Worked Examples"} (${extraCue})`];
  }
  return base;
}

export function resolveTopicKnowledge(
  title: string,
  subjectName: string,
  subtopics: string[]
): TopicKnowledgeEntry {
  const rule = matchRule(title, subjectName);
  const effectiveSubs = subtopics.length > 0 ? subtopics : rule.subtopics(title);
  return rule.build(title, subjectName, effectiveSubs);
}
