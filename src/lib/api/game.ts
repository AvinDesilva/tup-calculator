const API = "/api/game";
const opts: RequestInit = { credentials: "include", headers: { "Content-Type": "application/json" } };

async function handle(res: Response): Promise<number> {
  const data = await res.json();
  if (!res.ok || typeof data.score !== "number") throw new Error(data.error || "Request failed");
  return data.score;
}

/** The signed-in person's coin game score. */
export const getScore = () => fetch(API, { ...opts }).then(handle);

/** Adds points to it and returns the new score. */
export const addPoints = (points: number) => fetch(API, { ...opts, method: "POST", body: JSON.stringify({ points }) }).then(handle);
