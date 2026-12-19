/** Screens of the real app, filled with made-up businesses. Files: public/images/product/<id>.webp and <id>-phone.webp. */
export const PRODUCT_TOUR = [
  {
    id: "list",
    tab: "Your list",
    title: "See the best businesses first",
    text: "Every business gets a score out of 100: half for how easy it is to reach, half for what you could help with. Filter by what is missing, area, contact details, stage or follow-up date.",
    alt: "A list of restaurants with phone numbers, emails, what to fix, follow-up dates and scores",
  },
  {
    id: "report",
    tab: "What they need",
    title: "Know what to offer before you write",
    text: "We open the first page of each website and check the padlock, phone layout, speed, booking, Google text and more. You see what is missing and a service you could offer for it.",
    alt: "A business report that lists website problems and a service to offer for each one",
  },
  {
    id: "proposal",
    tab: "Proposal",
    title: "Send a proposal with your own logo",
    text: "The first draft is filled in from what we found. Change the words, add your prices and logo, and save it as a PDF.",
    alt: "A proposal with findings, suggested work, prices and next steps",
  },
  {
    id: "followups",
    tab: "Follow-ups",
    title: "Never forget who to contact",
    text: "Opening a message sets a reminder for 3 days later. See who is late, who is due today, and how many businesses replied or became customers.",
    alt: "A page with late, today and upcoming follow-ups",
  },
] as const;
