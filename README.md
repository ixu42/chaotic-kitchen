# Chaotic Kitchen

## Browser demo

[Open the live kitchen](https://ixu42.github.io/chaotic-kitchen/) or open `site/index.html` directly. No installation or server is required. Try rush hour, then set the order rate to zero and watch the queues drain. Choose 100% burns to follow a ticket through two retries and a discard.

Switch between **Kitchen** and **Kafka** at any time. Both views share orders, controls and a clock. Pause to compare the active ticket IDs with the worker labels. In Kafka view, blue arrows route new orders, green leads to pickup, orange tracks failures and gold returns retries to the original station. The dots illustrate recent events, so the counters can update before a dot arrives. The system reduced-motion setting hides the dots.

The Kafka dashboard samples incoming and completed orders once per simulated second and keeps 30 seconds of history. Lag charts sample the waiting queues, excluding active work. The numbers next to them and the partition table show current queue sizes. Each station still runs a single worker. The simulator assigns orders to three partitions using the order ID modulo three, and offsets start at zero per topic and partition. This illustrates key affinity without reproducing a Kafka client’s hash function.

In **Event inspector**, select a recent record to keep its fields visible as new records arrive. Choose **Follow latest** to resume live updates. Reset clears the selection and history.

The browser simulates the station workers and retry delays with local state. Automatic arrivals pause at 100 open orders and resume at 90. Manual orders can use any free slot. The event log shows the latest 20 simulated topic events. Reloading starts a fresh session. The Docker setup below runs the actual Kafka application.

Run `node --test tests/demo.cjs` to check the simulation. For GitHub Pages, select GitHub Actions under Settings → Pages. The Kitchen demo workflow publishes only `site/` on changes to the demo on main or by manual dispatch from main.

A Kafka hobby project: a chaotic restaurant kitchen.

Orders stream in on Kafka. A router sends them to grill / drinks / dessert stations.
Stations sometimes burn food → **dead-letter topic**. A retryer requeues with backoff
(or discards after max attempts). A live board shows the madness.

Useful for learning: topics, producers, consumers, consumer groups, keys, DLQ.

## Tech stack

- Apache Kafka 4.3.1 (Docker, KRaft)
- Python 3.12
- `confluent-kafka` 2.15.1
- FastAPI + Uvicorn (local web board)
- Prometheus + Grafana (ops dashboards)

## Architecture

```mermaid
flowchart LR
    A[Order producer] --> B[Incoming orders]
    B --> C[Router]
    C --> D[Kitchen stations]
    D -->|Success| E[Ready orders]
    D -->|Failure| F[Burnt orders]
    F -->|Retry after backoff| D
    F -->|Max attempts| H[Discarded]
    B -.-> G[Live board]
    D -.-> G
    E -.-> G
    F -.-> G
    H -.-> G
```

Solid arrows = order path. Dotted arrows = live board observing. Stations = grill / drinks / dessert.

## Topics

| Topic | Role |
|--------|------|
| `orders.incoming` | New orders |
| `station.grill` | Hot food |
| `station.drinks` | Drinks |
| `station.dessert` | Desserts |
| `orders.ready` | Completed |
| `orders.burnt` | Dead-letter (failures, retried) |
| `orders.discarded` | Gave up after max attempts / poison |

## Quick start (all Docker)

```bash
docker compose --profile app up --build -d
```

This starts Kafka, all workers, the web board, Prometheus, and Grafana. Open
http://127.0.0.1:8000 and place orders from the UI.

To continuously produce two orders per second:

```bash
docker compose run --rm producer
```

## Local development

Use this workflow when editing Python so you do not need to rebuild the image:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
docker compose up -d

# Terminal 1 — router, stations, retry, web board → http://127.0.0.1:8000
python run_kitchen.py

# Terminal 2 — flood the kitchen (orders per second)
python producer/main.py 2
```

Do not run `run_kitchen.py` while the Compose `app` profile is active: that would
start duplicate workers and both web processes would compete for port 8000.

The board shows counts, recent events, and a **Place order** button
(sends one message to `orders.incoming`; works with or without the flood producer).

Optional ASCII board (uses its own consumer group; can run beside the web board):

```bash
python board/main.py
```

Turn up the producer rate (`5`, `10`, …) and watch grill lag / burns climb.

## Ops dashboards (Prometheus + Grafana)

Both Docker workflows start Kafka exporter, Prometheus, and Grafana.

| UI | URL |
|----|-----|
| Web board | http://127.0.0.1:8000 |
| Grafana | http://127.0.0.1:3000 (anonymous viewer, or `admin` / `admin`) |
| Prometheus | http://127.0.0.1:9090 |

Open the **Chaotic Kitchen** dashboard in Grafana for event rates, burn share, and consumer lag.

App metrics are scraped from the web board (`/metrics`), whether it runs locally or
in Compose. Lag comes from `kafka-exporter`.

## Optional: inspect topics

```bash
# list topics
docker exec -it chaotic-kitchen-kafka \
  /opt/kafka/bin/kafka-topics.sh \
  --bootstrap-server localhost:9092 \
  --list

# consume from the beginning (Ctrl+C to stop)
docker exec -it chaotic-kitchen-kafka \
  /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 \
  --topic orders.incoming \
  --from-beginning \
  --property print.key=true \
  --property key.separator=" | "
```

Swap `orders.incoming` for `station.grill`, `orders.ready`, `orders.burnt`, `orders.discarded`, etc.

## Stop

```bash
# All-Docker workflow
docker compose --profile app down -v

# Local-development workflow
docker compose down -v
```

## Concepts covered

- Event-driven pipeline with multiple consumer groups
- Partition key = `order_id` (ordering per order)
- Dead-letter topic with retry and a final discard topic
- Backoff before retry — without a pause, burnt orders can loop `burnt → station → burnt` and flood the system
- Backpressure / lag visible when grill is slower than intake
- Prometheus metrics + Grafana for rates, burn share, and consumer lag

## Kitchen graphics

The browser demo uses a locally bundled [PixiJS Legacy 7.4.3](https://www.npmjs.com/package/pixi.js-legacy/v/7.4.3) Canvas renderer. Its [MIT license](site/vendor/PIXI-LICENSE.txt) is included. The room and characters are drawn in `site/scene.js`. The scene follows the same simulation clock as the station summaries. Pause freezes both, and the system reduced-motion preference disables movement. The controls and station summaries also work without the renderer.

Run `node tests/scene.cjs` with Playwright and its Firefox build installed to check desktop and mobile controls, idle rendering, reduced motion and failure recovery.

For a temporary test installation on Linux, run these commands from the repository root.

```bash
test_dir=$(mktemp -d)
npm install --prefix "$test_dir" playwright@1.51.1
"$test_dir/node_modules/.bin/playwright" install firefox
NODE_PATH="$test_dir/node_modules" node tests/scene.cjs
```
