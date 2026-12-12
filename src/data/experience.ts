/**
 * EXPERIENCE, EDUCATION, LEADERSHIP — single source of truth.
 * ADD A NEW EXPERIENCE: copy an object in `workExperience` and edit it.
 * Dates are intentionally omitted until confirmed (per content rules).
 */

export interface ExperienceEntry {
  id: string;
  title: string;
  organization: string;
  location?: string;
  focus?: string;
  date?: string;
  relatedProject?: string;
  description?: string[];
  responsibilities: string[];
  emphasis: "primary" | "brief";
}

export const researchExperience: ExperienceEntry[] = [
  {
    id: "york-lig",
    title: "Undergraduate Research Assistant",
    organization: "York University — Lassonde School of Engineering",
    location: "Toronto, Ontario",
    focus: "Design of experiments (DOE) and laser-induced graphene fabrication.",
    relatedProject: "lig-research",
    responsibilities: [
      "Helped plan experiments for laser-induced graphene fabrication",
      "Compared substrate materials and processing methods across published studies",
      "Identified variables for the design of experiments (DOE), including laser power, scan speed and line spacing",
      "Compared reported sensor sensitivity and response times",
      "Prepared technical summaries and presented findings to the research group",
    ],
    emphasis: "primary",
  },
];

export const workExperience: ExperienceEntry[] = [
  {
    id: "arbalest-mechanical",
    title: "Mechanical Team Member",
    organization: "Arbalest Rocketry · York University",
    responsibilities: ["Modelled a fixture in SolidWorks and helped machine parts for the ground test stand."],
    description: [
      "I worked on the tank inverter, a fixture the team uses to reposition a cylinder during ground testing. I built the SolidWorks assembly around parts we already had, put together a bill of materials and worked with the team lead to identify what we still needed to order.",
      "I also helped machine parts in the shop. Working on both the model and the hardware made me think about the order of assembly and how much room we’d have to work once the parts were in place.",
    ],
    emphasis: "primary",
  },
  {
    id: "york-machine-shop",
    title: "Machine Shop Experience",
    organization: "York University",
    responsibilities: ["Gained hands-on machining experience in York’s machine shop."],
    emphasis: "primary",
  },
  {
    id: "brampton-election",
    title: "Location Supervisor, 2026 Municipal Election",
    organization: "City of Brampton",
    location: "Brampton, Ontario",
    responsibilities: ["Coordinated polling site setup, voter flow, and closing."],
    description: [
      "I supervised a polling location during Brampton’s 2026 municipal election. Before opening, I coordinated setup with election staff and checked our supplies and equipment. Once voting began, I directed voters, answered questions and helped staff resolve issues as they came up.",
      "When we needed extra support with staffing or equipment, I contacted the Ward Manager or Election Office. At closing, I coordinated the team’s final checks and helped secure the ballots, documents and equipment.",
    ],
    emphasis: "primary",
  },
  {
    id: "gore-meadows",
    title: "Concessions Attendant",
    organization: "City of Brampton — Gore Meadows Community Centre",
    location: "Brampton, Ontario",
    responsibilities: [
      "Served customers at the Gore Meadows concession counter",
      "Took orders and processed payments",
      "Kept food preparation and service areas clean",
      "Worked with teammates to keep orders moving during busy shifts",
    ],
    emphasis: "primary",
  },
  {
    id: "plasp-it",
    title: "Information Technology Intern",
    organization: "PLASP Child Care Services · Head Office",
    responsibilities: ["Configured tablets, updated software and organized records."],
    description: [
      "At PLASP’s head office, I prepared tablets for staff to use. I reprogrammed and configured devices, helped install software updates and worked through the same setup steps across multiple tablets.",
      "I also entered and organized records and helped with basic data analysis. That work taught me how much small inconsistencies matter when someone else needs to find or compare information across many entries.",
    ],
    emphasis: "primary",
  },
];

export const education = [
  {
    institution: "York University",
    school: "Lassonde School of Engineering",
    credential: "Bachelor of Engineering in Mechanical Engineering",
    location: "Toronto, Ontario, Canada",
    details: [
      "Engineering design",
      "Solid mechanics",
      "Physics and calculus",
      "Programming",
      "Engineering economics",
      "Project management",
      "Computer-aided design",
      "Technical communication",
      "Experimental research",
    ],
  },
  {
    institution: "Turner Fenton Secondary School",
    school: "International Baccalaureate studies",
    credential: "Secondary education",
    location: "Brampton, Ontario, Canada",
    details: ["Higher-level Mathematics, English and Chemistry", "Physics, French and Global Politics"],
  },
];

/**
 * LEADERSHIP — Orientation Week Leader (York University) is gated behind
 * siteConfig.confirmed.orientationLeader. Confirm the role was officially
 * accepted/completed before enabling.
 */
export const leadership: ExperienceEntry[] = [
  {
    id: "york-orientation",
    title: "Orientation Week Leader",
    organization: "York University",
    responsibilities: [
      "Welcome new students and support orientation activities",
      "Answer student questions and communicate university resources",
      "Work with an orientation team to encourage participation",
    ],
    emphasis: "primary",
  },
];

/**
 * CERTIFICATIONS — all gated behind siteConfig.confirmed.certifications.
 * Confirm each was successfully completed (and its exact title) before enabling.
 */
export const certifications = [
  "Standard First Aid and CPR-C",
  "Food Handler Certification",
  "WHMIS training",
  "Laboratory safety training",
  "Laser safety orientation",
];
