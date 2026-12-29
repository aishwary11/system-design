<a id="top"></a>

<div align="center">

<sub>AGENT FRAMEWORKS GUIDE</sub>

# AI Agent Frameworks — LangChain, LangGraph, Google ADK & Friends

<sub>16 SECTIONS · 18 MIN READ · 8 FRAMEWORKS · 30+ TOOLS</sub>

</div>

> [!TIP]
> **THE GUIDE** — What each agent framework actually gives you — chains, graphs, workflow agents, handoff swarms — and how to pick one without buying lock-in you cannot undo.

Everyone building an agent writes the same loop: assemble context, call the model, execute the tool it asked for, feed the result back. Frameworks are opinions about *where that loop lives* — in a pipe you compose, a graph you draw, a workflow tree you declare, or a runtime that hands control between agents. This guide compares the eight you will actually meet, shows the smallest working shape of each, and covers the parts the marketing pages skip: MCP integration, guardrail hooks, durability, tracing, and migration.

**Read this after** [Agentic AI & LLMs](agentic-ai-features.md) — that guide covers the primitives (tokens, ReAct, tool schemas, MCP, evals); this one covers the libraries people wrap around them.

---

## On this page

<details open>
<summary><b>15 sections</b></summary>

1. [The Landscape in One Table](#1-the-landscape-in-one-table)
2. [Four Shapes of Orchestration](#2-four-shapes-of-orchestration)
3. [LangChain — Composable Runnables](#3-langchain--composable-runnables)
4. [LangGraph — Explicit State Graphs](#4-langgraph--explicit-state-graphs)
5. [Google ADK — Agents as a Workflow Tree](#5-google-adk--agents-as-a-workflow-tree)
6. [OpenAI Agents SDK — Handoffs and Guardrails](#6-openai-agents-sdk--handoffs-and-guardrails)
7. [CrewAI and AutoGen — Role-Playing Multi-Agent](#7-crewai-and-autogen--role-playing-multi-agent)
8. [LlamaIndex Workflows and Semantic Kernel](#8-llamaindex-workflows-and-semantic-kernel)
9. [Choosing a Framework](#9-choosing-a-framework)
10. [MCP Across Frameworks](#10-mcp-across-frameworks)
11. [Guardrails, Framework by Framework](#11-guardrails-framework-by-framework)
12. [Durability and Long-Running Agents](#12-durability-and-long-running-agents)
13. [Tracing and Evaluation](#13-tracing-and-evaluation)
14. [Lock-In, Migration, and Version Pinning](#14-lock-in-migration-and-version-pinning)
15. [AI Tooling & Deployment Map](#15-ai-tooling--deployment-map)
16. [Related System Design Documents](#16-related-system-design-documents)

</details>

---

## 1. The Landscape in One Table

| Framework | Mental model | Language | Signature feature | Weak fit for |
| :--- | :--- | :--- | :--- | :--- |
| **LangChain** | composable pipes (`prompt → model → parser`) | Python, JS/TS | the widest integration catalog; standardized `Runnable` interface | anything long-running or stateful |
| **LangGraph** | state machine drawn as a graph | Python, JS/TS | checkpointing, interrupts, time travel — *durable* agents | teams that want no graph to maintain |
| **Google ADK** | tree of agents + tools, deployed on Google rails | Python, TypeScript, Go, Java, Kotlin | workflow agents (sequence/parallel/loop), first-class eval + deploy | non-GCP shops wanting zero cloud coupling |
| **OpenAI Agents SDK** | agents that hand off to each other | Python, JS/TS | built-in input/output guardrails, tracing, sessions | providers other than OpenAI as first-class |
| **CrewAI** | a crew with roles, goals, tasks | Python | fast to prototype role-based teams; Flows for determinism | fine-grained control over each step |
| **AutoGen / AG2** | agents that converse until done | Python, .NET | conversational group chat, code-executing agents | predictable production flows |
| **LlamaIndex Workflows** | event-driven steps | Python, TS | retrieval-first ecosystem + typed event bus | teams not doing RAG |
| **Semantic Kernel** | plugins (functions) + agents | C#, Python, Java | enterprise .NET story, Azure integration | greenfield Python-only teams |

Two more you will see in JS shops: **Vercel AI SDK** (streaming UI + tool calls, no orchestration opinions) and **Mastra** (TS-native graphs and workflows). Neither changes the decision below — pick the shape first, the logo second.

---

## 2. Four Shapes of Orchestration

Strip the branding and every framework is one of four shapes:

| Shape | Control flow | Debuggable as | Fails by |
| :--- | :--- | :--- | :--- |
| **Chain** | fixed pipeline, optional branches | a stack trace | one bad parser kills the run |
| **Graph** | explicit nodes + edges, loops allowed | replaying a checkpoint | graph grows into an unreadable diagram |
| **Workflow tree** | declared sequence / parallel / loop of agents | a tree walk | hidden state passed through `output_key`s |
| **Handoff swarm** | agent transfers control + context | a conversation log | ping-ponging between agents, no owner |

The baseline every framework wraps is ~60 lines. Understand it before adopting anything:

```javascript
// The whole "framework" — loop, tool dispatch, budget, stop condition
async function agent(goal, tools, llm, maxSteps = 8) {
  const messages = [{ role: "user", content: goal }];
  for (let step = 0; step < maxSteps; step++) {
    const out = await llm.chat({ messages, tools: Object.keys(tools) });
    messages.push(out.message);
    if (!out.toolCalls?.length) return out.text;
    for (const call of out.toolCalls) {
      const result = await tools[call.name](call.args);          // validate args first (see below)
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  return "step budget exhausted";                                // never loop forever
}
```

Adopt a framework when you need what this snippet lacks: persistence across restarts, human approval mid-run, parallel fan-out with deterministic joins, or a UI that shows the plan. Those are real requirements; "it looks tidy" is not.

---

## 3. LangChain — Composable Runnables

LangChain's contribution is a **uniform interface**: prompts, models, retrievers, parsers and tools all implement `Runnable` (`invoke`, `batch`, `stream`), so they compose with `|`.

```python
# no-run: pip install langchain langchain-openai
from langchain.agents import create_agent
from langchain.tools import tool

@tool
def get_order_status(order_id: str) -> str:
    """Return the shipping status for an order id."""
    return lookup(order_id)                  # your code

agent = create_agent(
    model="openai:gpt-5-mini",                # "<provider>:<model>" or a chat-model instance
    tools=[get_order_status],
    system_prompt="Be concise; always cite the order id.",   # v1 renamed prompt= to system_prompt=
)
result = agent.invoke({"messages": [{"role": "user", "content": "Where is order 8812?"}]})
print(result["messages"][-1].content_blocks)
```

LangChain 1.x renamed things you will see in older posts: `create_react_agent` (from `langgraph.prebuilt`) became `create_agent` in `langchain.agents`, and `prompt=` became `system_prompt=`. Invoke still takes `{"messages": [...]}` and returns the same shape, so `result["messages"][-1]` is your final message.

What it is genuinely good for:

- **Integrations** — hundreds of vector stores, loaders, model providers and parsers, all behind the same interface.
- **Retrieval pipelines** — `retriever | prompt | model | parser` is the shortest RAG you can write.
- **Portability** — swapping providers is a constructor change, not a rewrite, because the `Runnable` contract is stable.

Where it hurts: chains hide control flow, so a failure at step 7 reads like a stack trace through five library frames. Token accounting is spread across callbacks. And chains do not persist — a crash loses the run. That is exactly the gap LangGraph fills, which is why modern LangChain agents are built *on* LangGraph rather than beside it.

---

## 4. LangGraph — Explicit State Graphs

LangGraph makes the loop a **state machine**: nodes mutate a typed state object, edges decide what runs next, and a **checkpointer** persists state after every step. That single design decision buys four production features at once.

| Feature | Mechanism | Why it matters |
| :--- | :--- | :--- |
| **Durable execution** | checkpointer (`MemorySaver`, Postgres, Redis) after each node | a pod restart resumes mid-run, not from scratch |
| **Human-in-the-loop** | `interrupt(payload)` pauses; resume with `Command(resume=value)` | approve a refund, edit a plan, then resume |
| **Time travel** | replay from any checkpoint id | debug "why did it choose that tool at step 4" |
| **Subgraphs** | a compiled graph used as a node | teams own their slice; the parent stays readable |

```python
# no-run: pip install langgraph
from typing import TypedDict
from langgraph.graph import StateGraph, START, END
from langgraph.types import interrupt, Command
from langgraph.checkpoint.memory import InMemorySaver

class State(TypedDict):
    goal: str
    plan: list[str]
    result: str

def plan(state: State) -> dict: ...             # LLM call, returns a partial update
def act(state: State) -> dict: ...              # tool execution

def approve(state: State) -> dict:              # human-in-the-loop pause
    ok = interrupt({"question": "Approve this plan?", "plan": state["plan"]})
    return {"plan": state["plan"] if ok else []}

def route(state: State) -> str:                 # conditional edge
    return "approve" if state["plan"] else "done"

g = StateGraph(State)
g.add_node("plan", plan); g.add_node("approve", approve); g.add_node("act", act)
g.add_edge(START, "plan")
g.add_conditional_edges("plan", route, {"approve": "approve", "done": END})
g.add_edge("approve", "act"); g.add_edge("act", "plan")
graph = g.compile(checkpointer=InMemorySaver())     # durable checkpointer in production

cfg = {"configurable": {"thread_id": "acct-42"}}
graph.invoke({"goal": "reconcile invoices"}, config=cfg)   # runs until interrupt()
graph.invoke(Command(resume=True), config=cfg)             # human approved; same thread_id
```

Two interrupt rules that bite in review: on resume the runtime **re-executes the node from its first line** (so code before `interrupt()` runs again — keep it side-effect free), and resume values match interrupts **by index**, so never reorder `interrupt()` calls inside a node. `InMemorySaver` is the current name for the in-process checkpointer (`MemorySaver` still exists as an alias); production uses Postgres/Redis/SQLite checkpointers.

**Cost:** you now own a graph. Nodes and edges are code that must be reviewed, versioned and migrated when state shape changes. Keep graphs small (5–12 nodes); if yours looks like a subway map, the *problem* is under-specified, not the tool.

---

## 5. Google ADK — Agents as a Workflow Tree

Google's **Agent Development Kit (ADK)** models orchestration as composition: an `LlmAgent` reasons and calls tools; **workflow agents** (`SequentialAgent`, `ParallelAgent`, `LoopAgent`) compose children deterministically; and a `Runner` executes the tree with a **session service** holding conversation and state.

```python
# no-run: pip install google-adk
from google.adk.agents import LlmAgent, SequentialAgent

search = LlmAgent(
    name="search", model="gemini-flash-latest",
    instruction="Find candidate flights; return JSON only.",
    tools=[search_flights],                  # plain callables are wrapped as FunctionTool
    output_key="candidates",                 # final reply written into session.state
)
book = LlmAgent(
    name="book", model="gemini-flash-latest",
    instruction="Book the cheapest candidate under budget.",
    tools=[book_flight],
)
root_agent = SequentialAgent(name="travel", sub_agents=[search, book])   # `adk run` entry point
```

ADK ships Python, TypeScript, Go, Java and Kotlin runtimes; the Python package is `google-adk` and the module `google.adk`. The `sub_agents` tree is what the dev UI renders — `adk run <dir>` for the CLI, `adk web <dir>` for the browser UI, `adk eval` for trajectory assertions.

Distinctive pieces:

- **Workflow agents** — sequence, parallel, loop — give determinism *outside* the model, which is cheaper and more testable than asking an LLM to "please do these in order". Current releases also expose a `Workflow` class for graph-shaped edges when the tree is not enough.
- **Tools** — plain functions (auto-wrapped as `FunctionTool`), other agents (`AgentTool`), long-running tools, OpenAPI specs, and MCP tools via `McpToolset` (`from google.adk.tools.mcp_tool import McpToolset`) with stdio, SSE or streamable-HTTP connection params.
- **Sessions** — in-memory for dev, database or Vertex-managed for production; state is explicit and inspectable.
- **Callbacks and plugins** — hooks before/after model, agent and tool calls: the natural place for guardrails, caching and audit logging.
- **Eval + deploy** — `adk eval` for trajectory assertions, then deploy to Cloud Run, GKE or Vertex AI Agent Engine. That deployment path is the reason to choose it inside GCP.

Trade-off: you inherit Google's conventions (sessions, `output_key`, agent tree) and its best tooling is GCP-side. Outside GCP it is still usable — the runtime is open source — but you are carrying the deploy story yourself.

---

## 6. OpenAI Agents SDK — Handoffs and Guardrails

The SDK is deliberately small: `Agent`, `Runner`, `handoff`, `guardrail`, `session`, `trace`. Its opinion is **handoffs** — a triage agent transfers the conversation (and context) to a specialist instead of calling it as a tool.

```python
# no-run: pip install openai-agents
from agents import Agent, Runner, GuardrailFunctionOutput, handoff
from agents.decorators import input_guardrail

@input_guardrail
async def block_prompt_injection(ctx, agent, user_input) -> GuardrailFunctionOutput:
    flagged = await classify_injection(str(user_input))      # your classifier
    return GuardrailFunctionOutput(output_info=None, tripwire_triggered=flagged)

billing = Agent(name="Billing", instructions="Resolve invoices and refunds.")
triage = Agent(
    name="Triage",
    instructions="Route the user to the right specialist.",
    handoffs=[handoff(billing)],
    input_guardrails=[block_prompt_injection],
)
result = await Runner.run(triage, "I was charged twice in March")
```

Guardrails are first-class: an input guardrail can reject the run before the model sees it, an output guardrail runs on the final answer, and a tripwire raises `InputGuardrailTripwireTriggered` / `OutputGuardrailTripwireTriggered` instead of returning a prose apology. Two scoping rules from the docs: **input guardrails run only on the first agent in the chain, output guardrails only on the agent that produces the final output**, and tool guardrails run around function tools (including MCP tools whose server configures them). Tracing is on by default — convenient in development, a data-governance question in production (see §13). Lock-in is real: the ergonomics assume OpenAI models via the Responses API, though other providers can be adapted.

---

## 7. CrewAI and AutoGen — Role-Playing Multi-Agent

Both sell *teams*, and both are strongest for open-ended work where the path is discovered, not declared.

| | CrewAI | AutoGen / AG2 |
| :--- | :--- | :--- |
| Unit | crew → agents (role, goal, backstory) → tasks | agents in a group chat |
| Control | sequential or hierarchical process; **Flows** for deterministic graphs | conversational turn-taking, selector or round-robin |
| Strength | a working multi-agent demo in an afternoon; good task delegation | research-style collaboration, code execution loops |
| Risk | role-play prose in prompts inflates tokens; hidden delegation | unbounded conversations, emergent (untestable) behaviour |

```python
# no-run: pip install crewai
from crewai import Agent, Task, Crew, Process

researcher = Agent(role="Researcher", goal="Find primary sources", backstory="Careful and cited.")
writer = Agent(role="Writer", goal="Write the brief", backstory="Terse, factual.")
crew = Crew(
    agents=[researcher, writer],
    tasks=[Task(description="Collect sources on shard rebalancing",
                expected_output="A cited source list", agent=researcher),
           Task(description="Write a 300-word brief",
                expected_output="A 300-word brief", agent=writer)],
    process=Process.sequential,
)
print(crew.kickoff())
```

Production rule for both: **the orchestration must be code, not vibes.** If a run's path depends on agents negotiating, you cannot promise latency, cost or correctness. Use crews for exploration and offline batch work; put the customer-facing path behind a graph or workflow tree.

---

## 8. LlamaIndex Workflows and Semantic Kernel

**LlamaIndex** began as a retrieval library and its **Workflows** layer is an event bus: `@step` functions subscribe to event types, emit new events, and the runtime routes them. Retrieval-heavy agents fit naturally because the index abstractions (chunking, metadata filters, rerankers, query engines) are already there. The import path is `llama_index.core.workflow` (Workflows also installs standalone as `workflows`), steps are `async`, and keyword arguments to `run()` become fields on the `StartEvent`.

```python
# no-run: pip install llama-index
from llama_index.core.workflow import Workflow, step, StartEvent, StopEvent, Event

class Retrieved(Event):
    query: str
    docs: list[str]

class RagFlow(Workflow):
    def __init__(self, index, llm, **kwargs):
        super().__init__(**kwargs)
        self.index, self.llm = index, llm

    @step
    async def retrieve(self, ev: StartEvent) -> Retrieved:
        nodes = self.index.as_retriever().retrieve(ev.query)      # retrieval is sync
        return Retrieved(query=ev.query, docs=[n.get_content() for n in nodes])

    @step
    async def answer(self, ev: Retrieved) -> StopEvent:
        context = "\n\n".join(ev.docs)
        response = await self.llm.acomplete(f"Context:\n{context}\n\nQ: {ev.query}")
        return StopEvent(result=str(response))

# result = await RagFlow(index, llm).run(query="why do shards rebalance?")
```

**Semantic Kernel** is Microsoft's answer for polyglot enterprises: *plugins* are classes of `@kernel_function` methods, *agents* wrap a model plus instructions, and everything is designed to sit beside existing .NET services, Azure OpenAI and Microsoft 365 data. Choose it when the surrounding system is C#; the Python side is competent but the ecosystem's centre of gravity is .NET.

---

## 9. Choosing a Framework

| Requirement | Pick |
| :--- | :--- |
| Prototype a multi-step pipeline this week | LangChain (or plain code) |
| Long-running runs that must survive restarts, with approvals | **LangGraph** |
| Deterministic sequence/parallel/loop over agents, on GCP | **ADK** |
| Chat triage with handoffs + hard input/output guardrails | **OpenAI Agents SDK** |
| Role-based team for research or batch content | CrewAI |
| Conversation-heavy experimentation, code execution | AutoGen |
| Retrieval is the product, orchestration is thin | LlamaIndex Workflows |
| Existing .NET platform, Azure identity and data | Semantic Kernel |

Three rules that outrank the table:

1. **Start with no framework.** A 60-line loop with your own tracing beats a framework you cannot read. Add one when a *named* requirement appears (durability, approvals, fan-out).
2. **Pick the shape, not the brand.** Graph frameworks and handoff frameworks fail differently; choose the failure mode you can operate.
3. **The framework must not own your prompts or your state.** Keep prompt files and state schemas in your repo so a library upgrade is not a rewrite.

---

## 10. MCP Across Frameworks

Every framework above can consume MCP servers, which is the point of the protocol: tools stop being framework-specific. The adapter names differ; the shape does not.

| Framework | Integration |
| :--- | :--- |
| LangChain / LangGraph | `langchain-mcp-adapters` converts MCP tools into LangChain tools |
| Google ADK | `McpToolset` with `StdioConnectionParams` / `SseConnectionParams` / `StreamableHTTPConnectionParams` |
| OpenAI Agents SDK | `MCPServerStdio` / `MCPServerSse` / hosted MCP tools on the Responses API |
| CrewAI | MCP tool adapters per agent |
| LlamaIndex | MCP client wrapping servers as tool specs |
| Semantic Kernel | MCP plugin bridge |

Two operational consequences:

- **Tool catalogs become shared infrastructure.** One Postgres MCP server serves every agent; changes ship once. Treat the catalog like an API: version it, review descriptions, and cache `tools/list` (the 2026-07-28 MCP revision explicitly supports cache hints and deterministic ordering).
- **Authorization moves to the server.** The agent never sees database credentials; the MCP server enforces per-caller scope. That is the security win, and it is also the new attack surface — a malicious or compromised server can return poisoned tool descriptions (see [Agentic AI §3](agentic-ai-features.md#3-tool-integration--mcp-model-context-protocol)).

---

## 11. Guardrails, Framework by Framework

Guardrails are not a library you bolt on at the end; they are hooks at three boundaries — **input**, **tool call**, **output** — plus a **budget** that bounds all three.

| Framework | Input | Tool/action | Output |
| :--- | :--- | :--- | :--- |
| LangChain | custom `Runnable` before the model | tool wrapper / `ToolException` | output parser + validator |
| LangGraph | first node, or `interrupt()` | node-level policy check | final node before `END` |
| ADK | `before_model_callback` / plugins | `before_tool_callback` | `after_model_callback` |
| OpenAI Agents SDK | `InputGuardrail` (tripwire) | tool approval / `needs_approval` | `OutputGuardrail` |
| CrewAI | task guardrails | tool-level checks | task output validators |
| LlamaIndex | workflow step before LLM | tool spec wrapper | `StopEvent` validation |

The rule that survives every framework: **enforce in code the agent cannot rewrite.** A system prompt saying "never refund above $200" is documentation; a check in the tool executor is a control. See [Agentic AI §9](agentic-ai-features.md#9-guardrails--security) for the threat table and the confirmation-gate pattern.

---

## 12. Durability and Long-Running Agents

An agent that runs for 40 minutes is a distributed system problem wearing an AI hat: process crashes, deploys, timeouts and duplicate side effects.

| Need | Mechanism |
| :--- | :--- |
| Resume after a crash | LangGraph checkpointer, ADK session service, Temporal workflow state |
| Exactly-once side effects | idempotency keys on every tool that writes (`system-design-payment-system.md`) |
| Human approval gates | LangGraph `interrupt` + `Command(resume=...)`, ADK tool confirmation, OpenAI SDK tool approval |
| Retry without re-running the model | persist the plan; retry only the failed step |
| Kill switch | per-run token + wall-clock budget checked between steps |

The underrated pattern is **separation of planning from execution**: persist the plan as data, then execute steps idempotently. A re-plan is expensive and non-deterministic; a step retry is cheap and safe. Temporal (or Restate/Inngest) is the right home when the workflow spans hours and must be observable by non-AI engineers; LangGraph's checkpointer covers the common case inside one service.

---

## 13. Tracing and Evaluation

| Layer | What to capture | Tooling |
| :--- | :--- | :--- |
| Span per model call | model, tokens in/out, latency, cache hit, cost | OpenTelemetry GenAI semconv |
| Span per tool call | name, args (redacted), result size, error, duration | OTel + your tracer |
| Run-level | goal, plan, step count, approvals, final status | LangSmith / Langfuse / ADK + Cloud Trace |
| Quality | golden-set scores, judge verdicts, regression delta | your eval harness in CI |

Framework-specific observability is convenient (LangSmith for LangChain/LangGraph, OpenAI's trace dashboard, Cloud Trace for ADK) but it is also a data-egress decision: prompts and tool results leave your network. The portable answer is **OTel GenAI attributes** exported to your own collector — then the framework is swappable without losing history.

**Eval gate:** every framework change (library upgrade, prompt edit, model swap) should run the same golden set. Keep the harness framework-agnostic — it should call your agent through one `run(goal) -> result` function, not through framework internals.

---

## 14. Lock-In, Migration, and Version Pinning

| Lock-in vector | Mitigation |
| :--- | :--- |
| Framework-specific state/checkpoint format | keep the canonical state in your DB; treat checkpoints as cache |
| Prompt templates embedded in code | external prompt files, versioned with the app |
| Provider SDK assumptions | route through an AI gateway (`system-design-ai-gateway.md`) |
| Tracing vendor | OTel export; vendor dashboard as a view, not the source of truth |
| Tool definitions | MCP servers, not framework decorators |

Version discipline matters more here than in most libraries, because **minor releases change model-facing behaviour**: tool-call serialization, retry policy, default temperatures. Pin exact versions, read changelogs for prompt-facing changes, and gate upgrades behind the eval suite — a "patch" that reorders tool schemas can invalidate your provider's prompt cache and double your bill.

---

## 15. AI Tooling & Deployment Map

The framework is one box in a stack. This is the rest of it — who does what, and the point at which you should stop hand-rolling.

### 15.1 Observability and evaluation

| Tool | What it is | Reach for it when |
| :--- | :--- | :--- |
| **Langfuse** | open-source LLM observability + prompt management + evals, self-hostable | you want traces, prompt versions and scores in one place, on your own infrastructure |
| **LangSmith** | LangChain's hosted tracing/eval platform | the stack is LangChain/LangGraph and you accept the SaaS dependency |
| **Arize Phoenix** | open-source tracing + eval, OTel-native | you already run OTel collectors and want vendor-neutral spans |
| **Braintrust** | eval-first platform (datasets, scorers, CI) | eval quality is the bottleneck, not tracing |
| **W&B Weave** | experiment tracking plus LLM traces | research/ML teams already live in Weights & Biases |
| **Helicone** | proxy-based logging, caching, rate limits | you want observability with a one-line base-URL change |
| **Opik** | open-source tracing/eval suite | self-hosted alternative to LangSmith |
| **promptfoo** | CLI eval + red-team harness | CI gates and prompt-injection regression tests |
| **Ragas / DeepEval** | RAG and agent metrics as assertions | retrieval quality is a release-blocking metric |
| **OpenTelemetry GenAI** | the wire format (`gen_ai.*` attributes) | always — everything above should ingest it |

Instrument once with OTel, then pick a backend. Framework-specific tracers are a convenience layer; the collector is the contract (see §13).

### 15.2 Gateways, routing and quotas

| Tool | Role |
| :--- | :--- |
| **LiteLLM** | open-source proxy that normalizes 100+ providers behind one OpenAI-shaped API, with budgets and keys |
| **Portkey** | gateway with routing, caching, guardrails and observability |
| **OpenRouter** | hosted multi-provider routing with failover |
| **Kong / Cloudflare AI Gateway / Envoy AI Gateway** | AI traffic control inside an existing gateway estate |
| Provider-native (Bedrock, Vertex, Azure AI Foundry) | quota, IAM and regional isolation without a new hop |

Rule: the application talks to *one* gateway endpoint. Provider keys, retries, fallbacks and cost accounting live there — never in agent code (`system-design-ai-gateway.md`).

### 15.3 Guardrail products

| Tool | Layer |
| :--- | :--- |
| **Guardrails AI** | schema/validators around structured outputs (`guardrails-ai`) |
| **NeMo Guardrails** | dialogue-flow policies (Colang) in front of a model |
| **Llama Guard / Prompt Guard / ShieldGemma** | classifier models for input/output safety |
| **Provider moderation endpoints** | cheap first-pass content policy |
| **OPA / Cedar** | policy-as-code over request attributes and tool scopes |

Buy the classifiers, own the action policy. Refund limits, row caps and allowlists belong in your tool executor (§11), not in a vendor dashboard.

### 15.4 Serving and inference

| Tool | What it gives you |
| :--- | :--- |
| **vLLM** | PagedAttention, continuous batching, prefix caching — the default self-hosted engine |
| **SGLang** | RadixAttention prefix reuse, fast structured output |
| **TGI** | Hugging Face serving, broad model support |
| **Ollama** | local/dev single-command models |
| **Triton / TensorRT-LLM** | NVIDIA-optimized kernels, multi-model serving |
| **Ray Serve / KServe / BentoML** | autoscaling, canary, multi-model routing on Kubernetes |
| **Modal / RunPod / Together / Fireworks / Groq / Cerebras** | serverless or hosted inference without owning GPUs |

Capacity math lives in `system-design-llm-inference.md` and `system-design-gpu-scheduler.md`; the serving choice follows from tokens/sec, context length and whether you need the weights.

### 15.5 Durable execution and workflow

| Tool | Fit |
| :--- | :--- |
| **Temporal** | long-running, exactly-once-ish workflows with retries and visibility |
| **Restate / Inngest** | durable functions with less infrastructure |
| **Prefect / Dagster / Airflow** | scheduled batch pipelines (evals, re-indexing, fine-tunes) |
| **LangGraph checkpointer** | in-service durability for one agent graph |

If a run can last longer than a request and must survive a deploy, it belongs in a workflow engine — not in a `while` loop holding a process open.

### 15.6 Retrieval and vector storage

| Tool | Position |
| :--- | :--- |
| **pgvector** | vectors beside your relational data; simplest operations story |
| **Qdrant / Weaviate / Milvus** | dedicated ANN engines with filtering and horizontal scale |
| **Pinecone** | managed ANN, least ops |
| **Chroma** | local prototypes |
| **Elasticsearch / OpenSearch** | hybrid BM25 + kNN where search already exists |

Start with pgvector until filtering, recall or index size forces a dedicated store; migrating embeddings later means re-embedding the corpus, so pick the embedding model deliberately.

### 15.7 The deployment pipeline for an agent

Agents ship like code with two extra artifacts: **prompts** and **models**. Both are versioned inputs, and both can change behaviour without a line of application code.

```text
prompt change ─┐
model bump ────┼─▶ eval gate (golden set + red team) ─▶ build image (agent + prompts pinned)
code change ───┘                                             │
                                                             ▼
                        staging (shadow traffic) ─▶ canary 5% ─▶ ramp 25/50/100%
                                                             │
                                       guardrail metrics (block rate, groundedness, cost/req)
                                                             │
                                                        auto-rollback
```

| Gate | Blocks the deploy when |
| :--- | :--- |
| **Eval suite** | golden-set score drops, or a red-team case trips |
| **Cost check** | tokens/request or $/request exceeds the budget delta |
| **Latency check** | p95 end-to-end regresses beyond the SLO |
| **Guardrail metrics** | block rate, false positives or refusal rate move sharply |
| **Shadow diff** | new model's tool choices diverge from production on live traffic |

Deployment targets, in increasing control: **managed agent runtimes** (Vertex AI Agent Engine, Bedrock AgentCore/Agents, Azure AI Foundry) → **container platforms** (Cloud Run, ECS, App Service) → **Kubernetes** (KServe, Ray Serve, vLLM) → **bare GPUs**. Pick the least operational surface that meets data-residency and latency requirements; the agent code should not know which one it runs on.

### 15.8 A reference stack by stage

| Stage | Minimum viable | Add when it hurts |
| :--- | :--- | :--- |
| **Prototype** | one framework + a gateway + local traces | nothing — keep it boring |
| **Internal beta** | OTel traces → Langfuse/Phoenix, prompt files in git, eval set of 20–50 cases in CI | guardrail classifiers, per-user quotas |
| **Production** | pinned prompts/models, canary + auto-rollback, gateway quotas, trace sampling, PII redaction | dedicated vector store, workflow engine, fine-tuning |
| **Multi-tenant** | per-tenant keys and budgets, data isolation, audit log of tool calls | cell-based isolation (`system-design-concepts.md` §46) |

Everything above exists in the repo's [Tools guide](tools.md) as a which-tool-when table; this section only orders it for AI workloads. Data, labeling, training, feature-store, sandbox, voice and memory tools are mapped in [AI all-in-one §45](ai-all-in-one.md#s45).

### 15.9 Basic-to-advanced ladder

| Level | What to be able to do | Read |
| :--- | :--- | :--- |
| **Basic** | Explain the agent loop, choose plain code vs a framework, define tools and stop conditions | §1–§2, §9 |
| **Intermediate** | Build a stateful agent with checkpoints, interrupts, streaming and guardrails | §3–§6, §11–§12 |
| **Advanced** | Choose the orchestration shape, add MCP/A2A, trace, evaluate and version prompts and models | §4, §7–§8, §10, §13 |
| **Production** | Run durable workflows, gate upgrades with evals, control cost, roll back and migrate frameworks | §12, §14–§15 |

---

## 16. Related System Design Documents

- [Agentic AI & LLMs](agentic-ai-features.md) — the primitives these frameworks wrap: ReAct, MCP, guardrails, evals
- [LLM Inference](system-design-llm-inference.md) — the serving layer under every framework
- [AI Gateway](system-design-ai-gateway.md) — provider routing, quotas and cost accounting the framework should not own
- [Code Deployment](system-design-code-deployment.md) — eval suites as a CI gate
- [Payment System](system-design-payment-system.md) — idempotency for side-effectful tools
- [Online Judge](system-design-online-judge.md) — sandboxing for code-execution tools
- [Observability Pipeline](system-design-observability-pipeline.md) — where GenAI traces land
- [Cloud Services Map](cloud.md) — managed agent runtimes (Bedrock Agents, Vertex Agent Engine, Foundry)

## Hidden Tips & Tricks

**1. Frameworks leak into your tests.** If a unit test imports the framework to assert behaviour, you have coupled your suite to a library that ships monthly. Test the agent through one boundary function; framework-specific graphs get integration tests only.

**2. Checkpointing is not backup.** A checkpointer stores the run so it can resume; it is not an audit log and usually not encrypted per tenant. If a regulator asks "what did the agent do on 3 March", the answer must come from your event log, not `MemorySaver`.

**3. Handoffs duplicate context unless you prune.** Each handoff re-sends the conversation to a new agent — with a different system prompt. Long chats balloon token cost after the third hop. Summarize on handoff, or pass structured state instead of the transcript.

**4. `interrupt()` is a schema commitment.** The state you pause on becomes data a human edits and a later version must read. Version your state shape from day one; changing it invalidates every in-flight approval.

**5. The framework's retry is not your retry.** Most frameworks retry model calls; almost none retry tool side effects safely. Wrap write-tools in idempotency keys and let the framework retry the model freely.

**6. Eval your framework upgrade like a model upgrade.** A new LangGraph checkpoint format or an ADK callback signature change is a behaviour change. Run the golden set against the new version before merging the bump — "it compiles" proves nothing about tool selection.

## Do's & Don'ts

| ✅ Do | ❌ Don't |
| :--- | :--- |
| Start with a plain loop; adopt a framework for a named requirement | Don't pick a framework before you know the orchestration shape you need |
| Keep prompts, state schemas and tool definitions in your repo | Don't let the library own the artifacts your product depends on |
| Enforce guardrails in tool executors and output validators | Don't rely on system-prompt instructions as a security control |
| Persist plans; retry steps idempotently | Don't re-run an entire agent to recover one failed tool call |
| Export traces via OTel to your own collector | Don't make a vendor dashboard the only record of agent behaviour |
| Pin versions and gate upgrades behind the eval suite | Don't float framework versions in production |

---

<p align="right"><a href="#top">↑ Back to top</a></p>
