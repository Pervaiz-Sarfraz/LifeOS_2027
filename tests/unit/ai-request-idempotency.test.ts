import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getContext: vi.fn(),
  createClient: vi.fn(),
  getAIProvider: vi.fn(),
  checkRateLimit: vi.fn(),
  logServerEvent: vi.fn(),
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
  receipts: new Map<string, { request_hash: string; response: Record<string, unknown> }>(),
}));

vi.mock("@/lib/auth/session", () => ({
  getWorkspaceContext: mocks.getContext,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));
vi.mock("@/lib/ai", () => ({
  getAIProvider: mocks.getAIProvider,
}));
vi.mock("@/lib/security/rate-limit", () => ({
  checkDistributedRateLimit: mocks.checkRateLimit,
  rateLimitExceededResponse: () => new Response("rate limited", { status: 429 }),
}));
vi.mock("@/lib/security/logger", () => ({
  logServerEvent: mocks.logServerEvent,
}));

import { POST as analyzePost } from "@/app/api/ai/analyze/route";
import { POST as applyPost } from "@/app/api/ai/apply/route";
import { POST as confirmPost } from "@/app/api/ai/confirm/route";

const workspaceId = "11111111-1111-4111-8111-111111111111";
const analysis = {
  summary: "Pending review summary",
  achievements: [],
  unfinished_work: [],
  challenges: [],
  recommendations: [],
  clarifications: [],
  completed_tasks: [],
  new_tasks: [],
  updated_tasks: [],
  goal_progress: [],
  milestones: [],
  habits: [],
  activities: [],
  wellness: null,
  tomorrows_plan: [],
};

function request(body: unknown) {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeReceiptQuery() {
  const filters: Record<string, string> = {};
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn((key: string, value: string) => {
      filters[key] = value;
      return query;
    }),
    is: vi.fn(() => query),
    gte: vi.fn(() => query),
    neq: vi.fn(() => query),
    order: vi.fn(() => query),
    limit: vi.fn(() => query),
    maybeSingle: vi.fn(async () => {
      const saved = mocks.receipts.get(`${filters.operation}:${filters.request_id}`);
      return {
        data: saved ?? null,
        error: null,
      };
    }),
    then: (resolve: (value: { data: unknown[]; error: null }) => unknown, reject: (reason: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolve, reject),
  };
  return query;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.receipts.clear();
  mocks.getContext.mockResolvedValue({ workspaceId, timezone: "Asia/Karachi" });
  mocks.createClient.mockResolvedValue(mocks.supabase);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.supabase.from.mockImplementation(() => makeReceiptQuery());
});

describe("AI request idempotency", () => {
  it("replays a completed analysis for the same token without another provider call", async () => {
    const provider = {
      name: "manual",
      getStatus: () => ({ provider: "manual", configured: false, model: null, message: "Manual" }),
      analyzeDailyConversation: vi.fn().mockResolvedValue(analysis),
    };
    mocks.getAIProvider.mockReturnValue(provider);
    mocks.supabase.rpc.mockImplementation(async (_name, args: Record<string, unknown>) => {
      const key = `analyze:${args.p_request_id}`;
      const existing = mocks.receipts.get(key);
      if (existing) return { data: { response: existing.response, replayed: true }, error: null };
      const response = {
        conversationId: "22222222-2222-4222-8222-222222222222",
        localDate: "2026-12-31",
        provider: "manual",
        status: provider.getStatus(),
        analysis,
        requestId: args.p_request_id,
      };
      mocks.receipts.set(key, {
        request_hash: String(args.p_request_hash),
        response,
      });
      return { data: { response, replayed: false }, error: null };
    });

    const payload = {
      request_id: "33333333-3333-4333-8333-333333333333",
      transcript: "I studied today.",
    };
    const first = await analyzePost(request(payload));
    const second = await analyzePost(request(payload));
    const firstJson = await first.json();
    const secondJson = await second.json();

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(firstJson.conversationId).toBe(secondJson.conversationId);
    expect(firstJson.replayed).toBe(false);
    expect(secondJson.replayed).toBe(true);
    expect(provider.analyzeDailyConversation).toHaveBeenCalledTimes(1);
    expect(mocks.supabase.rpc).toHaveBeenCalledTimes(1);
  });

  it("persists separate analyses for distinct tokens even when the transcript is identical", async () => {
    const provider = {
      name: "manual",
      getStatus: () => ({ provider: "manual", configured: false, model: null, message: "Manual" }),
      analyzeDailyConversation: vi.fn().mockResolvedValue(analysis),
    };
    mocks.getAIProvider.mockReturnValue(provider);
    let nextConversation = 0;
    mocks.supabase.rpc.mockImplementation(async (_name, args: Record<string, unknown>) => {
      nextConversation += 1;
      return {
        data: {
          replayed: false,
          response: {
            conversationId: `22222222-2222-4222-8222-${String(nextConversation).padStart(12, "0")}`,
            localDate: "2026-12-31",
            provider: "manual",
            status: provider.getStatus(),
            analysis,
            requestId: args.p_request_id,
          },
        },
        error: null,
      };
    });

    const first = await analyzePost(request({
      request_id: "33333333-3333-4333-8333-333333333331",
      transcript: "Same daily note.",
    }));
    const second = await analyzePost(request({
      request_id: "33333333-3333-4333-8333-333333333332",
      transcript: "Same daily note.",
    }));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(provider.analyzeDailyConversation).toHaveBeenCalledTimes(2);
    expect(mocks.supabase.rpc).toHaveBeenCalledTimes(2);
  });

  it("passes the apply token to the atomic RPC and preserves its replay result", async () => {
    mocks.supabase.rpc.mockResolvedValue({
      data: {
        replayed: true,
        response: {
          success: true,
          stats: { activities_logged: 1 },
          errors: [],
        },
      },
      error: null,
    });

    const response = await applyPost(request({
      request_id: "44444444-4444-4444-8444-444444444444",
      log_date: "2026-12-31",
    }));
    const json = await response.json();
    const [rpcName, rpcArgs] = mocks.supabase.rpc.mock.calls[0] as [string, Record<string, unknown>];

    expect(response.status).toBe(200);
    expect(json.replayed).toBe(true);
    expect(json.requestId).toBe("44444444-4444-4444-8444-444444444444");
    expect(rpcName).toBe("apply_ai_daily_analysis");
    expect(rpcArgs.p_request_id).toBe("44444444-4444-4444-8444-444444444444");
    expect(typeof rpcArgs.p_request_hash).toBe("string");
  });

  it("replays apply only for the same token and payload; a new token applies again", async () => {
    const applied = new Map<string, { hash: string; response: Record<string, unknown> }>();
    let committedApplications = 0;
    mocks.supabase.rpc.mockImplementation(async (_name, args: Record<string, unknown>) => {
      const requestId = String(args.p_request_id);
      const requestHash = String(args.p_request_hash);
      const existing = applied.get(requestId);
      if (existing) {
        if (existing.hash !== requestHash) {
          return { data: null, error: { code: "22023", message: "different request payload" } };
        }
        return { data: { response: existing.response, replayed: true }, error: null };
      }
      committedApplications += 1;
      const response = { success: true, stats: { activities_logged: 1 }, errors: [] };
      applied.set(requestId, { hash: requestHash, response });
      return { data: { response, replayed: false }, error: null };
    });

    const firstToken = "77777777-7777-4777-8777-777777777777";
    const distinctToken = "88888888-8888-4888-8888-888888888888";
    const body = { log_date: "2026-12-31" };
    const first = await applyPost(request({ ...body, request_id: firstToken }));
    const retry = await applyPost(request({ ...body, request_id: firstToken }));
    const distinct = await applyPost(request({ ...body, request_id: distinctToken }));

    expect(first.status).toBe(200);
    expect((await first.json()).replayed).toBe(false);
    expect(retry.status).toBe(200);
    expect((await retry.json()).replayed).toBe(true);
    expect(distinct.status).toBe(200);
    expect((await distinct.json()).replayed).toBe(false);
    expect(committedApplications).toBe(2);
  });

  it("rejects a changed payload that reuses an apply token", async () => {
    mocks.supabase.rpc.mockResolvedValue({
      data: null,
      error: { code: "22023", message: "different request payload" },
    });

    const response = await applyPost(request({
      request_id: "99999999-9999-4999-8999-999999999999",
      log_date: "2026-12-31",
    }));
    const json = await response.json();
    expect(response.status).toBe(409);
    expect(json.success).toBeUndefined();
    expect(json.requestId).toBe("99999999-9999-4999-8999-999999999999");
  });

  it("surfaces atomic apply failure without returning a confirmed success", async () => {
    mocks.supabase.rpc.mockResolvedValue({
      data: null,
      error: { code: "23503", message: "private database detail" },
    });

    const response = await applyPost(request({
      request_id: "55555555-5555-4555-8555-555555555555",
      log_date: "2026-12-31",
    }));
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBeUndefined();
    expect(json.error).toMatch(/No updates were saved/i);
    expect(json.error).not.toContain("private database detail");
  });

  it("passes the confirmation token to its atomic RPC", async () => {
    mocks.supabase.rpc.mockResolvedValue({
      data: {
        replayed: false,
        response: { success: true, saved: { activities: 1, tasks: 0, milestones: 0 } },
      },
      error: null,
    });

    const response = await confirmPost(request({
      request_id: "66666666-6666-4666-8666-666666666666",
      drafts: [{
        kind: "activity",
        title: "Study",
        activity_type: "study",
        status: "completed",
        activity_date: "2026-12-31",
      }],
    }));
    const json = await response.json();
    const [rpcName, rpcArgs] = mocks.supabase.rpc.mock.calls[0] as [string, Record<string, unknown>];

    expect(response.status).toBe(200);
    expect(json.replayed).toBe(false);
    expect(rpcName).toBe("confirm_ai_drafts");
    expect(rpcArgs.p_request_id).toBe("66666666-6666-4666-8666-666666666666");
    expect(typeof rpcArgs.p_request_hash).toBe("string");
  });
});
