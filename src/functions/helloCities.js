const { app } = require("@azure/functions");
const df = require("durable-functions");

// Activity: Say hello to a city
df.app.activity("sayHello", {
  handler: (city) => {
    return `Hello ${city}!`;
  },
});

// Orchestrator: Function chaining — sequential greetings
df.app.orchestration("chainingOrchestration", function* (context) {
  const outputs = [];
            outputs.push(yield context.df.callActivity("sayHello", "Tokyo"));
            outputs.push(yield context.df.callActivity("sayHello", "Seattle"));
            outputs.push(yield context.df.callActivity("sayHello", "London"));
  return outputs;
});

// Orchestrator: Fan-out/Fan-in — parallel greetings
df.app.orchestration("fanOutFanInOrchestration", function* (context) {
  const cities = ["Tokyo", "Seattle", "London", "Paris", "Berlin"];

  // Fan-out: schedule all activities in parallel
  const tasks = cities.map((city) => context.df.callActivity("sayHello", city));

  // Fan-in: wait for all to complete
  const results = yield context.df.Task.all(tasks);
  return results;
});

// Workflow Orchestrator  - Wait for an external approval decision
df.app.orchestration("approvalOrchestration", function* (context) {
  const request = context.df.getInput();
  const decision = yield context.df.waitForExternalEvent("Approval");

  return { request, decision };
});

// HTTP trigger: Start chaining orchestration
app.http("StartChaining", {
  route: "StartChaining",
  methods: ["POST"],
  authLevel: "anonymous",
  extraInputs: [df.input.durableClient()],
  handler: async (request, context) => {
    const client = df.getClient(context);
    const instanceId = await client.startNew("chainingOrchestration");
    context.log(`Started chaining orchestration with ID = '${instanceId}'.`);
    return client.createCheckStatusResponse(request, instanceId);
  },
});

// HTTP trigger: Start fan-out/fan-in orchestration
app.http("StartFanOutFanIn", {
  route: "StartFanOutFanIn",
  methods: ["POST"],
  authLevel: "anonymous",
  extraInputs: [df.input.durableClient()],
  handler: async (request, context) => {
    const client = df.getClient(context);
    const instanceId = await client.startNew("fanOutFanInOrchestration");
    context.log(`Started fan-out/fan-in orchestration with ID = '${instanceId}'.`);
    return client.createCheckStatusResponse(request, instanceId);
  },
});

// HTTP trigger: Start approval workflow
app.http("StartApproval", {
  route: "StartApproval",
  methods: ["POST"],
  authLevel: "function",
  extraInputs: [df.input.durableClient()],
  handler: async (request, context) => {
    const approvalRequest = await request.json();

    if (
      !approvalRequest || typeof approvalRequest !== "object" || Array.isArray(approvalRequest)
    ) {
      return {
        status: 400, jsonBody: { error: "Request body must be a JSON object." },
      };
    }

    const client = df.getClient(context);
    const instanceId = await client.startNew("approvalOrchestration", { input: approvalRequest, });

    context.log(`Started approval workflow with ID = '${instanceId}'.`);
    return client.createCheckStatusResponse(request, instanceId);
  },
});

// HTTP trigger: Submit an approval decision
app.http("SubmitApproval", {
  route: "SubmitApproval",
  methods: ["POST"],
  authLevel: "function",
  extraInputs: [df.input.durableClient()],
  handler: async (request, context) => {
    const payload = await request.json();

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return {
        status: 400,
        jsonBody: { error: "Request body must be a JSON object." },
      };
    }

    const { instanceId, decision, comment } = payload;

    if (
      typeof instanceId !== "string" ||
      !instanceId.trim() ||
      !["approved", "rejected"].includes(decision) ||
      (comment !== undefined && typeof comment !== "string")
    ) {
      return {
        status: 400,
        jsonBody: {
          error: "Provide an instanceId, an approved/rejected decision, and an optional string comment.",
        },
      };
    }

    const client = df.getClient(context);
    await client.raiseEvent(instanceId, "Approval", { decision, comment });

    return {
      status: 202,
      jsonBody: { instanceId, decision, message: "Decision submitted." },
    };
  },
});
