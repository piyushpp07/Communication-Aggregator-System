# Communication Aggregator System

This project is a simplified version of a Communication Aggregator System, a backend
that receives messages from multiple sources and routes them intelligently to the right
communication channel (Email, SMS, WhatsApp, etc.).

## High-Level Design (HLD)

### Architectural Diagram

```
+---------------------+   GraphQL      +-----------------------+   AMQP (RabbitMQ)   +--------------------+
|       Client        | -------------> |  Task Router Service  | ----------------> |  Delivery Service  |
+---------------------+                +-----------------------+                   +--------------------+
                                                 |                                      |
                                                 | AMQP (RabbitMQ)                      | AMQP (RabbitMQ)
                                                 v                                      v
                                           +-----------------------+            +-----------------------+
                                           |    Logging Service    | <----------+    Logging Service    |
                                           +-----------------------+            +-----------------------+
                                                 |
                                                 v
                                        +-----------------+
                                        |  Elasticsearch  |
                                        +-----------------+
                                                 |
                                                 v
                                           +---------+
                                           |  Kibana |
                                           +---------+
```

### Data Flow

1.  A client sends a GraphQL mutation to the `Task Router Service` with a message payload containing `channel` and `body`.
2.  The `Task Router Service` validates the payload, checks for duplicates, and publishes the message to a RabbitMQ queue corresponding to the specified channel (e.g., `email`, `sms`, `whatsapp`). It also sends logs to a `logs` queue in RabbitMQ.
3.  The `Delivery Service` consumes messages from the `email`, `sms`, and `whatsapp` queues. It simulates sending the message and sends logs to the `logs` queue.
4.  The `Logging Service` consumes logs from the `logs` queue and saves them to Elasticsearch.
5.  Kibana can be used to visualize the logs stored in Elasticsearch.

### Communication Pattern

The services communicate asynchronously using a message broker (RabbitMQ). This pattern was chosen for the following reasons:

*   **Decoupling**: Services are decoupled from each other. The `Task Router Service` doesn't need to know the address of the `Delivery Service`, it only needs to know about the RabbitMQ instance.
*   **Scalability**: We can scale the number of `Delivery Service` instances independently to handle a high volume of messages.
*   **Resilience**: If a `Delivery Service` instance fails, messages will be retained in the queue and can be processed by another instance once it's available.

## Setup and Run

### Prerequisites

*   Docker
*   Docker Compose

### Running the System

1.  Clone the repository.
2.  Run the following command in the root directory of the project:

    ```bash
    docker-compose up --build
    ```

This will build the Docker images for each service and start all the containers.

The services will be available at the following ports:

*   **Task Router Service (GraphQL)**: `http://localhost:3000/graphql`
*   **RabbitMQ Management**: `http://localhost:15672`
*   **Kibana**: `http://localhost:5601`

## Example Payloads and Expected Output

You can use the GraphiQL interface at `http://localhost:3000/graphql` to send messages.

### Send an Email

**Mutation:**

```graphql
mutation {
  sendMessage(channel: "email", body: "This is an email message.")
}
```

**Expected Output:**

The GraphQL response will be:

```json
{
  "data": {
    "sendMessage": "Message accepted"
  }
}
```

The `Delivery Service` will log the following message to the console:

```
[email] - Sending message: This is an email message.
```

### Send an SMS

**Mutation:**

```graphql
mutation {
  sendMessage(channel: "sms", body: "This is an SMS message.")
}
```

**Expected Output:**

The GraphQL response will be:

```json
{
  "data": {
    "sendMessage": "Message accepted"
  }
}
```

The `Delivery Service` will log the following message to the console:

```
[sms] - Sending message: This is an SMS message.
```

### Checking Logs in Kibana

1.  Open Kibana in your browser at `http://localhost:5601`.
2.  Go to the "Discover" section.
3.  You should see the logs from all the services. You can filter them by service name, trace ID, etc.
