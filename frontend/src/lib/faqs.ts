/** Shared by the landing page and its FAQPage structured data. Keep answers true to the product. */
export const FAQS = [
  {
    q: "Do I need any technical skills or setup to use Toolyconvert Leads?",
    a: "No. There is nothing to install: it works in your browser. Type a business type and a city, review the list of businesses we find, then message them or download the list as a spreadsheet.",
  },
  {
    q: "Where does the business data come from?",
    a: "Each search reads two free public sources for the area you choose: OpenStreetMap and Overture Maps, which is updated every month. Then we open each business's own website for emails, phone numbers and social links. Coverage is best in larger cities and varies by country and business type.",
  },
  {
    q: "How does 1-click WhatsApp and email outreach work?",
    a: "Phone numbers are formatted with their country code (+1, +44, +91, +971 and so on). Open a business, pick Email or WhatsApp, choose a Day 1, Day 3 or Day 7 message, and press Open: it opens WhatsApp or your email app with the message already written. Nothing is sent without you.",
  },
  {
    q: "What comes inside the Excel and CSV download?",
    a: "Business name, type, stage, follow-up date, phone, WhatsApp link for mobile numbers, email, website, best way to contact, owner name when it is public, address, opening hours, social links, lead score, what we noticed, what you could offer, and a ready-made email and WhatsApp message. CSV is free; Excel (.xlsx), with separate sheets for leads, messages and a summary, comes with any credit pack.",
  },
  {
    q: "What if a business has no email at first?",
    a: "With any credit pack you can press Check again on a business: we read its contact and about pages for extra emails and WhatsApp links, and check the website again.",
  },
  {
    q: "How do credits work?",
    a: "One credit shows one business in full. New accounts get 25 free credits once the email is confirmed. A search that finds nothing, or that fails, costs nothing. Opening a business again, writing messages, follow-ups, proposals and downloads cost no extra credits. Packs are one-time payments, and credits never expire.",
  },
  {
    q: "Can I get a refund?",
    a: "Yes, for a pack you have not used: ask within 7 days of buying it and you get all of it back. Once you use credits from a pack it is not refunded, but the credits you have left stay on your account.",
  },
  {
    q: "What does the score mean?",
    a: "It is out of 100. Up to 50 points are for how easy a business is to reach, such as a public email, a phone number or the owner's name. Up to 50 are for things you could help with, such as no website or a site that is hard to use on a phone. Open any business to see every point.",
  },
  {
    q: "Are the phone numbers and emails checked?",
    a: "We check that a phone number is valid for its country and that the part of an email after the @ can receive mail, and we show the date. We do not call or write to anyone, so a number can still be out of use. Public information changes.",
  },
  {
    q: "How do you know what a business needs?",
    a: "We open the first page of its website and check simple things: the secure padlock, the phone layout, speed, booking or ordering, the text Google shows, visitor tracking and the year in the footer. These are automatic checks with fixed rules, not guesses by AI. Have a quick look yourself before you mention something.",
  },
  {
    q: "How do I keep getting new clients, not the same list again?",
    a: "Turn any finished search into a Lead Watch. We run it again every day, every 3 days or every week and keep only businesses you don't have yet. You pay 1 credit per new lead, never more than the limit you set per check, and a check that finds nothing new costs nothing. The free trial includes 1 watch; any credit pack allows up to 20.",
  },
  {
    q: "Can I search outside the United States?",
    a: "Yes. Searches work worldwide, including India, the UK, the UAE, Canada, Australia, Europe and Singapore, with 12 built-in industries plus any custom business keyword.",
  },
];

/** The ones people ask before trying it. The help page has all of them. */
export const HOME_FAQS = [
  "Where does the business data come from?",
  "How do credits work?",
  "Can I get a refund?",
  "What does the score mean?",
  "Are the phone numbers and emails checked?",
  "Can I search outside the United States?",
].flatMap((q) => FAQS.filter((f) => f.q === q));
