from workers.publish_outbox import publish_batch

import time

try:
    while True:
        try:
            publish_batch()
        except Exception as e:
            print(f"Error: {e}")
        time.sleep(1)
except KeyboardInterrupt:
    print("Shutting down...")
