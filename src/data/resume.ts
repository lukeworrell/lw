// Single source of truth for resume content, shared between the on-page
// About resume (src/pages/about.astro) and the standalone print page
// used to generate public/resume.pdf (src/pages/resume-print.astro).
// Edit this file, not either page directly, so the two never drift.

export const name = 'Luke Worrell';

export const synopsis =
  "I'm a designer trained in architecture who uses drawing, modeling and visualization to get people " +
  "to believe in an idea before it exists. I'm most interested in the problems I don't have an answer " +
  "to yet. Outside of architecture, I enjoy making music with friends and being outside.";

export interface ResumeEntryData {
  subject: string;
  qualifier?: string;
  date: string;
  bullets?: string[];
}

export const experience: ResumeEntryData[] = [
  {
    subject: 'Ziegler Cooper Architects',
    qualifier: 'Architectural Intern | Houston, Texas',
    date: 'May 2025 – Present',
    bullets: [
      'Produced the client-facing visuals, including renderings, AI imagery, and presentations, that carried unbuilt projects to clients, donors, and municipal review. Developed campus master plans for several church clients, phasing worship, schools, and site programs. Worked on projects from proposal pursuit through construction administration and final punch walk.',
    ],
  },
  {
    subject: 'Altar Group PLLC',
    qualifier: 'Architectural Intern | Tomball, Texas',
    date: 'May 2023 – August 2024',
    bullets: [
      'Drafted and rendered projects alongside architects and engineers; completed permitting documents and site visits',
    ],
  },
];

export const education: ResumeEntryData[] = [
  {
    subject: 'Texas A&M University',
    qualifier: 'B.S. Architecture | Summa Cum Laude, 3.97 GPA',
    date: 'December 2026',
    bullets: ['Charles F. Dean Memorial Scholarship, College of Architecture (2024)'],
  },
];

export interface SkillGroup {
  label: string;
  items: string;
}

export const skills: SkillGroup[] = [
  {
    label: 'Modeling + Documentation',
    items: 'Rhino | Revit (Autodesk Certified User) | AutoCAD | SketchUp | Grasshopper (working knowledge)',
  },
  {
    label: 'Visualization',
    items: 'Enscape | Lumion | Twinmotion | AI-assisted visualization',
  },
  {
    label: 'Presentation',
    items: 'InDesign | Photoshop | Illustrator | Physical model making',
  },
];

export const service: ResumeEntryData[] = [
  {
    subject: 'Restoration Church Bryan',
    qualifier: 'Worship Team Member | Volunteer Leader, Refuge (2025)',
    date: '2024 – Present',
    bullets: ['Cajon player for Sunday and Worship Night services; led an after-school program serving underprivileged children.'],
  },
];

export const music: ResumeEntryData[] = [
  { subject: 'Texas A&M Jazz Band', qualifier: 'Drum Set', date: 'Fall 2026' },
  { subject: 'Triangle Storage Band', qualifier: 'Drum Set', date: 'Fall 2025' },
];

export const awards: ResumeEntryData[] = [
  {
    subject: 'Technology Student Association',
    date: '2022 – 2023',
    bullets: [
      '12th Place, National CAD On-Site Competition (2023)',
      'Three first-place State awards in CAD and presentation board composition',
    ],
  },
];

export const contact = {
  phone: '281-466-9809',
  email: 'lukeh.worrell@gmail.com',
};
