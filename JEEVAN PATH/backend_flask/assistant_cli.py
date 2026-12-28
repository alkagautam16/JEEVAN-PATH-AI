import json
import sys
from assistant_engine import handle_assistant_query


def main():
    raw = sys.stdin.read()
    try:
        payload = json.loads(raw) if raw.strip() else {}
    except json.JSONDecodeError:
        sys.stdout.write(json.dumps({"statusCode": 400, "error": "Invalid JSON payload"}))
        return

    result = handle_assistant_query(payload)
    sys.stdout.write(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
