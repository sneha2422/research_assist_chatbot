import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "data")
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json")
const USERS_FILE = path.join(DATA_DIR, "users.json")

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

export async function loadSessions(): Promise<any[]> {
  ensureDataDir()
  try {
    const raw = await fs.promises.readFile(SESSIONS_FILE, "utf-8")
    return JSON.parse(raw)
  } catch (err) {
    return []
  }
}

export async function saveSessions(sessions: any[]) {
  ensureDataDir()
  await fs.promises.writeFile(SESSIONS_FILE, JSON.stringify(sessions, null, 2), "utf-8")
}

export async function loadUsers(): Promise<any[]> {
  ensureDataDir()
  try {
    const raw = await fs.promises.readFile(USERS_FILE, "utf-8")
    return JSON.parse(raw)
  } catch (err) {
    // default demo user
    const defaults = [{ id: "1", email: "demo@example.com", password: "demo123", name: "Demo User" }]
    await saveUsers(defaults)
    return defaults
  }
}

export async function saveUsers(users: any[]) {
  ensureDataDir()
  await fs.promises.writeFile(USERS_FILE, JSON.stringify(users, null, 2), "utf-8")
}
