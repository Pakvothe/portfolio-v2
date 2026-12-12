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
      "Roadmap and OKRs for payments: every transaction in the app, local and cross-border. My OKR format is now the standard for every squad.",
    bullets: [
      "Found a ~50% drop in a payment rail's take rate, which led to a pricing review.",
      "Showed that cross-border users were 48% of active users and 74% of volume. The squad refocused on them.",
      "Wrote the deposit pricing principle the company now follows.",
      "Designed multi-provider routing, now a company KR.",
      "Stopped a four-year analytics contract at twice the cost of our current tool.",
      "Launched payments in a new country in 11 days, with account opening in about 4 seconds.",
      "Turned a one-off regulatory requirement into reusable localization, shipped the same day.",
      "Lead planning and architecture for a squad without a tech lead.",
    ],
    link: "https://www.belo.app",
  },
  {
    name: "belo - Frontend & Mobile Lead",
    duration: "Feb 2022 - Feb 2026",
    description:
      "Led the frontend and mobile teams, from the first React Native commit to releases on both app stores.",
    bullets: [
      "Rewrote the belo app from Flutter to React Native in five months.",
      "Hired and managed the team: 1:1s, performance reviews and mentoring.",
      "Owned mobile architecture and performance on iOS and Android.",
      "Also shipped web: SEO, the BeloPay web app and an internal compliance dashboard.",
    ],
    link: "https://www.belo.app",
  },
  {
    name: "i1n (side project)",
    duration: "Feb 2026 - Present",
    description:
      "Localization for React and React Native, with translations managed outside the deploy cycle. Built alone: product, backend, frontend and CLI.",
    link: "https://i1n.ai",
  },
  {
    name: "Navent",
    duration: "May 2021 - Jan 2022",
    description:
      "Frontend developer on Zonaprop and Imovelweb, two high-traffic real estate sites built with React.",
    link: "https://www.navent.com/",
  },
  {
    name: "Aconpy",
    duration: "Feb 2021 - May 2021",
    description:
      "Only frontend developer on Paiddly, a digital wallet, from the first commit to deployment.",
    link: "https://www.aconpy.com/",
  },
];
