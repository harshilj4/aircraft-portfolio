/**
 * PROJECTS — single source of truth for every project exhibit.
 *
 * HOW TO ADD A NEW PROJECT:
 *   1. Copy any object below and give it a unique `id`.
 *   2. Fill in only the fields you have — empty/omitted fields are never shown.
 *   3. To add images: drop files into  public/projects/<project-id>/  and list
 *      them in `images` as { src: "/projects/<id>/photo1.jpg", alt: "..." }.
 *   4. To add a YouTube video: paste the video ID (the part after youtu.be/).
 *
 * Order in this array = display order in Recruiter Mode and the cabin.
 */

import { siteConfig } from "./config";

export interface ProjectImage {
  src: string;
  alt: string;
  caption?: string;
}

export interface Project {
  id: string;
  title: string;
  informalName?: string;
  category: string[];
  status: "In development" | "Completed" | "Concept" | "Course project" | "Team project";
  summary: string;
  description: string[];
  goal?: string;
  functions?: string[];
  hardware?: string[];
  software?: string[];
  mechanicalWork?: string[];
  challenges?: string[];
  outcome?: string;
  skills: string[];
  futureImprovements?: string[];
  youtubeId?: string;
  images?: ProjectImage[];
  featured: boolean;
  accent: string; // exhibit accent colour in the 3D cabin
  zone: "projects" | "research" | "comms";
}

export const projects: Project[] = [
  {
    id: "pan-tilt-tracker",
    title: "Computer-Vision Pan-Tilt Tracking Platform",
    informalName: "Laser Tracking Turret Prototype",
    category: ["Mechatronics", "Computer vision", "Mechanical design", "Prototyping"],
    status: "In development",
    summary:
      "A webcam, Python and two Arduino-controlled servos let this platform track a coloured target.",
    description: [
      "I wanted to see how closely a two-axis mount could follow a moving object. For the first tests, I used a green object that stood out against the background.",
      "My Python program reads the webcam feed and measures how far the object is from the centre of the frame. It sends movement commands to an Arduino over a serial connection.",
      "One servo turns the mount left and right. The other tilts it up and down. I’m designing a 3D-printed frame around the actual servo dimensions, with clearance for the wiring.",
      "The challenge is getting the mount to respond quickly without swinging past the object and repeatedly correcting itself.",
    ],
    goal: "Create a responsive physical platform that automatically follows a moving coloured target in two axes.",
    functions: [
      "Capture live webcam video",
      "Detect a selected target colour",
      "Calculate the target position and tracking error",
      "Send commands from Python to an Arduino over serial",
      "Control two servo motors for pan and tilt movement",
      "Keep the target near the centre of the camera frame",
    ],
    hardware: [
      "Laptop webcam",
      "Arduino-compatible controller",
      "Two servo motors",
      "Breadboard and jumper wires",
      "External power supply",
      "3D-printed mechanical components",
      "Low-power visual pointing module (to be integrated)",
    ],
    software: [
      "Python",
      "OpenCV computer vision",
      "Arduino IDE",
      "Serial communication",
      "SolidWorks for mechanical design",
    ],
    mechanicalWork: [
      "Servo mounting geometry",
      "Pan base and tilt support design",
      "Wiring clearance and mechanical clearances",
      "Fillets and structural reinforcement",
      "Component measurement using digital calipers",
      "Fastener planning and 3D-printable part design",
    ],
    challenges: [
      "Keeping the movement stable",
      "Correctly centring the servos",
      "Supplying sufficient external power without back-powering the laptop",
      "Designing mounts around real component dimensions",
      "Reducing tracking delay, overshoot and oscillation",
      "Integrating horizontal and vertical movement",
    ],
    skills: [
      "Mechanical design",
      "CAD modelling",
      "Python",
      "Arduino",
      "Computer vision",
      "Servo control",
      "Serial communication",
      "Electronics",
      "Physical prototyping",
      "3D printing",
      "Iterative design",
    ],
    futureImprovements: [
      "Complete the 3D-printed pan-and-tilt assembly",
      "Integrate the visual pointing module",
      "Improve tracking stability and tune servo response",
      "Reduce latency and improve detection under changing lighting",
      "Add cable management, movement limits and enclosure design",
      "Create an exploded assembly drawing and final demonstration video",
    ],
    youtubeId: "wk9M-Nd7YqA",
    // ADD IMAGES: drop build photos in public/projects/pan-tilt-tracker/ and list them here.
    images: [],
    featured: true,
    accent: "#58e07f",
    zone: "projects",
  },
  {
    id: "rc-airplane",
    youtubeId: "L-_7fKUDGoE",
    title: "Twin-Motor Foam Glider Conversion",
    category: ["Aircraft design", "CAD reconstruction"],
    status: "Completed",
    summary: "I converted a foam glider to twin-motor radio control and later modelled it in SolidWorks.",
    description: [
      "The video shows the converted glider and a ground check of its controls. I made the SolidWorks model after the build as a single part. The view with the canopy removed shows the space available for the battery and receiver.",
      "I used an approximate wingspan of 490 mm and a length of 470 mm for the reconstruction. The electronics and their positions are estimates.",
    ],
    skills: ["SolidWorks", "Mechanical packaging", "RC aircraft"],
    images: [
      { src: "/exhibits/glider-assembled.webp", alt: "Orange twin-motor foam glider with its canopy fitted", caption: "CAD reconstruction · assembled view" },
      { src: "/exhibits/glider-canopy-detail.webp", alt: "Close-up of the glider with the canopy hidden, showing the battery and receiver area", caption: "CAD reconstruction · canopy hidden, with illustrative hardware placement" },
    ],
    featured: true,
    accent: "#c97939",
    zone: "projects",
  },
  {
    id: "impact-test-bench",
    title: "Impact Absorption Test Bench",
    category: ["MECH 2502", "Instrumentation"],
    status: "Course project",
    summary: "Our team built a drop test bench to compare how two cushioning samples slowed a falling carriage. At a 20 cm drop, the pink foam produced 45% less peak deceleration than the blue sponge.",
    description: [
      "We dropped a 115 g carriage onto a 3 cm blue cellulose sponge and a 4 cm pink foam sponge. We ran five drops per sample at 10, 15 and 20 cm, for 30 drops in total.",
      "Two magnets on the carriage passed a Hall-effect sensor on the guide tube. Dividing the 4.5 cm spacing by the time between pulses gave us an estimate of the carriage speed just before contact. We checked that estimate against free fall and found agreement within 3% at all three heights.",
      "We chose an ADXL377 accelerometer because the available 3 g and 16 g sensors would have clipped the impact peaks. LabVIEW recorded the acceleration trace so we could compare peak deceleration and the duration of each impact."
    ],
    images: [
      {
        "src": "/exhibits/impact-setup.webp",
        "alt": "Two sponge samples beside the guide tube, carriage, breadboard and data acquisition unit.",
        "caption": "We tested each sample five times at each of three drop heights."
      },
      {
        "src": "/exhibits/impact-carriage.webp",
        "alt": "Two magnets spaced 4.5 cm apart on the carriage, with an ADXL377 accelerometer on top.",
        "caption": "The magnets let us measure speed just before impact. The accelerometer recorded the stop."
      },
      {
        "src": "/exhibits/impact-daq.webp",
        "alt": "Breadboard connections from the two sensors to an NI USB-6001 data acquisition unit.",
        "caption": "The NI USB-6001 sampled both signals at 10,000 samples per second per channel."
      },
      {
        "src": "/exhibits/impact-labview.webp",
        "alt": "LabVIEW front panel and block diagram for Hall timing, peak deceleration and data logging.",
        "caption": "LabVIEW displayed both signals and saved each drop for comparison."
      }
    ],
    outcome: "At 20 cm, peak deceleration reached 39.3 g on the blue sponge and 21.8 g on the pink foam. Both material and thickness changed, so we could compare the two samples but could not isolate the effect of thickness alone.",
    skills: ["Sensor calibration", "LabVIEW", "Data acquisition", "Experimental design"],
    featured: true,
    accent: "#39797d",
    zone: "projects",
  },
  {
    id: "lig-research",
    title: "Laser-Induced Graphene Research",
    category: ["Materials", "Sensors", "Experimental research", "Laser fabrication"],
    status: "Completed",
    summary:
      "I helped design experiments to study how laser settings affected graphene fabrication.",
    description: [
      "As an undergraduate research assistant at York’s Lassonde School of Engineering, I worked on the design of experiments (DOE) for laser-induced graphene (LIG). We wanted to understand how laser settings and the choice of material affected the tracks left on a sample.",
      "I reviewed published fabrication methods and compared how researchers varied laser power, scan speed and line spacing. I used those comparisons to help plan which settings to vary together and which to keep fixed. The microscope images below show the features we examined, including track width and surface profile.",
      "Humidity sensing was one application I reviewed. I compared sensitivity, response time and recovery time reported in published studies.",
    ],
    functions: [
      "Experimental design and selection of fabrication variables",
      "Comparison of substrate materials and laser-processing methods",
      "Review of scan patterns, focus height and number of passes",
      "Technical summaries and presentations",
    ],
    hardware: [
      "Laser fabrication systems (Snapmaker laser system, Hyrel CO₂ laser system)",
      "Electrical measurement equipment",
    ],
    software: ["Spreadsheet analysis", "Technical literature databases"],
    skills: [
      "Engineering research",
      "Materials research",
      "Sensor technology",
      "Literature review",
      "Experimental planning",
      "Design of experiments",
      "Data comparison",
      "Technical communication",
      "Laser-processing fundamentals",
    ],
    images: [
      { src: "/exhibits/lig-track.webp", alt: "200× microscope image of a dark track with width annotations of 280.97 and 216.89 micrometres", caption: "At 200× magnification, the two marked widths along the track are 280.97 µm and 216.89 µm." },
      { src: "/exhibits/lig-samples.webp", alt: "Labeled array of square research samples mounted on orange strips", caption: "Labelled samples arranged side by side for comparison." },
      { src: "/exhibits/lig-surface.webp", alt: "Three-dimensional microscopy view of a raised track on a copper-coloured background", caption: "A 3D surface profile shows how the track rises above the surrounding material. The axes are in micrometres." },
      { src: "/exhibits/lig-lines.webp", alt: "20× microscope image of parallel dark tracks with a 1,000 micrometre scale bar", caption: "Parallel tracks at 20× magnification. The scale bar represents 1 mm." },
    ],
    featured: true,
    accent: "#c084fc",
    zone: "research",
  },
  {
    id: "plant-watering",
    title: "Automatic Plant Watering System",
    category: ["Embedded systems", "Sensors", "Automation", "Prototyping"],
    status: "Completed",
    summary:
      "An Arduino waters the plant in short bursts and gives the water time to soak in.",
    description: [
      "I built a watering system around an Arduino Nano, a soil moisture sensor and a small pump.",
      "When the moisture reading drops below the threshold, the controller runs the pump for five seconds. It then waits 55 seconds before it can water again.",
      "The pause gives the water time to spread through the soil before the controller decides whether the plant needs more.",
    ],
    hardware: [
      "Arduino",
      "Soil-moisture sensor",
      "Water pump and tubing",
      "Power source",
      "Breadboard / circuit connections",
    ],
    software: ["Arduino IDE", "Arduino programming"],
    skills: [
      "Sensor integration",
      "Embedded programming",
      "Automated control",
      "Circuit wiring",
      "Threshold-based decision making",
      "Prototyping and testing",
    ],
    futureImprovements: [
      "Calibrated soil-moisture readings",
      "Adjustable watering thresholds",
      "Water-level detection and data logging",
      "Improved enclosure and pump protection",
      "Multiple-plant support",
    ],
    youtubeId: "Ik2zGVtEsoc",
    images: [],
    featured: false,
    accent: "#4ade80",
    zone: "projects",
  },
  {
    id: "noise-monitor",
    title: "Noise Monitoring System",
    category: ["Sensors", "Data collection", "Environmental monitoring"],
    status: "In development",
    summary:
      "A small OLED display shows how noisy a campus space is at a glance.",
    description: [
      "We wanted a quick way to tell whether a campus space was quiet enough to study in.",
      "An Arduino reads a microphone sensor and compares the signal with preset thresholds. The OLED shows a plain-language label so you can read the result without interpreting the raw signal.",
      "The labels describe relative noise levels. The microphone hasn’t been calibrated to measure decibels.",
    ],
    hardware: ["Arduino", "Microphone / sound sensor", "Breadboard and wiring", "OLED display"],
    skills: [
      "Sensor integration",
      "Arduino programming",
      "Data collection",
      "Signal interpretation",
      "Hardware troubleshooting",
      "Software planning",
    ],
    youtubeId: "03TQ7miFJfc",
    images: [],
    featured: false,
    accent: "#fbbf24",
    zone: "projects",
  },
  {
    id: "portfolio-website",
    title: "Interactive Aerospace Portfolio Website",
    category: ["Web development", "Creative engineering communication", "3D interaction"],
    status: "In development",
    summary:
      "Explore my engineering work on board a virtual jet or browse it directly in recruiter mode.",
    description: [
      "I built this portfolio around a short flight. You walk across the apron, board the jet and find seat 2A. After takeoff, the cabin becomes a gallery of projects and work experience.",
      "The design challenge was making the cabin easy to navigate with a mouse or a touchscreen. Each exhibit opens a project or role directly, and recruiter mode gives visitors a quicker route to the same work.",
    ],
    software: [
      "Next.js",
      "React",
      "TypeScript",
      "Three.js",
      "React Three Fiber",
      "Tailwind CSS",
      "Framer Motion",
      "Zustand",
    ],
    skills: [
      "Creative direction",
      "Web development",
      "3D interaction",
      "User experience",
      "Responsive design",
      "Performance optimization",
      "Engineering communication",
      "Personal branding",
    ],
    images: [],
    featured: false,
    accent: "#38bdf8",
    zone: "projects",
  },
  {
    id: "coral-vision",
    title: "Coral Vision",
    category: ["Team design project", "UNHack"],
    status: "Completed",
    summary:
      "Our UNHack team developed a concept to help address coral disease.",
    description: [
      "At UNHack, our team chose coral disease as the problem we wanted to tackle. We narrowed our ideas to one proposal, Coral Vision, and presented the concept to the judges.",
    ],
    outcome: siteConfig.confirmed.coralVisionPlacement ? "Placed second at UNHack." : undefined,
    skills: [
      "Teamwork",
      "Rapid problem solving",
      "Concept development",
      "Presentation",
      "Design thinking",
      "Sustainability awareness",
    ],
    images: [],
    featured: false,
    accent: "#2dd4bf",
    zone: "projects",
  },
];

/**
 * SERVO MEASUREMENTS (pan-tilt project) — recorded manually during development.
 * NOT displayed on the site until siteConfig.confirmed.servoMeasurements = true.
 * mountingHoleSpacing: ~54.5 mm, bodyLength: ~40.5 mm, bodyWidth: ~19.9 mm,
 * bodyHeight: ~39 mm, maxHeight: ~44.6 mm, totalLength: ~54.1 mm,
 * mountingHoleDiameter: ~4.7 mm, outputFeatureDiameter: ~5.7 mm
 */

export const featuredProjects = projects.filter((p) => p.featured);
const leadProjects = ["lig-research", "impact-test-bench", "rc-airplane"];
export const orderedProjects = [
  ...leadProjects.map(id => projects.find(project => project.id === id)!),
  ...projects.filter(project => !leadProjects.includes(project.id)),
];

export const getProject = (id: string) => projects.find((p) => p.id === id);

