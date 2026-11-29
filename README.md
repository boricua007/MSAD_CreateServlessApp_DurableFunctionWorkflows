# Durable Functions workflows

A JavaScript Azure Functions app demonstrating function chaining, fan-out/fan-in, and an approval workflow using Durable Task Scheduler.

The approval workflow starts with `StartApproval`, waits for an `Approval` event, and resumes when `SubmitApproval` sends an approved or rejected decision.

## Run locally

Prerequisites: Node.js 24, Azure Functions Core Tools v4, Docker, and Azurite.

1. Copy `local.settings.example.json` to `local.settings.json`.
2. Start the Durable Task Scheduler emulator:
   ```sh
   docker run -d -p 8080:8080 -p 8082:8082 mcr.microsoft.com/dts/dts-emulator:latest
   ```
3. Start Azurite, then install dependencies and start the app:
   ```sh
   azurite
   ```
   In another terminal:
   ```sh
   npm install
   func start
   ```

Start an approval with a POST to `http://localhost:7071/api/StartApproval`:

```json
{ "request": "Test approval" }
```

The response contains an instance ID and a status URL. Submit a decision with a POST to `http://localhost:7071/api/SubmitApproval`:

```json
{ "instanceId": "<instance ID>", "decision": "approved", "comment": "Looks good." }
```

Check the status URL to see the completed workflow and its output. The approval endpoints require a function key when hosted in Azure; keep keys and settings out of source control.

## Source and license

Adapted from Microsoft's [Durable Task Scheduler HelloCities sample](https://github.com/Azure-Samples/Durable-Task-Scheduler/tree/main/samples/durable-functions/javascript/HelloCities). See [LICENSE.md](LICENSE.md).
