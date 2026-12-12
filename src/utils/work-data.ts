export interface Works {
  name: string;
  duration: string;
  description: string;
  bullets?: string[];
  link: string;
}

export const workData: Works[] = [
  {
    name: "belo - Technical Product Manager",
    duration: "Feb 2026 - Present",
    description:
      "Own the roadmap and OKRs for the cross-border payments squad of a regulated fintech with 4M+ users. My OKR format became the company standard for every squad.",
    bullets: [
      "Found a ~50% drop in the take rate of a payment rail that nobody had flagged; the analysis triggered the pricing review.",
      "Ran the first quantitative analysis of the cross-border segment (48% of active users, 74% of volume); it redefined the squad's focus.",
      "Defined the deposit pricing principle the company adopted as a guideline.",
      "Designed the multi-provider routing strategy that became a company-level quality KR.",
      "Stopped a four-year analytics contract priced at twice the incumbent tool and led the evaluation of alternatives.",
      "Took a new-country payment integration from kickoff to internal release in 11 days, with account opening in about 4 seconds.",
      "Turned a one-off regulatory requirement into a reusable localization capability, shipped the same day.",
      "Run planning and architecture decisions for a squad without a tech lead.",
    ],
    link: "https://www.belo.app",
  },
  {
    name: "belo - Frontend & Mobile Lead",
    duration: "Feb 2022 - Feb 2026",
    description:
      "Led the frontend and mobile teams of a fintech operating in several countries, from the first React Native commit to a team running two app stores.",
    bullets: [
      "Led the rewrite of the belo app from Flutter to React Native in five months, for an app now used by 4M+ people.",
      "Built and managed the frontend and mobile teams: hiring, 1:1s, performance reviews, mentoring.",
      "Owned mobile architecture and performance on iOS and Android.",
      "Shipped the web side too: SEO, the BeloPay transaction web app and an internal compliance dashboard.",
    ],
    link: "https://www.belo.app",
  },
  {
    name: "i1n (side project)",
    duration: "Feb 2026 - Present",
    description:
      "Localization infrastructure for React and React Native stacks that decouples translation management from deploy cycles. Solo: product, backend, frontend, CLI and npm package.",
    link: "https://i1n.ai",
  },
  {
    name: "Navent",
    duration: "May 2021 - Jan 2022",
    description:
      "Frontend developer on Zonaprop and Imovelweb, high-traffic real estate platforms built with React. Worked in agile teams on user experience and performance.",
    link: "https://www.navent.com/",
  },
  {
    name: "Aconpy",
    duration: "Feb 2021 - May 2021",
    description:
      "Sole frontend developer of Paiddly, a virtual wallet. Owned the project from the first line of code to design decisions and deployment.",
    link: "https://www.aconpy.com/",
  },
];
