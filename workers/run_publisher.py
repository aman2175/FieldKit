from workers.publish_outbox import publish_batch

try:
    while True:
        publish_batch()
    except KeyboardInterrupt: