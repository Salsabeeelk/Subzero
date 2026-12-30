export type ClassLevel = '11' | '12';

export interface BuiltInSubject {
  id: string;
  name: string;
  color: string;
  theoryMarks: number;
  ceMarks: number;
  practicalMarks: number;
  chapters: string[];
}

export interface LabExperiment {
  id: string;
  subject: 'Physics' | 'Chemistry' | 'Botany' | 'Zoology';
  classLevel: ClassLevel;
  title: string;
}

export interface ExamTimetableEntry {
  slNo: number;
  date: string; // YYYY-MM-DD
  day: string;
  session: 'FN' | 'AN';
  subjects: string;
  pcmbSubject?: string; // Highlighted label if relevant to Science PCMB students
  isLanguage?: boolean;
}

/**
 * Official Kerala Higher Secondary Examination — March 2027 Timetable
 * Transcribed from the user-provided HSSLive / DHSE schedule (Published 16-11-2026).
 * FN = Forenoon, AN = Afternoon.
 */
export const KERALA_EXAM_TIMETABLE: Record<ClassLevel, ExamTimetableEntry[]> = {
  '11': [
    { slNo: 1, date: '2027-03-02', day: 'Tuesday', session: 'FN', subjects: 'Geography, Music, Social Work, Geology, Accountancy' },
    { slNo: 2, date: '2027-03-08', day: 'Monday', session: 'FN', subjects: 'Physics, Sociology, Anthropology', pcmbSubject: 'Physics' },
    { slNo: 3, date: '2027-03-12', day: 'Friday', session: 'AN', subjects: 'Chemistry, History, Islamic History & Culture, Business Studies, Communicative English', pcmbSubject: 'Chemistry' },
    { slNo: 4, date: '2027-03-15', day: 'Monday', session: 'FN', subjects: 'Part I English', pcmbSubject: 'English (Part I)', isLanguage: true },
    { slNo: 5, date: '2027-03-17', day: 'Wednesday', session: 'FN', subjects: 'Part III Languages, Sanskrit Sastra, Psychology' },
    { slNo: 6, date: '2027-03-19', day: 'Friday', session: 'FN', subjects: 'Mathematics', pcmbSubject: 'Mathematics' },
    { slNo: 7, date: '2027-03-22', day: 'Monday', session: 'FN', subjects: 'Economics, Electronic Systems' },
    { slNo: 8, date: '2027-03-24', day: 'Wednesday', session: 'FN', subjects: 'Part II Languages, Computer Science and Information Technology', pcmbSubject: 'Second Language (Part II)', isLanguage: true },
    { slNo: 9, date: '2027-03-29', day: 'Monday', session: 'FN', subjects: 'Home Science, Gandhian Studies, Philosophy, Journalism, Computer Science, Statistics' },
    { slNo: 10, date: '2027-03-30', day: 'Tuesday', session: 'AN', subjects: 'Biology, Electronics, Political Science, Sanskrit Sahithya, Computer Application, English Literature', pcmbSubject: 'Biology (Botany & Zoology)' },
  ],
  '12': [
    { slNo: 1, date: '2027-03-02', day: 'Tuesday', session: 'FN', subjects: 'Part II Languages, Computer Science and Information Technology', pcmbSubject: 'Second Language (Part II)', isLanguage: true },
    { slNo: 2, date: '2027-03-08', day: 'Monday', session: 'FN', subjects: 'Chemistry, History, Islamic History & Culture, Business Studies, Communicative English', pcmbSubject: 'Chemistry' },
    { slNo: 3, date: '2027-03-12', day: 'Friday', session: 'AN', subjects: 'Physics, Sociology, Anthropology', pcmbSubject: 'Physics' },
    { slNo: 4, date: '2027-03-15', day: 'Monday', session: 'FN', subjects: 'Economics, Electronic Systems' },
    { slNo: 5, date: '2027-03-17', day: 'Wednesday', session: 'FN', subjects: 'Mathematics', pcmbSubject: 'Mathematics' },
    { slNo: 6, date: '2027-03-19', day: 'Friday', session: 'FN', subjects: 'Part III Languages, Sanskrit Sastra, Psychology' },
    { slNo: 7, date: '2027-03-22', day: 'Monday', session: 'FN', subjects: 'Part I English', pcmbSubject: 'English (Part I)', isLanguage: true },
    { slNo: 8, date: '2027-03-24', day: 'Wednesday', session: 'FN', subjects: 'Geography, Music, Social Work, Geology, Accountancy' },
    { slNo: 9, date: '2027-03-29', day: 'Monday', session: 'FN', subjects: 'Biology, Electronics, Political Science, Sanskrit Sahithya, Computer Application, English Literature', pcmbSubject: 'Biology (Botany & Zoology)' },
    { slNo: 10, date: '2027-03-30', day: 'Tuesday', session: 'AN', subjects: 'Home Science, Gandhian Studies, Philosophy, Journalism, Computer Science, Statistics' },
  ],
};

export const FIRST_PCMB_EXAM_DATE: Record<ClassLevel, string> = {
  '11': '2027-03-08', // Physics
  '12': '2027-03-02', // Part II Language (core PCMB starts Mar 8 - Chemistry)
};

export const VIRTUAL_LAB_RESOURCES = [
  {
    id: 'olabs',
    name: 'OLabs (Amrita & C-DAC)',
    description:
      'Interactive virtual experiments for Physics, Chemistry, and Biology aligned with NCERT & Kerala Higher Secondary labs.',
    url: 'https://www.olabs.edu.in',
    tag: 'Primary Virtual Lab',
  },
  {
    id: 'samagra',
    name: 'Samagra eResource Portal (KITE)',
    description:
      'Official Kerala SCERT / KITE repository with latest Class 11 & 12 e-textbooks, diagrams, and digital learning aids.',
    url: 'https://samagra.kite.kerala.gov.in',
    tag: 'Textbooks & Aids',
  },
  {
    id: 'mukulam',
    name: 'Mukulam Portal (KITE)',
    description:
      'Higher Secondary portal by General Education Dept & KITE featuring question pools and virtual lab experiment references.',
    url: 'https://mukulam.kite.kerala.gov.in',
    tag: 'HSE References',
  },
] as const;

/** Latest rationalised NCERT / Samagra chapters for Kerala Science (PCMB). */
export const KERALA_PCMB_SYLLABUS: Record<ClassLevel, BuiltInSubject[]> = {
  '11': [
    {
      id: 'phy-11',
      name: 'Physics',
      color: '#2b7d73',
      theoryMarks: 60,
      ceMarks: 20,
      practicalMarks: 20,
      chapters: [
        'Units and Measurements',
        'Motion in a Straight Line',
        'Motion in a Plane',
        'Laws of Motion',
        'Work, Energy and Power',
        'System of Particles and Rotational Motion',
        'Gravitation',
        'Mechanical Properties of Solids',
        'Mechanical Properties of Fluids',
        'Thermal Properties of Matter',
        'Thermodynamics',
        'Kinetic Theory',
        'Oscillations',
        'Waves',
      ],
    },
    {
      id: 'chem-11',
      name: 'Chemistry',
      color: '#d98a3b',
      theoryMarks: 60,
      ceMarks: 20,
      practicalMarks: 20,
      chapters: [
        'Some Basic Concepts of Chemistry',
        'Structure of Atom',
        'Classification of Elements and Periodicity in Properties',
        'Chemical Bonding and Molecular Structure',
        'Thermodynamics',
        'Equilibrium',
        'Redox Reactions',
        'Organic Chemistry – Some Basic Principles and Techniques',
        'Hydrocarbons',
      ],
    },
    {
      id: 'math-11',
      name: 'Mathematics',
      color: '#5c78b8',
      theoryMarks: 60,
      ceMarks: 20,
      practicalMarks: 0,
      chapters: [
        'Sets',
        'Relations and Functions',
        'Trigonometric Functions',
        'Complex Numbers and Quadratic Equations',
        'Linear Inequalities',
        'Permutations and Combinations',
        'Binomial Theorem',
        'Sequences and Series',
        'Straight Lines',
        'Conic Sections',
        'Introduction to Three Dimensional Geometry',
        'Limits and Derivatives',
        'Statistics',
        'Probability',
      ],
    },
    {
      id: 'bot-11',
      name: 'Botany',
      color: '#4e8a64',
      theoryMarks: 30,
      ceMarks: 10,
      practicalMarks: 10,
      chapters: [
        'Biological Classification',
        'Plant Kingdom',
        'Morphology of Flowering Plants',
        'Anatomy of Flowering Plants',
        'Cell: The Unit of Life',
        'Cell Cycle and Cell Division',
        'Photosynthesis in Higher Plants',
        'Respiration in Plants',
        'Plant Growth and Development',
      ],
    },
    {
      id: 'zoo-11',
      name: 'Zoology',
      color: '#7c63a8',
      theoryMarks: 30,
      ceMarks: 10,
      practicalMarks: 10,
      chapters: [
        'The Living World',
        'Animal Kingdom',
        'Structural Organisation in Animals',
        'Biomolecules',
        'Breathing and Exchange of Gases',
        'Body Fluids and Circulation',
        'Excretory Products and their Elimination',
        'Locomotion and Movement',
        'Neural Control and Coordination',
        'Chemical Coordination and Integration',
      ],
    },
  ],
  '12': [
    {
      id: 'phy-12',
      name: 'Physics',
      color: '#2b7d73',
      theoryMarks: 60,
      ceMarks: 20,
      practicalMarks: 20,
      chapters: [
        'Electric Charges and Fields',
        'Electrostatic Potential and Capacitance',
        'Current Electricity',
        'Moving Charges and Magnetism',
        'Magnetism and Matter',
        'Electromagnetic Induction',
        'Alternating Current',
        'Electromagnetic Waves',
        'Ray Optics and Optical Instruments',
        'Wave Optics',
        'Dual Nature of Radiation and Matter',
        'Atoms',
        'Nuclei',
        'Semiconductor Electronics',
      ],
    },
    {
      id: 'chem-12',
      name: 'Chemistry',
      color: '#d98a3b',
      theoryMarks: 60,
      ceMarks: 20,
      practicalMarks: 20,
      chapters: [
        'Solutions',
        'Electrochemistry',
        'Chemical Kinetics',
        'The d- and f-Block Elements',
        'Coordination Compounds',
        'Haloalkanes and Haloarenes',
        'Alcohols, Phenols and Ethers',
        'Aldehydes, Ketones and Carboxylic Acids',
        'Amines',
        'Biomolecules',
      ],
    },
    {
      id: 'math-12',
      name: 'Mathematics',
      color: '#5c78b8',
      theoryMarks: 60,
      ceMarks: 20,
      practicalMarks: 0,
      chapters: [
        'Relations and Functions',
        'Inverse Trigonometric Functions',
        'Matrices',
        'Determinants',
        'Continuity and Differentiability',
        'Application of Derivatives',
        'Integrals',
        'Application of Integrals',
        'Differential Equations',
        'Vector Algebra',
        'Three Dimensional Geometry',
        'Linear Programming',
        'Probability',
      ],
    },
    {
      id: 'bot-12',
      name: 'Botany',
      color: '#4e8a64',
      theoryMarks: 30,
      ceMarks: 10,
      practicalMarks: 10,
      chapters: [
        'Sexual Reproduction in Flowering Plants',
        'Biotechnology: Principles and Processes',
        'Biotechnology and its Applications',
        'Organisms and Populations',
        'Ecosystem',
      ],
    },
    {
      id: 'zoo-12',
      name: 'Zoology',
      color: '#7c63a8',
      theoryMarks: 30,
      ceMarks: 10,
      practicalMarks: 10,
      chapters: [
        'Human Reproduction',
        'Reproductive Health',
        'Principles of Inheritance and Variation',
        'Molecular Basis of Inheritance',
        'Evolution',
        'Human Health and Disease',
        'Microbes in Human Welfare',
        'Biodiversity and Conservation',
      ],
    },
  ],
};

/** Combined Class 11 & 12 core practical experiments examined in Kerala Plus Two practicals. */
export const KERALA_LAB_EXPERIMENTS: LabExperiment[] = [
  // Physics (Class 11 + 12)
  { id: 'lab-phy-1', subject: 'Physics', classLevel: '11', title: 'Vernier Calipers — diameter & volume of a small sphere/cylinder' },
  { id: 'lab-phy-2', subject: 'Physics', classLevel: '11', title: 'Screw Gauge — diameter of a wire & thickness of a sheet' },
  { id: 'lab-phy-3', subject: 'Physics', classLevel: '11', title: 'Simple Pendulum — L–T² graph & acceleration due to gravity' },
  { id: 'lab-phy-4', subject: 'Physics', classLevel: '11', title: 'Parallelogram Law of Vectors — unknown mass' },
  { id: 'lab-phy-5', subject: 'Physics', classLevel: '11', title: 'Spherometer — radius of curvature of a spherical surface' },
  { id: 'lab-phy-6', subject: 'Physics', classLevel: '12', title: "Ohm's Law — resistance per cm of a given wire" },
  { id: 'lab-phy-7', subject: 'Physics', classLevel: '12', title: 'Metre Bridge — unknown resistance & specific resistance' },
  { id: 'lab-phy-8', subject: 'Physics', classLevel: '12', title: 'Concave Mirror & Convex Lens — focal length determination' },
  { id: 'lab-phy-9', subject: 'Physics', classLevel: '12', title: 'Glass Prism — angle of minimum deviation (i–d curve)' },
  { id: 'lab-phy-10', subject: 'Physics', classLevel: '12', title: 'p-n Junction Diode — forward & reverse characteristics' },

  // Chemistry (Class 11 + 12)
  { id: 'lab-chem-1', subject: 'Chemistry', classLevel: '11', title: 'Acid-Base Titration — Na₂CO₃ vs HCl / Oxalic acid vs NaOH' },
  { id: 'lab-chem-2', subject: 'Chemistry', classLevel: '11', title: 'Systematic Qualitative Salt Analysis (cation & anion identification)' },
  { id: 'lab-chem-3', subject: 'Chemistry', classLevel: '12', title: 'Redox Titration — KMnO₄ vs Oxalic acid' },
  { id: 'lab-chem-4', subject: 'Chemistry', classLevel: '12', title: "Redox Titration — KMnO₄ vs Mohr's Salt" },
  { id: 'lab-chem-5', subject: 'Chemistry', classLevel: '12', title: 'Functional Group Tests — alcohols, aldehydes, ketones, carboxylic acids, amines' },

  // Botany (Class 11 + 12)
  { id: 'lab-bot-1', subject: 'Botany', classLevel: '11', title: 'T.S. of Dicot & Monocot Stem / Root identification' },
  { id: 'lab-bot-2', subject: 'Botany', classLevel: '11', title: 'Study of Mitosis in Onion Root Tip' },
  { id: 'lab-bot-3', subject: 'Botany', classLevel: '12', title: 'Study of Pollen Germination on a slide' },
  { id: 'lab-bot-4', subject: 'Botany', classLevel: '12', title: 'Isolation of DNA from plant material (spinach/banana/papaya)' },
  { id: 'lab-bot-5', subject: 'Botany', classLevel: '12', title: 'Ecological adaptations — hydrophytes & xerophytes specimens' },

  // Zoology (Class 11 + 12)
  { id: 'lab-zoo-1', subject: 'Zoology', classLevel: '11', title: 'Spotters — invertebrate & vertebrate specimen identification' },
  { id: 'lab-zoo-2', subject: 'Zoology', classLevel: '11', title: 'Biochemical tests — starch, glucose, protein, lipid detection' },
  { id: 'lab-zoo-3', subject: 'Zoology', classLevel: '12', title: 'Study of T.S. of Testis & Ovary slides' },
  { id: 'lab-zoo-4', subject: 'Zoology', classLevel: '12', title: 'Common disease-causing organisms (Entamoeba, Plasmodium, Ascaris)' },
  { id: 'lab-zoo-5', subject: 'Zoology', classLevel: '12', title: 'Human Pedigree Analysis charts' },
];
