import { getTemplateDefaults } from "./templates-meta.js";

export function uid(prefix = "id") {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createBlankContent() {
  return {
    contact: {
      name: "",
      role: "",
      email: "",
      phone: "",
      location: "",
      website: "",
      linkedin: "",
      github: "",
    },
    sections: [
      {
        id: "profile",
        type: "profile",
        title: "Profile",
        visible: true,
        text: "",
        items: [],
        groups: [],
      },
      {
        id: "experience",
        type: "experience",
        title: "Experience",
        visible: true,
        text: "",
        items: [],
        groups: [],
      },
      {
        id: "education",
        type: "education",
        title: "Education",
        visible: true,
        text: "",
        items: [],
        groups: [],
      },
      {
        id: "skills",
        type: "skills",
        title: "Skills",
        visible: true,
        text: "",
        items: [],
        groups: [],
      },
      {
        id: "languages",
        type: "languages",
        title: "Languages",
        visible: true,
        text: "",
        items: [],
        groups: [],
      },
      {
        id: "projects",
        type: "projects",
        title: "Projects",
        visible: true,
        text: "",
        items: [],
        groups: [],
      },
      {
        id: "links",
        type: "links",
        title: "Links",
        visible: true,
        text: "",
        items: [],
        groups: [],
      },
    ],
  };
}

/**
 * Completely invented fictional persona for "Try example" and automated testing.
 * Includes Nordic & European characters (å ä ö Å Ä Ö é ü) to showcase font coverage.
 */
export function createExampleContent() {
  return {
    contact: {
      name: "Astrid Lindholm",
      role: "Senior Software Engineer",
      email: "astrid.lindholm@example.test",
      phone: "+46 70 555 01 42",
      location: "Göteborg, Sweden",
      website: "astridlindholm.example",
      linkedin: "linkedin.example/in/astrid-lindholm",
      github: "github.example/astrid-lindholm",
    },
    sections: [
      {
        id: "profile",
        type: "profile",
        title: "Profile",
        visible: true,
        text: "Product-minded systems engineer with 7 years of experience building fast, accessible web tools and distributed backends across Nordic fintech and climate-tech teams. Comfortable moving from Rust/WebAssembly engines to crisp browser UIs.",
        items: [],
        groups: [],
      },
      {
        id: "experience",
        type: "experience",
        title: "Experience",
        visible: true,
        text: "",
        items: [
          {
            id: "exp-1",
            role: "Senior Software Engineer",
            organization: "Skärgård Energy Systems AB",
            location: "Göteborg",
            start: "2022",
            end: "Present",
            summary: "Technical lead for real-time grid forecasting dashboards and offline-first field tools.",
            bullets: [
              "Rewrote core time-series aggregation pipeline in Rust, cutting p95 query latency from 420 ms to 38 ms.",
              "Designed a zero-dependency accessibility audit workflow across 14 internal web apps (WCAG 2.2 AA).",
              "Mentored four junior engineers and led weekly architecture reviews for the platform group.",
            ],
          },
          {
            id: "exp-2",
            role: "Full-Stack Developer",
            organization: "Öresund Digital Studio",
            location: "Malmö",
            start: "2019",
            end: "2022",
            summary: "Built customer portals and document generation pipelines for European transport clients.",
            bullets: [
              "Shipped automated multilingual invoicing supporting Swedish, German (München), and French (Café) character sets.",
              "Reduced front-end bundle size by 58% by removing legacy runtime frameworks and introducing clean ES modules.",
            ],
          },
        ],
        groups: [],
      },
      {
        id: "education",
        type: "education",
        title: "Education",
        visible: true,
        text: "",
        items: [
          {
            id: "edu-1",
            degree: "M.Sc. Computer Science & Engineering",
            institution: "Chalmers University of Technology",
            location: "Göteborg",
            start: "2014",
            end: "2019",
            details: "Specialization in Reliable Distributed Systems & Human-Computer Interaction.",
            bullets: [],
          },
        ],
        groups: [],
      },
      {
        id: "skills",
        type: "skills",
        title: "Skills",
        visible: true,
        text: "",
        items: [],
        groups: [
          {
            id: "sg-1",
            label: "Languages",
            items: ["TypeScript", "Rust", "SQL", "Python", "HTML & CSS"],
          },
          {
            id: "sg-2",
            label: "Systems & Web",
            items: ["WebAssembly", "PostgreSQL", "Accessibility", "Playwright", "CI/CD"],
          },
        ],
      },
      {
        id: "languages",
        type: "languages",
        title: "Languages",
        visible: true,
        text: "",
        items: [
          { id: "lang-1", name: "Swedish", level: "Native" },
          { id: "lang-2", name: "English", level: "Fluent" },
          { id: "lang-3", name: "German", level: "Conversational" },
        ],
        groups: [],
      },
      {
        id: "projects",
        type: "projects",
        title: "Projects",
        visible: true,
        text: "",
        items: [
          {
            id: "proj-1",
            name: "VäderGrid Open Telemetry",
            role: "Maintainer",
            date: "2024",
            url: "github.example/astrid-lindholm/vadergrid",
            summary: "Open-source browser visualizer for Nordic wind & solar production datasets.",
            bullets: [],
          },
        ],
        groups: [],
      },
      {
        id: "links",
        type: "links",
        title: "Links",
        visible: true,
        text: "",
        items: [
          { id: "lnk-1", label: "Portfolio", url: "https://astridlindholm.example" },
          { id: "lnk-2", label: "GitHub", url: "https://github.example/astrid-lindholm" },
        ],
        groups: [],
      },
      {
        id: "custom-awards",
        type: "custom",
        title: "Talks & Recognition",
        visible: true,
        text: "",
        items: [
          {
            id: "cust-1",
            heading: "Nordic Web Performance Summit",
            subheading: "Speaker — Åbo / Turku",
            date: "2024",
            details: "Presented practical WebAssembly patterns for instant client-side PDF publishing.",
            bullets: [],
          },
        ],
        groups: [],
      },
    ],
  };
}

export function createDefaultDesign(templateId = "stockholm") {
  return getTemplateDefaults(templateId);
}
