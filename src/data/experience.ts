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
    focus: "Laser-induced graphene sensors, with a focus on humidity sensing.",
    relatedProject: "lig-research",
    responsibilities: [
      "Review academic research related to LIG sensors",
      "Summarize materials and fabrication methods",
      "Compare sensor-performance metrics and readout methods",
      "Assist with experimental planning and design-of-experiments discussions",
      "Learn laser-fabrication principles",
      "Prepare technical summaries and presentations",
    ],
    emphasis: "primary",
  },
];

export const workExperience: ExperienceEntry[] = [
  {
    id: "arbalest-mechanical",
    title: "Mechanical Team Member",
    organization: "Arbalest Rocketry · York University",
    responsibilities: ["Contribute to SolidWorks design and machining for the ground test stand."],
    description: [
      "On Arbalest Rocketry’s Mechanical Team, I’ve contributed to design and machining work for the team’s ground test stand. One of the projects I’ve worked on is the tank inverter, a mechanical fixture that lets the team reposition a cylinder during ground testing. My involvement has given me a chance to work on the design in SolidWorks and spend time in the shop, where I can see how decisions in CAD affect the way parts are made and put together.",
    ],
    emphasis: "primary",
  },
  {
    id: "york-machine-shop",
    title: "Machine Shop Experience",
    organization: "York University",
    responsibilities: ["Hands-on experience in the university machine shop."],
    emphasis: "primary",
  },
  {
    id: "brampton-election",
    title: "Location Supervisor, 2026 Municipal Election",
    organization: "City of Brampton",
    location: "Brampton, Ontario",
    responsibilities: ["Coordinated polling site setup, voter flow, and closing."],
    description: [
      "I supervised a voting location during Brampton’s 2026 municipal election. Before the polls opened, I coordinated the site setup, checked that supplies and equipment were ready, and helped election staff get organized. During voting, I kept an eye on how people were moving through the site, answered general questions, and supported staff when they needed help. When staffing or equipment issues needed attention beyond the site, I communicated them to the Ward Manager or Election Office.",
      "I also coordinated closing procedures and supported the secure handling of ballots, election documents, and equipment. What I enjoyed about the role was the mix of planning and responding in real time. I had to keep the location running smoothly while making sure voters knew where to go and staff knew who to turn to when something came up.",
    ],
    emphasis: "primary",
  },
  {
    id: "gore-meadows",
    title: "Concessions Attendant",
    organization: "City of Brampton — Gore Meadows Community Centre",
    location: "Brampton, Ontario",
    responsibilities: [
      "Serve customers in a recreation-facility environment",
      "Process orders and payments",
      "Maintain cleanliness and food-safety standards",
      "Work effectively during busy periods",
    ],
    emphasis: "primary",
  },
  {
    id: "plasp-it",
    title: "Information Technology Intern",
    organization: "PLASP Child Care Services · Head Office",
    responsibilities: ["Configured tablets and supported software updates and record organization."],
    description: [
      "At PLASP’s head office, I helped prepare tablets for use by reprogramming and configuring devices and supporting software updates. I also worked on data entry, record organization, and basic analysis. The internship gave me a look at how an organization supports its devices alongside the administrative work that goes with them.",
      "I enjoyed the hands-on side of setting up the tablets, and the record work made me pay closer attention to consistency. When you’re working across multiple devices, getting the setup right on one is only part of the job. It also matters that the next device is prepared the same way and that the information people rely on is accurate and easy to find.",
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
