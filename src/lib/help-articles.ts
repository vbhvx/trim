export interface HelpArticle {
  id: string;
  title: string;
  category: "Getting started" | "Imports and reconciliation" | "Recommendations and savings" | "Account and security" | "Billing";
  body: string;
}

export const HELP_ARTICLES: HelpArticle[] = [
  { id: "first-import", category: "Getting started", title: "Import your first CSV", body: "Open CSV Imports, pick the file type (subscriptions, invoices, usage or licenses), paste or load the CSV and stage it. Trim previews accepted, rejected and duplicate rows. Only committed rows are saved. A sample template is built into the page." },
  { id: "first-analysis", category: "Getting started", title: "Run your first cost analysis", body: "Open Recommendations and run the analysis. Trim applies deterministic rules (idle seats, duplicate tools, overlapping AI spend, billing mismatches) to your imported data and lists what it finds with the evidence and the estimated saving." },
  { id: "workspaces", category: "Getting started", title: "Workspaces and roles", body: "A workspace is an organization: its vendors, subscriptions, invoices and savings are private to its members. Your role in the workspace (owner, admin, finance manager, engineering manager, IT admin or viewer) decides what you can do. Use the role menu in the top bar to see how each role behaves." },
  { id: "csv-formats", category: "Imports and reconciliation", title: "Which CSV columns are expected?", body: "Each import type shows a sample header row. Subscriptions need vendor, product, interval, currency and amount; invoices need an invoice number, vendor, date and totals; usage needs a date, quantity and cost. Rows that do not parse are rejected and listed with the reason." },
  { id: "duplicates", category: "Imports and reconciliation", title: "How duplicates are handled", body: "Rows that match an existing record are counted as duplicates and skipped, so importing the same file twice does not double your spend." },
  { id: "reconciliation", category: "Imports and reconciliation", title: "Invoice reconciliation", body: "Trim compares each invoice with the subscription it belongs to and flags a mismatch when the billed amount differs from the expected amount. Review the discrepancy, then resolve or dismiss it." },
  { id: "recommendation-flow", category: "Recommendations and savings", title: "From recommendation to verified saving", body: "A recommendation moves from New to Under review, Approved, In progress and Implemented. After implementation, verify the saving against the next invoices: the realized amount is recorded with its evidence, so reported savings are provable." },
  { id: "integrations", category: "Recommendations and savings", title: "Connect an integration", body: "Open Integrations, choose a provider and paste an API token. Your plan limits how many integrations you can connect. Locked options on a lower plan link to Billing." },
  { id: "verify-email", category: "Account and security", title: "Verify your email", body: "Use the link in the verification email, or choose Resend verification email from the banner at the top of the app. You need a verified email to create API keys and to turn on emailed sign-in codes." },
  { id: "2fa", category: "Account and security", title: "Turn on two-factor authentication", body: "Open Security. Add the setup key to an authenticator app, enter the code, and save your recovery codes. You can also turn on emailed codes once your email is verified." },
  { id: "recovery", category: "Account and security", title: "Lost your authenticator?", body: "On the two-factor screen choose Recovery code and enter one of the codes you saved. Each code works once. Regenerate a fresh set in Security afterwards." },
  { id: "forgot", category: "Account and security", title: "Reset a forgotten password", body: "Choose Forgot password on the login page and enter your email. The link works once, expires in an hour, and signs you out everywhere when you set a new password." },
  { id: "api-keys", category: "Account and security", title: "Use an API key", body: "Create a key in Security, then send Authorization: Bearer <key> with calls to /api/v1 endpoints such as /api/v1/costs/summary or /api/v1/subscriptions. A key acts as you inside the workspace it was created in, and stops working when revoked or when the account is deactivated." },
  { id: "deactivate", category: "Account and security", title: "Deactivate or delete your account", body: "Deactivating signs you out everywhere and pauses API keys but keeps your data; log in again to reactivate. Deleting permanently removes your account and API keys, and any workspace where you are the only member. Workspaces with other members stay, and ownership passes to another member. Both need your password." },
  { id: "plans", category: "Billing", title: "Plans and limits", body: "Free, Plus and Pro differ only in usage limits: tracked subscriptions, CSV imports per month, integrations and API keys. Billing in this build is simulated: no card is charged and no money moves." },
  { id: "cancel", category: "Billing", title: "Cancel or change your plan", body: "Open Billing. Upgrades apply immediately. Cancelling keeps the plan until the end of the period, then moves you to Free. You can resume before then." },
];

export function searchArticles(query: string): HelpArticle[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return HELP_ARTICLES;
  return HELP_ARTICLES.filter((a) => {
    const text = `${a.title} ${a.category} ${a.body}`.toLowerCase();
    return terms.every((t) => text.includes(t));
  });
}
