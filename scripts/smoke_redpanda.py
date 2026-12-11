from confluent_kafka import Producer, Consumer
producer=Producer({"bootstrap.servers": "localhost:9092"})
producer.produce("job_events", key="job-1", value="hello from fieldkit")
producer.flush()
print("Message sent successfully")

consumer=Consumer(
    {
        "bootstrap.servers": "localhost:9092",
        "group.id": "test-group",
        "auto.offset.reset": "earliest"
    }
)
consumer.subscribe(["job_event"])
msg=consumer.poll(10)
print(msg.value().decode() if msg and not msg.error() else msg)
consumer.close()
