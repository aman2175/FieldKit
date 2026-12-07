import redis 
REDIS_URL = "redis://localhost:6379/0"


client= redis.Redis.from_url(REDIS_URL, decode_responses=True)