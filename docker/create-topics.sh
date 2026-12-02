#!/bin/sh
# Provisiona los 4 topics de negocio y sus DLQ (3 particiones, 1 réplica).
# Usado por el contenedor kafka-init de docker-compose.yml.
set -e

BROKER="${KAFKA_BROKER:-kafka:9092}"

for topic in \
  activation.requested \
  billing.events \
  provisioning.events \
  activation.events \
  activation.requested.dlq \
  billing.events.dlq \
  provisioning.events.dlq \
  activation.events.dlq
do
  kafka-topics --bootstrap-server "$BROKER" --create \
    --topic "$topic" --partitions 3 --replication-factor 1 --if-not-exists
done

echo "Topics creados correctamente"
