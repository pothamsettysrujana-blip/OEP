import os
from itsdangerous import URLSafeTimedSerializer
from dotenv import load_dotenv

load_dotenv()
secret_key = os.getenv("TOKEN_SECRET")


def endata(data):
    serializer = URLSafeTimedSerializer(secret_key)
    return serializer.dumps(data)


def dndata(data):
    serializer = URLSafeTimedSerializer(secret_key)
    return serializer.loads(data)