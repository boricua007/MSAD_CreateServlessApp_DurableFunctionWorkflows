# Durable Functions Workflows

## Azure Functions: JavaScript Durable Workflows

### Overview

This project demonstrates long-running workflows with Azure Durable Functions, JavaScript, and Azure Durable Task Scheduler. It adapts Microsoft's HelloCities sample to add an approval workflow that waits for an external decision before completing.

The project was run locally with the Durable Task Scheduler emulator and Azurite, then deployed to an Azure Function App. The approval workflow was tested locally and in Azure.

## Features

- Function chaining: run greeting activities in sequence.
- Fan-out/fan-in: run greeting activities in parallel and collect their results.
- Approval workflow: start a request, wait for a decision, and return the result.
- Local development with Azure Functions Core Tools, Docker, and Azurite.
- Azure deployment using a managed identity to access Durable Task Scheduler.

## Getting Started

### Prerequisites

- Node.js 24 and npm.
- Visual Studio Code with the Azure Functions extension.
- Azure Functions Core Tools v4.
- Docker for the Durable Task Scheduler emulator.
- Azurite for local Azure Storage emulation.
- An Azure subscription, Function App, and Durable Task Scheduler for cloud deployment.

### Configure Local Settings

From the project root, copy the example settings:

```powershell
Copy-Item local.settings.example.json local.settings.json
```

The example connects to Azurite and the local Durable Task Scheduler emulator. `local.settings.json` is excluded from Git because local settings can contain secrets. Never commit real connection strings or function keys.

### Run Locally

Start the Durable Task Scheduler emulator:

```powershell
docker run -d -p 8080:8080 -p 8082:8082 mcr.microsoft.com/dts/dts-emulator:latest
```

Start Azurite in a terminal:

```powershell
azurite --location .azurite
```

In another terminal, from the project root:

```powershell
npm install
func start
```

The local scheduler dashboard is available at `http://localhost:8082`. If the emulator is already running, use it instead of starting another container on the same ports.

### Deploy to Azure

1. Create or select a Node.js Azure Function App and a Durable Task Scheduler with a task hub.
2. Enable the Function App's system-assigned managed identity and assign it the **Durable Task Data Contributor** role at the task-hub scope.
3. Configure the Function App setting `DURABLE_TASK_SCHEDULER_CONNECTION_STRING` with the scheduler endpoint, task hub, and `Authentication=ManagedIdentity`. The task hub should match the hub configured in `host.json`.
4. In Visual Studio Code, run **Azure Functions: Deploy to Function App**, select this project and the target app, and confirm deployment. Publishing replaces the deployed contents of the selected app.
5. Use **Get function URL** in the Azure portal or **Azure Functions: Copy Function URL** in Visual Studio Code to invoke the deployed approval endpoints.

Configure Azure app settings in Azure rather than publishing `local.settings.json`. Function URLs and status URLs can contain keys; treat them as secrets.

## HTTP Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/StartChaining` | Starts the sequential greeting workflow. |
| POST | `/api/StartFanOutFanIn` | Starts the parallel greeting workflow. |
| POST | `/api/StartApproval` | Starts an approval workflow with a JSON request. |
| POST | `/api/SubmitApproval` | Sends an approval or rejection to an existing workflow. |

The approval endpoints use function-level authorization in Azure. The greeting endpoints are anonymous, so anyone who can reach them can invoke them; use appropriate authentication and access controls for production.

## Project Structure

```text
.
|-- src/
|   `-- functions/
|       `-- helloCities.js
|-- .gitignore
|-- host.json
|-- LICENSE.md
|-- local.settings.example.json
|-- package-lock.json
|-- package.json
`-- README.md
```

`host.json` configures the Durable Task Scheduler provider and connection-setting name. `local.settings.json`, installed dependencies, and Azurite data are local artifacts and are not committed.

## How It Works: Durable Workflows

### Function Chaining

`chainingOrchestration` calls the `sayHello` activity for Tokyo, Seattle, and London one after another. Each call finishes before the next one starts.

### Fan-out/Fan-in

`fanOutFanInOrchestration` schedules greetings for multiple cities in parallel, then waits for all results before returning them.

### Approval Workflow

1. `StartApproval` receives a JSON request and starts `approvalOrchestration`. The response includes an instance ID and a status URL.
2. The orchestrator reads the request and waits for an external event named `Approval`. Durable Task Scheduler saves the workflow state while it waits.
3. `SubmitApproval` uses the instance ID to send an `approved` or `rejected` decision and an optional comment as the `Approval` event.
4. The orchestrator resumes and returns the original request and decision. The status changes from `Running` to `Completed`.

The example does not set an approval timeout, so it remains waiting until a decision is received or the instance is otherwise managed.

## Testing Scenarios

Run these examples in PowerShell after starting the local app.

### Scenario 1: Approve a Request

Start a workflow and check its status:

```powershell
$start = Invoke-RestMethod -Method Post -Uri http://localhost:7071/api/StartApproval `
  -ContentType 'application/json' -Body '{"request":"Test approval"}'
$start.id
Invoke-RestMethod -Uri $start.statusQueryGetUri | Select-Object runtimeStatus
```

The status becomes `Running` while the workflow waits. Submit the decision:

```powershell
$decision = @{
  instanceId = $start.id
  decision = 'approved'
  comment = 'Looks good.'
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri http://localhost:7071/api/SubmitApproval `
  -ContentType 'application/json' -Body $decision
```

Check the result, retrying if it has not completed yet:

```powershell
Invoke-RestMethod -Uri $start.statusQueryGetUri | ConvertTo-Json -Depth 10
```

The completed output contains the original request and the approved decision with its comment.

### Scenario 2: Reject a Request

Start a new workflow as above, then submit `decision = 'rejected'` with its instance ID. The completed output contains the rejected decision.

### Scenario 3: Run the Greeting Workflows

Send a POST to `/api/StartChaining` or `/api/StartFanOutFanIn` and use the returned status URL to inspect the result. Chaining returns greetings for Tokyo, Seattle, and London; fan-out/fan-in also includes Paris and Berlin.

## Key Concepts Demonstrated

- Orchestrators coordinate work; activities perform individual tasks.
- Durable workflow state is preserved while an orchestration waits.
- External events allow a human decision to resume a workflow.
- Local emulators support development; Azure resources host the deployed app.
- Managed identity and role assignments control access to the Azure scheduler.

## About

This JavaScript Azure Functions project was created while studying Microsoft's Create Serverless Applications material for the Azure Developer Associate Professional Certificate. It demonstrates durable workflow patterns, local testing, and deployment to Azure.

The project adapts Microsoft's [Durable Task Scheduler HelloCities sample](https://github.com/Azure-Samples/Durable-Task-Scheduler/tree/main/samples/durable-functions/javascript/HelloCities). See [LICENSE.md](LICENSE.md).

## Author

Daisy Viruet-Allen (boricua007)

GitHub: https://github.com/boricua007

LinkedIn: https://www.linkedin.com/in/daisyviruetallen/

---

Created: November 2026 | Runtime: Node.js 24 | Platform: Azure Functions Flex Consumption
