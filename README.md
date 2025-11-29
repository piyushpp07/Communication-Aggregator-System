# Communication Aggregator System

This project is a simplified version of a Communication Aggregator System, a backend
that receives messages from multiple sources and routes them intelligently to the right
communication channel (Email, SMS, WhatsApp, etc.).

## Services

The system is composed of the following services:

*   **Task Router Service**: The entry point of the system. It's a GraphQL server that receives messages from clients, validates them, and publishes them to the appropriate RabbitMQ queue.
*   **Delivery Service**: Consumes messages from the RabbitMQ queues and simulates sending them to the final destination (e.g., via email, SMS, or WhatsApp).
*   **Logging Service**: Consumes log messages from all services and saves them to Elasticsearch.
*   **RabbitMQ**: A message broker that enables asynchronous communication between the services.
*   **Elasticsearch**: A search engine that stores and indexes the logs from all services.
*   **Kibana**: A visualization tool that allows you to explore and analyze the logs stored in Elasticsearch.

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

## Getting Started

### Prerequisites

*   [Docker](https://docs.docker.com/get-docker/)
*   [Docker Compose](https://docs.docker.com/compose/install/)

### Installation

1.  Clone the repository:

    ```bash
    git clone https://github.com/piyushpp07/Communication-Aggregator-System.git
    ```

2.  Navigate to the project directory:

    ```bash
    cd Communication-Aggregator-System
    ```

3.  Build and start the services:

    ```bash
    docker-compose up --build
    ```

## Usage

The services will be available at the following ports:

*   **Task Router Service (GraphQL)**: `http://localhost:3000/graphql`
*   **RabbitMQ Management**: `http://localhost:15672`
*   **Kibana**: `http://localhost:5601`
*   **Elasticsearch**: `http://localhost:9200`

You can use the GraphiQL interface at `http://localhost:3000/graphql` to send messages.

### Send an Email

**Mutation:**

```graphql
mutation {
  sendMessage(channel: "email", body: "This is an email message.")
}
```

### Send an SMS

**Mutation:**

```graphql
mutation {
  sendMessage(channel: "sms", body: "This is an SMS message.")
}
```

### Send a WhatsApp Message

**Mutation:**

```graphql
mutation {
  sendMessage(channel: "whatsapp", body: "This is a WhatsApp message.")
}
```

### Checking Logs in Kibana

1.  Open Kibana in your browser at `http://localhost:5601`.
2.  Go to the "Discover" section.
3.  Create a data view with the name `logs` and the index pattern `logs`.
4.  Select `@timestamp` as the timestamp field.
5.  You should now see the logs from all the services. You can filter them by service name, trace ID, etc.

## Running the tests

This project does not have any tests yet.

## Deployment

The Docker images for the services are available on Docker Hub:

*   [piyushp007/task-router-service](https://hub.docker.com/r/piyushp007/task-router-service)
*   [piyushp007/delivery-service](https://hub.docker.com/r/piyushp007/delivery-service)
*   [piyushp007/logging-service](https://hub.docker.com/r/piyushp007/logging-service)

You can pull the images and run them directly, or you can use the `docker-compose.yml` file in this repository to run the entire system.