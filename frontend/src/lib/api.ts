const API_URL: string = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export type User = {
  id: number;
  name: string;
  email: string;
  created_at: string;
};

export type Meeting = {
  id: number;
  room_code: string;
  title: string;
  status: "scheduled" | "live" | "ended";
  host_id: number;
  created_at: string;
  ended_at: string | null;
};




export type JoinInfo = {
  room_code: string;
  livekit_url: string;
  token: string;
};



export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const TOKEN_KEY = "meetmind_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = tokenStore.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError("Cannot reach the server. Is the backend running?", 0);
  }

  if (!res.ok) {
    let message = "Something went wrong";
    try {
      const data = await res.json();
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail)) {
        message = data.detail.map((d: { msg: string }) => d.msg).join(", ");
      }
    } catch {
            // Response was not JSON, keep the default message
    }
    throw new ApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

function jsonBody(data: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}

export const api = {
  signup: (name: string, email: string, password: string) =>
    request<User>("/auth/signup", jsonBody({ name, email, password })),

  login: (email: string, password: string) =>
    request<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: new URLSearchParams({ username: email, password }),
    }),

  me: () => request<User>("/auth/me"),

  listMeetings: () => request<Meeting[]>("/meetings"),

  createMeeting: (title: string) => request<Meeting>("/meetings", jsonBody({ title })),
  getMeeting: (roomCode: string) => request<Meeting>(`/meetings/${roomCode}`),

  joinMeeting: (roomCode: string) =>
    request<JoinInfo>(`/meetings/${roomCode}/join`, { method: "POST" }),

  endMeeting: (roomCode: string) =>
    request<Meeting>(`/meetings/${roomCode}/end`, { method: "POST" }),
};




