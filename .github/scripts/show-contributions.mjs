// The stats card counts commits in public repositories only. The number on the GitHub
// profile covers every contribution, private ones included, so the card shows that instead.
//
// Usage: GITHUB_TOKEN=... node show-contributions.mjs <card.svg> <username>
import { readFile, writeFile } from "node:fs/promises";

const CONTRIBUTIONS_QUERY = `
  query ($username: String!) {
    user(login: $username) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
        }
      }
    }
  }
`;

const [cardPath, username] = process.argv.slice(2);

const contributionCount = await loadContributionCount(username);
const card = await readFile(cardPath, "utf8");
await writeFile(cardPath, showContributions(card, contributionCount));

console.log(`${cardPath} shows ${contributionCount} contributions.`);

async function loadContributionCount(username) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query: CONTRIBUTIONS_QUERY, variables: { username } }),
  });
  const result = await response.json();

  const calendar = result.data?.user?.contributionsCollection.contributionCalendar;
  if (!calendar) {
    throw new Error(`GitHub sent no contribution count: ${JSON.stringify(result)}`);
  }

  return calendar.totalContributions;
}

function showContributions(card, count) {
  const withDescription = replaceOnce(
    card,
    /Total Commits\s+\(last year\)\s*: \d+/,
    `Contributions (last year): ${count}`,
  );
  const withLabel = replaceOnce(
    withDescription,
    />Total Commits \(last year\):</,
    ">Contributions (last year):<",
  );

  return replaceOnce(
    withLabel,
    /(?<=data-testid="commits"\s*>)[^<]+/,
    formatCount(count),
  );
}

// A changed card layout must stop the run instead of publishing a half-edited card.
function replaceOnce(text, pattern, replacement) {
  if (!pattern.test(text)) {
    throw new Error(`The card no longer contains ${pattern}`);
  }

  return text.replace(pattern, replacement);
}

function formatCount(count) {
  if (count < 1000) return String(count);

  return `${Number((count / 1000).toFixed(1))}k`;
}
