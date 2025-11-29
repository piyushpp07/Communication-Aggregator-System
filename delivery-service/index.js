import amqp from "amqplib";
import winston from "winston";
import Transport from "winston-transport";

const amqpUrl = process.env.AMQP_URL || "amqp://localhost";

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

async function connectAmqp() {
  try {
    const conn = await amqp.connect(amqpUrl);
    const channel = await conn.createChannel();
    await channel.assertQueue("logs", { durable: true });

    // Initialize logger with RabbitMQ transport
    logger = winston.createLogger({
      level: "info",
      format: winston.format.json(),
      defaultMeta: { service: "delivery-service" },
      transports: [
        new winston.transports.Console({
          format: winston.format.simple(),
        }),
        new RabbitMQTransport({ channel, queue: "logs" }),
      ],
    });

    const queues = ["email", "sms", "whatsapp"];

    for (const queue of queues) {
      await channel.assertQueue(queue, { durable: true });
      channel.consume(
        queue,
        (msg) => {
          if (msg !== null) {
            const { traceId, body } = JSON.parse(msg.content.toString());
            logger.info("Received message", { traceId, queue, body });
            // Simulate sending message
            console.log(`[${queue}] - Sending message: ${body}`);
            logger.info("Message sent", { traceId, queue, body });
            channel.ack(msg);
          }
        },
        { noAck: false }
      );
    }
    logger.info("Connected to RabbitMQ and consuming from queues");
  } catch (error) {
    console.error("Failed to connect to RabbitMQ", error);
    if (logger) {
      logger.error("Failed to connect to RabbitMQ", error);
    }
    process.exit(1);
  }
}

connectAmqp();
