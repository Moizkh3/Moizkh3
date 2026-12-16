// Reads public profile data from the GitHub GraphQL API -> profile/data/github.json
import { readFile, writeFile, mkdir } from "node:fs/promises";

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log("No GITHUB_TOKEN set. Skipping fetch; the cards will use sample data.");
  process.exit(0);
}

const config = JSON.parse(await readFile(new URL("./config.json", import.meta.url)));
const login = config.username;

async function gql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-cards",
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join("; "));
  return json.data;
}

const { user } = await gql(`query($login:String!){ user(login:$login){
  followers { totalCount }
  pullRequests { totalCount }
  issues { totalCount }
  contributionsCollection {
    contributionYears
    contributionCalendar {
      totalContributions
      weeks { contributionDays { date contributionCount contributionLevel weekday } }
    }
  }
}}`, { login });
if (!user) throw new Error(`User ${login} not found`);

let commits = 0;
for (const year of user.contributionsCollection.contributionYears) {
  const d = await gql(`query($login:String!,$from:DateTime!,$to:DateTime!){ user(login:$login){
    contributionsCollection(from:$from,to:$to){ totalCommitContributions }
  }}`, { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` });
  commits += d.user.contributionsCollection.totalCommitContributions;
}

let stars = 0, repos = 0, after = null;
const languages = {};
do {
  const d = await gql(`query($login:String!,$after:String){ user(login:$login){
    repositories(first:100, after:$after, ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false){
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { stargazerCount languages(first:100){ edges { size node { name } } } }
    }
  }}`, { login, after });
  const page = d.user.repositories;
  repos = page.totalCount;
  for (const repo of page.nodes) {
    stars += repo.stargazerCount;
    for (const e of repo.languages.edges) languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;
  }
  after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (after);

const data = {
  calendar: user.contributionsCollection.contributionCalendar,
  commits,
  pullRequests: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  stars,
  repos,
  followers: user.followers.totalCount,
  languages,
};
await mkdir(new URL("./data/", import.meta.url), { recursive: true });
await writeFile(new URL("./data/github.json", import.meta.url), JSON.stringify(data, null, 2));
console.log(`Saved data for ${login}: ${commits} commits, ${repos} repos, ${stars} stars.`);
