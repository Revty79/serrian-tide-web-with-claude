import type { PageHelp } from "@/features/guidance/page-help";

/** Help for the pages this project adds. The first matching address wins, so narrower addresses come first. */
const guides: [RegExp, PageHelp][] = [
  [/^\/shop\/sell(?:\/|$)/, { title: "Creator Workspace", introduction: "Prepare something to sell, send it for review and follow what it earns.", steps: ["Create a product and fill in its shop listing.", "Add what customers receive: files, or a World, Adventure or series you own.", "Set a price or offer it free, then send it for review.", "Once approved, it appears in the Shop."], topics: {
    "Versions": "Customers keep access to what they bought. A new version goes through review first, and the current version stays on sale until the new one is approved.",
    "What customers receive": "Files are downloads. A World gives the buyer permission to use it in their own Campaigns. Your original stays yours, and their Campaign copy is separate.",
    "Earnings": "Each sale records the share that applied on that day, so a later change to the rules never alters an old sale. The Website Owner arranges payouts and records them here.",
  } }],
  [/^\/shop(?:\/|$)/, { title: "The Shop", introduction: "Find Worlds, Adventures, books and other material for your table. The shops inside a Campaign are separate and use game money.", steps: ["Browse or search, then open a product to see what's included.", "Add it to your cart and check out.", "Open My Library to download files or use a World."], topics: {
    "My Library": "Everything you own is here for as long as the site runs, including free products and gifts from staff.",
    "Using a World": "After you buy a World, choose it as the source when you create a Campaign. Your Campaign gets its own copy.",
    "Orders and refunds": "Open an order to see its receipt or ask for a refund. Staff read each request and answer it there.",
    "Test payments": "While the site shows a test payment page, no money moves and no card is needed.",
  } }],
  [/^\/profile\/settings(?:\/|$)/, { title: "Account Settings", introduction: "Change how other members see you, your password, and how much the site moves.", steps: ["Edit your name or bio and save.", "Add a portrait. It shows in Friends & Privacy.", "Change your password, or sign out your other devices."], topics: {
    "Your username": "It never changes, because people and records refer to it. Your name can change at any time.",
    "Who sees this": "Your friends, and members who can find you in a search. People you've blocked don't.",
    "Less motion": "Still scenes stops the moving pictures. Less motion everywhere also stops small effects. The choice follows you when you sign in on another device.",
  } }],
  [/^\/profile\/membership(?:\/|$)/, { title: "Your Membership", introduction: "See your plan, how much room you have, and what renews next.", steps: ["Check how many Campaigns, Worlds and files you have room for.", "Choose a membership, or add extra hosting to the one you have.", "Cancel or change it under Renewals."], topics: {
    "Extra hosting": "Adds Campaigns, Worlds or storage to any plan. Storage is one shared total for everything you upload.",
    "Changing or canceling": "A canceled membership lasts until the end of the time you've paid for. A change of plan starts at the next renewal.",
    "Going over your room": "Nothing you made is deleted or locked. You can't add more until there's room again.",
  } }],
  [/^\/commons\/people(?:\/|$)/, { title: "Friends & Privacy", introduction: "Find people, keep a friends list and decide who can start a conversation with you.", steps: ["Search for someone and send a friend request.", "Answer requests you've received.", "Choose who can message you and whether you can be found in a search."], topics: {
    "Blocking": "You stop seeing the other person's messages in shared rooms, and neither of you can write to the other. They aren't told. Campaign rooms keep working, so a game isn't interrupted.",
    "Reporting": "Use Report beside a message in chat. Moderators see that message and what you wrote about it.",
    "Existing conversations": "These choices decide who can start a conversation. Block someone to end one that's already open.",
    "Online status": "People see that you're online while you have The Commons or a Campaign conversation open. Do not disturb also turns off your new-message counts. Invisible shows you as away from the site.",
    "Mentions": "Writing @ and someone's username in a shared or Campaign room sends them a notice. They only get it if they can read that room.",
  } }],
  [/^\/commons\/notices(?:\/|$)/, { title: "Notices", introduction: "See who mentioned you, who wants to be friends, and what moderators did with your messages.", steps: ["Open a mention to go to its conversation.", "Answer friend requests under Friends & Privacy."], topics: {
    "Turning mentions off": "Clear “Tell me when someone mentions me” under Friends & Privacy.",
    "What's kept": "Notices you've read are removed after 90 days. The messages themselves stay.",
  } }],
  [/^\/admin\/transfer(?:\/|$)/, { title: "Migration Center", introduction: "Bring accounts, Worlds, Campaigns, Characters and libraries here from the original site. The original is only read.", steps: ["Choose a backup file made with pg_dump, or upload one.", "Read the comparison. Nothing changes until you confirm.", "Choose Copy everything the first time. Later, bring in only what changed.", "Copy the original's storage folder too. Pictures and maps aren't part of a database backup."], topics: {
    "Copy everything": "Replaces this site's content with an exact copy of the original's, then compares every record. This site's previous database is kept.",
    "Bringing in changes": "Adds and changes only what is different on the original since the last transfer. Your work here is kept. If both sites changed the same record, it waits under Records to review.",
    "Signing in afterward": "People keep their usernames and passwords. Everyone signs in again once.",
  } }],
  [/^\/admin\/store(?:\/|$)/, { title: "Shop management", introduction: "Manage official products, reviews, orders, refunds, promotions and the rules of the Shop.", steps: ["Create official products and categories.", "Review what creators send in before it goes on sale.", "Answer refund requests and record creator payouts.", "The Website Owner sets the rules."], topics: {
    "Undecided rules": "An empty rule means nobody has decided it yet. The Shop says so and doesn't fill in a number of its own.",
    "Refunds": "Choose whether the customer keeps access, unless the Website Owner has set one rule for everyone. The creator's share is taken back in proportion.",
    "Past sales": "New prices and shares apply to new orders only.",
  } }],
  [/^\/admin\/memberships(?:\/|$)/, { title: "Membership management", introduction: "Set what each plan costs and includes, and give memberships or hosting to someone.", steps: ["Edit a plan's price and room.", "Set prices for extra hosting.", "Give a membership with a reason and an end date if you want one."], topics: {
    "Changing a price": "People who already subscribe keep their price until their next renewal.",
    "Given by staff": "A gift works like a paid membership without a charge. Your name and reason stay in the Activity History.",
  } }],
  [/^\/admin\/community(?:\/|$)/, { title: "Community moderation", introduction: "Read reports, pause someone's posting and look after the shared rooms.", steps: ["Open a waiting report and read the message.", "Hide the message, pause the member or close the report.", "Add, rename or close shared rooms."], topics: {
    "Pauses": "A paused member can read The Commons and still talk in their Campaign rooms. A pause can end by itself on a date you choose.",
    "Private messages": "You see a private message only when someone in that conversation reports it.",
  } }],
  [/^\/admin\/staff(?:\/|$)/, { title: "Staff Roles", introduction: "Give people exactly the work they need, without making them administrators.", steps: ["Create a role and choose what it can do.", "Give the role to someone in User Management.", "Retire a role to end it for everyone at once."], topics: {
    "Website Owner": "One account owns the site. Only the owner changes staff roles, Shop rules and transfers, and only the owner can hand ownership to someone else.",
    "Administrators": "Administrators already have every staff permission.",
  } }],
  [/^\/admin\/system(?:\/|$)/, { title: "System", introduction: "Check the database, disk space and backups, and release the official libraries.", steps: ["Look for anything marked as needing attention.", "Choose Back up now before a large change.", "Mark the official libraries so members can see them."], topics: {
    "Official libraries": "Races, Creatures, Skills and Items that come with Serrian Tide stay hidden from members until an administrator marks them official. This changes only that mark, never the content.",
    "Restoring a backup": "This is done on the server with npm run backup -- restore. The database it replaces is kept.",
  } }],
  [/^\/admin\/history(?:\/|$)/, { title: "Activity History", introduction: "See who changed what in Administration, when, and why.", steps: ["Search by person or subject.", "Open an entry to compare the values before and after."], topics: {
    "Permanent record": "No page edits or removes these entries.",
  } }],
];

export const platformHelp = (pathname: string) => guides.find(([address]) => address.test(pathname))?.[1];

/** Topics this project adds to help the original already has. */
const addedTopics: Record<string, PageHelp["topics"]> = {
  worlds: {
    "What exists in a World": "Open Races, Creatures & Items to list what lives and can be found there. A new Campaign set in the World starts with that list. Leave a part empty to keep that whole library open. Campaigns you already have don't change.",
    "Dates for Races, Creatures and items": "Choose Add a date to record when something first appeared, was discovered, died out or returned. The date becomes an entry in the World's History, or you can connect an entry you've already written.",
  },
  campaign: {
    "Choosing a World": "The World comes first on Create Campaign because it fills in the Races, Creatures, items, systems and currency. No World is always fine: every library stays open. You can change anything it filled in, and the World itself never changes.",
    "Show everything": "With a World chosen, each part shows only what exists there. Show everything opens your whole library for that part.",
    "Starting World year": "Things that first appear after that year, or are already gone by then, are left out. Something discovered later was there all along, so it stays.",
  },
};
export const withAddedTopics = (key: string, guide: PageHelp): PageHelp => addedTopics[key] ? { ...guide, topics: { ...addedTopics[key], ...guide.topics } } : guide;
