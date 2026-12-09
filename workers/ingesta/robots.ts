export function getBotUserAgent(): string {
  return process.env.MIAPOYO_BOT_UA || "MiApoyoBot/1.0 (+https://miapoyo.cl/bot)"
}

interface RobotsRule {
  type: "allow" | "disallow"
  path: string
}

interface ParsedRobots {
  rules: RobotsRule[]
  crawlDelayMs: number
  unrestricted: boolean
  skipHostForRun: boolean
  networkError?: boolean
  fetchedAt: number
  rawStatus: number
}

const ROBOTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const robotsCache = new Map<string, ParsedRobots>()

interface HostState {
  inFlight: Promise<void>
  lastRequestAt: number
}

const hostStates = new Map<string, HostState>()

function matchRobotsPath(pattern: string, targetPath: string): boolean {
  if (!pattern) return false
  const hasEndAnchor = pattern.endsWith("$")
  const cleanPattern = hasEndAnchor ? pattern.slice(0, -1) : pattern
  const escaped = cleanPattern
    .split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*")
  const regex = new RegExp(`^${escaped}${hasEndAnchor ? "$" : ""}`)
  return regex.test(targetPath)
}

function parseRobotsTxt(body: string, botName: string): { rules: RobotsRule[]; crawlDelayMs: number } {
  const lines = body.split(/\r?\n/)
  const groups: { agents: string[]; rules: RobotsRule[]; crawlDelayMs: number }[] = []
  let current: { agents: string[]; rules: RobotsRule[]; crawlDelayMs: number } | null = null
  let seenRuleInCurrent = false

  for (const rawLine of lines) {
    const commentIdx = rawLine.indexOf("#")
    const line = (commentIdx >= 0 ? rawLine.slice(0, commentIdx) : rawLine).trim()
    if (!line) continue

    const colonIdx = line.indexOf(":")
    if (colonIdx <= 0) continue
    const field = line.slice(0, colonIdx).trim().toLowerCase()
    const value = line.slice(colonIdx + 1).trim()

    if (field === "user-agent") {
      if (!current || seenRuleInCurrent) {
        current = { agents: [], rules: [], crawlDelayMs: 0 }
        groups.push(current)
        seenRuleInCurrent = false
      }
      current.agents.push(value.toLowerCase())
      continue
    }

    if (!current) continue

    if (field === "disallow") {
      seenRuleInCurrent = true
      if (value) current.rules.push({ type: "disallow", path: value })
    } else if (field === "allow") {
      seenRuleInCurrent = true
      if (value) current.rules.push({ type: "allow", path: value })
    } else if (field === "crawl-delay") {
      seenRuleInCurrent = true
      const seconds = Number.parseFloat(value)
      if (Number.isFinite(seconds) && seconds > 0) {
        current.crawlDelayMs = Math.round(seconds * 1000)
      }
    }
  }

  const normalizedBot = botName.toLowerCase()
  const specificGroups = groups.filter((g) =>
    g.agents.some((a) => a === normalizedBot || normalizedBot.includes(a) && a !== "*"),
  )
  const wildcardGroups = groups.filter((g) => g.agents.includes("*"))
  const selected = specificGroups.length > 0 ? specificGroups : wildcardGroups

  const rules: RobotsRule[] = []
  let crawlDelayMs = 0
  for (const group of selected) {
    rules.push(...group.rules)
    if (group.crawlDelayMs > crawlDelayMs) {
      crawlDelayMs = group.crawlDelayMs
    }
  }
  return { rules, crawlDelayMs }
}

function isPathAllowedByRules(rules: RobotsRule[], pathWithQuery: string): boolean {
  let bestMatch: { type: "allow" | "disallow"; length: number } | null = null
  for (const rule of rules) {
    if (matchRobotsPath(rule.path, pathWithQuery)) {
      const len = rule.path.replace(/\*/g, "").length
      if (!bestMatch || len > bestMatch.length || (len === bestMatch.length && rule.type === "allow")) {
        bestMatch = { type: rule.type, length: len }
      }
    }
  }
  return bestMatch ? bestMatch.type === "allow" : true
}

export async function getRobotsPolicyForHost(origin: string): Promise<ParsedRobots> {
  const host = new URL(origin).host.toLowerCase()
  const cached = robotsCache.get(host)
  if (cached && Date.now() - cached.fetchedAt < ROBOTS_CACHE_TTL_MS) {
    return cached
  }

  const robotsUrl = `${new URL(origin).origin}/robots.txt`
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(robotsUrl, {
        method: "GET",
        headers: {
          "User-Agent": getBotUserAgent(),
          Accept: "text/plain,text/*;q=0.9,*/*;q=0.1",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(8000),
      })

      if (response.status >= 500) {
        const policy: ParsedRobots = {
          rules: [],
          crawlDelayMs: 0,
          unrestricted: false,
          skipHostForRun: true,
          fetchedAt: Date.now(),
          rawStatus: response.status,
        }
        robotsCache.set(host, policy)
        return policy
      }

      if (response.status === 404 || response.status === 401) {
        const policy: ParsedRobots = {
          rules: [],
          crawlDelayMs: 0,
          unrestricted: true,
          skipHostForRun: false,
          fetchedAt: Date.now(),
          rawStatus: response.status,
        }
        robotsCache.set(host, policy)
        return policy
      }

      if (!response.ok) {
        const policy: ParsedRobots = {
          rules: [{ type: "disallow", path: "/" }],
          crawlDelayMs: 0,
          unrestricted: false,
          skipHostForRun: false,
          fetchedAt: Date.now(),
          rawStatus: response.status,
        }
        robotsCache.set(host, policy)
        return policy
      }

      const text = await response.text()
      const parsed = parseRobotsTxt(text, "miapoyobot")
      const policy: ParsedRobots = {
        rules: parsed.rules,
        crawlDelayMs: parsed.crawlDelayMs,
        unrestricted: parsed.rules.length === 0,
        skipHostForRun: false,
        fetchedAt: Date.now(),
        rawStatus: response.status,
      }
      robotsCache.set(host, policy)
      return policy
    } catch {
      if (attempt < 2) {
        await sleep(1500)
        continue
      }
      const policy: ParsedRobots = {
        rules: [],
        crawlDelayMs: 0,
        unrestricted: false,
        skipHostForRun: true,
        networkError: true,
        fetchedAt: Date.now(),
        rawStatus: 0,
      }
      robotsCache.set(host, policy)
      return policy
    }
  }
  const fallbackPolicy: ParsedRobots = {
    rules: [],
    crawlDelayMs: 0,
    unrestricted: false,
    skipHostForRun: true,
    networkError: true,
    fetchedAt: Date.now(),
    rawStatus: 0,
  }
  robotsCache.set(host, fallbackPolicy)
  return fallbackPolicy
}

export async function checkRobotsPolicy(targetUrl: string): Promise<{
  allowed: boolean
  skipHostForRun: boolean
  networkError?: boolean
  crawlDelayMs: number
  reason?: string
}> {
  const parsed = new URL(targetUrl)
  const policy = await getRobotsPolicyForHost(parsed.origin)

  if (policy.skipHostForRun) {
    return {
      allowed: false,
      skipHostForRun: true,
      networkError: Boolean(policy.networkError),
      crawlDelayMs: policy.crawlDelayMs,
      reason: `robots.txt devolvió ${policy.rawStatus || "error de red"} en ${parsed.host}; se omite host en esta corrida`,
    }
  }

  if (policy.unrestricted) {
    return { allowed: true, skipHostForRun: false, crawlDelayMs: policy.crawlDelayMs }
  }

  const pathWithQuery = `${parsed.pathname}${parsed.search}`
  const allowed = isPathAllowedByRules(policy.rules, pathWithQuery)
  return {
    allowed,
    skipHostForRun: false,
    crawlDelayMs: policy.crawlDelayMs,
    reason: allowed ? undefined : `robots.txt bloquea ${pathWithQuery} en ${parsed.host}`,
  }
}

export function computeRequiredDelayMs(crawlDelayMs: number): number {
  const envMin = Number(process.env.INGESTA_MIN_DELAY_MS ?? 1000)
  const safeEnvMin = Number.isFinite(envMin) && envMin >= 0 ? envMin : 1000
  return Math.max(1000, safeEnvMin, crawlDelayMs)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function withHostPoliteness<T>(
  targetUrl: string,
  fn: () => Promise<T>,
  opts: { logDelay?: boolean } = {},
): Promise<T> {
  const host = new URL(targetUrl).host.toLowerCase()
  const policy = await getRobotsPolicyForHost(new URL(targetUrl).origin)
  const requiredDelayMs = computeRequiredDelayMs(policy.crawlDelayMs)

  let state = hostStates.get(host)
  if (!state) {
    state = { inFlight: Promise.resolve(), lastRequestAt: 0 }
    hostStates.set(host, state)
  }

  let releaseLock!: () => void
  const nextLock = new Promise<void>((resolve) => {
    releaseLock = resolve
  })

  const prevInFlight = state.inFlight
  state.inFlight = nextLock

  await prevInFlight

  try {
    const elapsed = Date.now() - state.lastRequestAt
    const waitMs = state.lastRequestAt > 0 ? Math.max(0, requiredDelayMs - elapsed) : 0
    if (waitMs > 0) {
      if (opts.logDelay !== false) {
        console.log(`[ingesta:robots] ${host} esperando ${waitMs} ms (politica >= ${requiredDelayMs} ms)`)
      }
      await sleep(waitMs)
    } else if (opts.logDelay !== false && state.lastRequestAt > 0) {
      console.log(`[ingesta:robots] ${host} delay efectivo ${elapsed} ms (politica >= ${requiredDelayMs} ms)`)
    }
    state.lastRequestAt = Date.now()
    return await fn()
  } finally {
    releaseLock()
  }
}

export function clearRobotsCacheForTesting(): void {
  robotsCache.clear()
  hostStates.clear()
}
