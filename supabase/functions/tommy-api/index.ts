
import { createClient } from "npm:@supabase/supabase-js@2";

const PROJECT_URL = Deno.env.get("SUPABASE_URL") ?? "";

let secretKeys: Record<string, string> = {};
try {
  secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
} catch {
  secretKeys = {};
}

const ADMIN_KEY =
  secretKeys.default ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders,
  });
}

const allowedCategories = [
  "Double standard",
  "Overrated or underrated",
  "Unpopular opinion",
  "Everyday hypocrisy",
  "Meme court",
];

function choicesFor(category: string): string[] {
  return ["Agree", "Disagree"];
}

function quoteFor(category: string): string {
  if (category === "Double standard" || category === "Everyday hypocrisy") {
    return "Same behaviour. Different excuses. Tommy has questions.";
  }
  if (category === "Overrated or underrated") {
    return "The price tag is loud. The value is on mute.";
  }
  return "The internet has spoken. Tommy is pretending to be surprised.";
}

const aliasA = ["Suspicious", "Petty", "Chaotic", "Unbothered", "Spicy", "Questionable", "Mildly", "Certified", "Unpaid", "Dramatic"];
const aliasB = ["Pigeon", "Potato", "Witness", "Potato", "SideEye", "Intern", "Penguin", "Gremlin", "Judge", "Noodle"];
function makeAlias() {
  const pick = (a: string[]) => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000;
  return `${pick(aliasA)}${pick(aliasB)}${suffix}`;
}
async function getOrCreateAlias(visitorHash: string): Promise<string> {
  const { data: existing, error: readError } = await db.from("court_aliases")
    .select("alias").eq("visitor_key_hash", visitorHash).maybeSingle();
  if (readError) throw readError;
  if (existing?.alias) return existing.alias;
  for (let attempt = 0; attempt < 5; attempt++) {
    const alias = makeAlias();
    const { data, error } = await db.from("court_aliases")
      .insert({ visitor_key_hash: visitorHash, alias })
      .select("alias").single();
    if (!error && data) return data.alias;
    if (error?.code === "23505") {
      const { data: raced } = await db.from("court_aliases")
        .select("alias").eq("visitor_key_hash", visitorHash).maybeSingle();
      if (raced?.alias) return raced.alias;
      continue;
    }
    throw error;
  }
  throw new Error("Could not assign a Court Alias.");
}

// Tommy's fixed rulebook is deliberately independent of the vote totals.
// The hybrid element is rule-based classification plus a category-specific explanation.
function tommyRulebook(category: string, title: string, body: string): { verdict: string; reason: string } {
  const text = `${title} ${body}`.toLowerCase();
  const has = (words: string[]) => words.some((w) => text.includes(w));
  if (category === "Double standard" || category === "Everyday hypocrisy") {
    const selfException = has(["for me", "but not for you", "when i", "when they", "same thing", "same behaviour", "different rules", "double standard", "hypocrisy"]);
    const excuse = has(["excuse", "gets angry", "allowed", "rules", "calls it", "but"]);
    if (selfException && excuse) return { verdict: "Double standard", reason: "Tommy's rulebook: the same behaviour should face the same standard. Selective exceptions fail the consistency test." };
    if (selfException) return { verdict: "Both are wrong", reason: "Tommy spotted a possible mismatch, but the evidence is too thin to crown one side. Consistency applies to everyone." };
    return { verdict: "Not a double standard", reason: "Tommy's rulebook found no clear evidence of unequal rules in the wording provided. More context could change the assessment." };
  }
  if (category === "Overrated or underrated") {
    if (has(["overpriced", "hype", "overrated", "not worth", "disappoint", "waste"])) return { verdict: "Overrated", reason: "Tommy's value test: hype and price are not proof of quality. The description raises a value-for-money concern." };
    if (has(["worth it", "excellent", "useful", "love", "great value", "underrated"])) return { verdict: "Worth it", reason: "Tommy's value test: the description gives a concrete reason to value it beyond the hype." };
    return { verdict: "Tommy approved", reason: "Tommy's rulebook found no clear case for overrating or underrating. The evidence is currently giving neutral." };
  }
  if (has(["harm", "unfair", "hypocrisy", "lie", "double standard", "mislead"])) return { verdict: "Disagree", reason: "Tommy's consistency test flags a fairness or accuracy concern in the wording. This is a reasoned take, not a factual finding." };
  if (has(["agree", "reasonable", "fair", "everyone", "should"])) return { verdict: "Agree", reason: "Tommy's principle test finds the position broadly consistent with the wording supplied. Missing context may change the result." };
  return { verdict: "Tommy approved", reason: "Tommy reviewed the wording and found no decisive rule violation. Suspiciously inconclusive, but that's the ruling." };
}

async function hashVisitor(visitorId: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(ADMIN_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(visitorId),
  );
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function validVisitor(value: unknown): value is string {
  return typeof value === "string" && value.length >= 8 && value.length <= 100;
}

function verdictFromVotes(votes: Record<string, number>): string {
  const entries = Object.entries(votes).sort((a, b) => b[1] - a[1]);
  if (!entries.length || entries[0][1] === 0) {
    return "The jury went for snacks. No votes.";
  }
  const winners = entries.filter((entry) => entry[1] === entries[0][1]);
  if (winners.length > 1) {
    return "The jury is split: " + winners.map((entry) => entry[0]).join(" / ");
  }
  return winners[0][0];
}

if (!PROJECT_URL || !ADMIN_KEY) {
  console.error("Supabase URL or server key is missing.");
}

const db = createClient(PROJECT_URL, ADMIN_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(request.url);
    const action = url.searchParams.get("action");

    if (request.method === "GET" && action === "feed") {
      const visitor = url.searchParams.get("visitor") ?? "";
      const visitorHash = validVisitor(visitor) ? await hashVisitor(visitor) : "";
      const myAlias = visitorHash ? await getOrCreateAlias(visitorHash) : "";

      const { data: rows, error: caseError } = await db
        .from("cases")
        .select("*")
        .neq("status", "hidden")
        .order("created_at", { ascending: false })
        .limit(100);

      if (caseError) throw caseError;

      const caseRows = rows ?? [];
      const ids = caseRows.map((item) => item.id);
      let voteRows: any[] = [];
      let commentRows: any[] = [];

      if (ids.length) {
        const [voteResult, commentResult] = await Promise.all([
          db.from("votes")
            .select("case_id,choice,voter_key_hash")
            .in("case_id", ids),
          db.from("comments")
            .select("id,case_id,body,created_at,visitor_key_hash")
            .in("case_id", ids)
            .eq("status", "visible")
            .order("created_at", { ascending: true }),
        ]);
        if (voteResult.error) throw voteResult.error;
        if (commentResult.error) throw commentResult.error;
        voteRows = voteResult.data ?? [];
        commentRows = commentResult.data ?? [];
      }
      const hashes = [...new Set([
        ...caseRows.map((item) => item.submitter_key_hash).filter(Boolean),
        ...commentRows.map((item) => item.visitor_key_hash).filter(Boolean),
      ])];
      let aliasByHash: Record<string, string> = {};
      if (hashes.length) {
        const { data: aliasRows, error: aliasError } = await db.from("court_aliases")
          .select("visitor_key_hash,alias").in("visitor_key_hash", hashes);
        if (aliasError) throw aliasError;
        for (const row of aliasRows ?? []) aliasByHash[row.visitor_key_hash] = row.alias;
      }

      const result = [];

      for (const item of caseRows) {
        const caseVotes: Record<string, number> = {};
        let myVote: string | null = null;

        for (const vote of voteRows.filter((v) => v.case_id === item.id)) {
          caseVotes[vote.choice] = (caseVotes[vote.choice] ?? 0) + 1;
          if (visitorHash && vote.voter_key_hash === visitorHash) {
            myVote = vote.choice;
          }
        }

        const caseComments = commentRows
          .filter((c) => c.case_id === item.id)
          .map((c) => ({
            text: c.body,
            alias: aliasByHash[c.visitor_key_hash] ?? "Mysterious Witness",
            time: new Date(c.created_at).getTime(),
          }));

        let status = item.status;
        let verdict = item.verdict_choice;
        let quote = item.verdict_quote;
        let tommyVerdict = item.tommy_verdict ?? null;
        let tommyReason = item.tommy_reason ?? null;

        // Finalise expired cases using server time.
        if (status === "open" && Date.now() >= Date.parse(item.expires_at)) {
          status = "closed";
          verdict = verdictFromVotes(caseVotes);
          quote = quoteFor(item.category);
          const tommy = tommyRulebook(item.category, item.title, item.body ?? "");
          tommyVerdict = tommy.verdict;
          tommyReason = tommy.reason;

          const { error: closeError } = await db
            .from("cases")
            .update({
              status: "closed",
              verdict_choice: verdict,
              verdict_quote: quote,
              tommy_verdict: tommy.verdict,
              tommy_reason: tommy.reason,
              closed_at: new Date().toISOString(),
            })
            .eq("id", item.id)
            .eq("status", "open");

          if (closeError) console.error("Case finalisation failed:", closeError);
        }

        if (status === "closed" && !tommyVerdict) {
          const tommy = tommyRulebook(item.category, item.title, item.body ?? "");
          tommyVerdict = tommy.verdict;
          tommyReason = tommy.reason;
        }

        result.push({
          id: item.id,
          title: item.title,
          body: item.body,
          alias: aliasByHash[item.submitter_key_hash] ?? "Mysterious Witness",
          category: item.category,
          createdAt: new Date(item.created_at).getTime(),
          expiresAt: new Date(item.expires_at).getTime(),
          status,
          votes: caseVotes,
          comments: caseComments,
          myVote,
          verdict,
          quote,
          tommyVerdict,
          tommyReason,
          myAlias,
        });
      }

      return reply({ ok: true, cases: result });
    }

    if (request.method !== "POST") {
      return reply({ error: "Use GET for the feed or POST for an action." }, 405);
    }

    const input = await request.json();
    const visitor = input.visitorId;

    if (!validVisitor(visitor)) {
      return reply({ error: "A valid anonymous visitor ID is required." }, 400);
    }

    const visitorHash = await hashVisitor(visitor);
    const courtAlias = await getOrCreateAlias(visitorHash);

    if (input.action === "create_case") {
      const title = String(input.title ?? "").trim();
      const body = String(input.body ?? "").trim();
      const category = String(input.category ?? "");

      if (title.length < 5 || title.length > 110) {
        return reply({ error: "Case title must be 5–110 characters." }, 400);
      }
      if (body.length > 700 || !allowedCategories.includes(category)) {
        return reply({ error: "Please check the case details and category." }, 400);
      }

      const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { count } = await db.from("cases")
        .select("id", { count: "exact", head: true })
        .eq("submitter_key_hash", visitorHash)
        .gte("created_at", since);

      if ((count ?? 0) >= 3) {
        return reply({ error: "Please wait before submitting another case." }, 429);
      }

      const { data, error } = await db.from("cases")
        .insert({
          title,
          body,
          category,
          submitter_key_hash: visitorHash,
        })
        .select("*")
        .single();

      if (error) throw error;
      return reply({ ok: true, caseId: data.id, alias: courtAlias });
    }

    if (input.action === "vote") {
      const caseId = String(input.caseId ?? "");
      const choice = String(input.choice ?? "");

      const { data: item, error: caseError } = await db
        .from("cases")
        .select("id,category,status,expires_at")
        .eq("id", caseId)
        .maybeSingle();

      if (caseError) throw caseError;
      if (!item) return reply({ error: "Case not found." }, 404);
      if (item.status !== "open" || Date.now() >= Date.parse(item.expires_at)) {
        return reply({ error: "Voting has closed for this case." }, 409);
      }
      if (!choicesFor(item.category).includes(choice)) {
        return reply({ error: "That voting option is not valid for this case." }, 400);
      }

      const { error } = await db.from("votes").insert({
        case_id: caseId,
        voter_key_hash: visitorHash,
        choice,
      });

      if (error?.code === "23505") {
        return reply({ error: "You have already voted on this case." }, 409);
      }
      if (error) throw error;
      return reply({ ok: true });
    }

    if (input.action === "comment") {
      const caseId = String(input.caseId ?? "");
      const body = String(input.body ?? "").trim();

      if (body.length < 1 || body.length > 240) {
        return reply({ error: "Comment must be 1–240 characters." }, 400);
      }

      const { data: item, error: caseError } = await db
        .from("cases")
        .select("id,status,expires_at")
        .eq("id", caseId)
        .neq("status", "hidden")
        .maybeSingle();

      if (caseError) throw caseError;
      if (!item) return reply({ error: "Case not found." }, 404);
      if (item.status !== "open" || Date.now() >= Date.parse(item.expires_at)) {
  return reply({ error: "This debate has closed. Comments are no longer accepted." }, 409);
}

      const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { count } = await db.from("comments")
        .select("id", { count: "exact", head: true })
        .eq("visitor_key_hash", visitorHash)
        .gte("created_at", since);

      if ((count ?? 0) >= 8) {
        return reply({ error: "Please slow down before commenting again." }, 429);
      }

      const { error } = await db.from("comments").insert({
        case_id: caseId,
        body,
        visitor_key_hash: visitorHash,
      });

      if (error) throw error;
      return reply({ ok: true, alias: courtAlias });
    }

    return reply({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error("Tommy API error:", error);
    return reply({ error: "The request could not be completed. Please try again." }, 500);
  }
});
