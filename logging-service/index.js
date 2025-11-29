import amqp from 'amqplib';
import { Client } from '@elastic/elasticsearch';

const amqpUrl = process.env.AMQP_URL || 'amqp://localhost';
const esNode = process.env.ES_NODE || 'http://localhost:9200';

const esClient = new Client({ node: esNode });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connectAmqp() {
  let amqpConn;
  let retries = 5;
  while (retries > 0) {
    try {
      amqpConn = await amqp.connect(amqpUrl);
      console.log('Connected to RabbitMQ');
      break; // connection successful
    } catch (error) {
      console.error('RabbitMQ is not ready, retrying...', error);
      retries--;
      await sleep(5000); // wait 5 seconds
    }
  }

  if (!amqpConn) {
    console.error('Could not connect to RabbitMQ after multiple retries. Exiting.');
    process.exit(1);
  }

  const channel = await amqpConn.createChannel();
  const queue = 'logs';
  await channel.assertQueue(queue, { durable: true });

  console.log('Waiting for logs...');

  channel.consume(
    queue,
    async (msg) => {
      if (msg !== null) {
        const log = JSON.parse(msg.content.toString());
        log['@timestamp'] = new Date();
        try {
          await esClient.index({
            index: 'logs',
            body: log,
          });
          console.log('Logged:', log);
        } catch (error) {
          console.error('Failed to index log to Elasticsearch', error);
        } finally {
          channel.ack(msg);
        }
      }
    },
    { noAck: false }
  );
}

async function main() {
  let esConnected = false;
  let esRetries = 5;
  while (!esConnected && esRetries > 0) {
    try {
      await esClient.ping();
      console.log('Connected to Elasticsearch');
      esConnected = true;
    } catch (error) {
      console.error('Elasticsearch cluster is down, retrying...');
      esRetries--;
      await sleep(5000); // wait 5 seconds
    }
  }

  if (!esConnected) {
    console.error('Could not connect to Elasticsearch after multiple retries. Exiting.');
    process.exit(1);
  }

  await connectAmqp();
}

main();