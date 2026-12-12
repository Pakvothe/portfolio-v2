export interface Project {
  name: string;
  description?: string;
  link: string;
}

export const projectsData: Project[] = [
  {
    name: "i1n landing",
    description:
      "Marketing site for i1n with docs, pricing and guides. Built with Astro.",
    link: "https://i1n.ai",
  },
  {
    name: "i1n dashboard",
    description:
      "Dashboard for i1n projects, API keys and usage. Built with Preact and TypeScript.",
    link: "https://dashboard.i1n.ai",
  },
  {
    name: "i1n CLI",
    description:
      "Manage translations from the terminal, with type-safe code generation.",
    link: "https://www.npmjs.com/package/i1n",
  },
  {
    name: "Aconpy landing",
    description:
      "Redesign of the Aconpy site in two days, in plain HTML, CSS and JavaScript.",
    link: "https://www.aconpy.com/",
  },
  {
    name: "QuizzMe app",
    description:
      "Quiz app in React Native, GraphQL and MongoDB, with a Next.js admin. Published on Huawei AppGallery.",
    link: "https://appgallery.huawei.com/#/app/C103845919",
  },
  {
    name: "More projects",
    link: "https://github.com/Pakvothe/",
  },
];
