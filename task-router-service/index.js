import express from "express";
import amqp from "amqplib";
import { v4 as uuidv4 } from "uuid";
import winston from "winston";
import Transport from "winston-transport";
import { graphqlHTTP } from "express-graphql";
import { buildSchema } from "graphql";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const port = 3000;
const amqpUrl = process.env.AMQP_URL || "amqp://localhost";

let channel;
const receivedMessages = new Set();

// Custom Winston transport for RabbitMQ
class RabbitMQTransport extends Transport {
  constructor(opts) {
    super(opts);
    this.channel = opts.channel;
    this.queue = opts.queue;
  }

  log(info, callback) {
    if (this.channel) {
      this.channel.sendToQueue(this.queue, Buffer.from(JSON.stringify(info)));
    }
    callback();
  }
}

let logger;

// GraphQL schema
const schema = buildSchema(
  fs.readFileSync(path.join(__dirname, "schema.graphql"), "utf8")
);

// Resolver
const root = {
  sendMessage: ({ channel: channelType, body }) => {
    const traceId = uuidv4();

    logger.info("Received message", { traceId, body });

    if (!channelType || !body) {
      logger.error("Invalid payload", { traceId, body });
      return "Invalid payload";
    }

    if (receivedMessages.has(body)) {
      logger.warn("Duplicate message detected", { traceId, body });
      return "Duplicate message";
    }

    receivedMessages.add(body);

    try {
      channel.sendToQueue(
        channelType,
        Buffer.from(JSON.stringify({ traceId, body })),
        {
          persistent: true,
        }
      );
      logger.info("Message sent to queue", { traceId, channel: channelType });
      return "Message accepted";
    } catch (error) {
      logger.error("Failed to send message to queue", { traceId, error });
      // Simple retry logic
      setTimeout(() => {
        logger.info("Retrying to send message", { traceId });
        channel.sendToQueue(
          channelType,
          Buffer.from(JSON.stringify({ traceId, body })),
          {
            persistent: true,
          }
        );
      }, 5000);
      return "Failed to process message";
    }
  },
};

async function connectAmqp() {
  try {
    const conn = await amqp.connect(amqpUrl);
    channel = await conn.createChannel();
    await channel.assertQueue("email", { durable: true });
    await channel.assertQueue("sms", { durable: true });
    await channel.assertQueue("whatsapp", { durable: true });
    await channel.assertQueue("logs", { durable: true });
    console.log("Connected to RabbitMQ");

    // Initialize logger with RabbitMQ transport
    logger = winston.createLogger({
      level: "info",
      format: winston.format.json(),
      defaultMeta: { service: "task-router-service" },
      transports: [
        new winston.transports.Console({
          format: winston.format.simple(),
        }),
        new RabbitMQTransport({ channel, queue: "logs" }),
      ],
    });
  } catch (error) {
    console.error("Failed to connect to RabbitMQ", error);
    process.exit(1);
  }
}

app.use(
  "/graphql",
  graphqlHTTP({
    schema: schema,
    rootValue: root,
    graphiql: true,
  })
);

app.listen(port, async () => {
  await connectAmqp();
  console.log(`Task router service with GraphQL listening on port ${port}`);
});
